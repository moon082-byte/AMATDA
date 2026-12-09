import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import worker from '../src/index.js';
import { ALERT_GAP_MS, runCron } from '../src/ops.js';
import { setup } from './support/notion_fake.js';

const realFetch = globalThis.fetch;
let t;
beforeEach(async () => {
  t = await setup();
  t.env.OWNER_EMAIL = 'a@x.com';
  t.env.DB.exec(`INSERT INTO links (code, chat_id, chat_name, created_at, user_id) VALUES ('u1', 777, '관리자', 0, 'u1')`);
});
afterEach(() => { globalThis.fetch = realFetch; });

const alerts = () => t.state.calls.filter((c) => c.path.endsWith('/sendMessage'));
const health = async () => {
  const res = await worker.fetch(new Request('https://bot.test/api/health'), t.env, { waitUntil() {} });
  return { status: res.status, body: await res.json() };
};

test('서버 오류: 사용자에게 코드를 보여 주고, 같은 코드로 관리자 텔레그램에 알린다 (같은 오류는 10분에 한 번)', async () => {
  t.env.DB.exec('DROP TABLE memos'); // 동기화가 실패하도록
  const res = await t.sync([]);
  assert.equal(res.status, 500);
  assert.match(res.body.error, /^서버 오류가 났어요 \(코드: [0-9a-f]{6}\)$/);
  assert.equal(alerts().length, 1);
  assert.equal(alerts()[0].body.chat_id, 777);
  assert.match(alerts()[0].body.text, new RegExp(`코드: ${res.body.code}`));
  assert.match(alerts()[0].body.text, /위치: POST \/api\/sync/);
  assert.match(alerts()[0].body.text, /no such table: memos/);

  // 10분 안에 또 나면 알리지 않고 건수만 센다
  await t.sync([]);
  await t.sync([]);
  assert.equal(alerts().length, 1);
  // 10분이 지나면 그동안 쌓인 건수와 함께 다시 알린다
  t.env.DB.exec(`UPDATE ops_alerts SET sent_at = sent_at - ${ALERT_GAP_MS}`);
  await t.sync([]);
  assert.equal(alerts().length, 2);
  assert.match(alerts()[1].body.text, /지난 알림 뒤로 3건/);
});

test('관리자 텔레그램이 없거나 알림이 실패해도 원래 응답은 그대로', async () => {
  t.env.DB.exec('DELETE FROM links; DROP TABLE memos; DROP TABLE ops_alerts');
  const res = await t.sync([]);
  assert.equal(res.status, 500);
  assert.match(res.body.error, /코드: [0-9a-f]{6}/);
  assert.equal(alerts().length, 0);
});

test('cron: 한 단계가 실패해도 다음 단계는 돌고, 실패는 단계 이름으로 알린다', async () => {
  const ran = [];
  await runCron(t.env, [
    ['하나', async () => ran.push(1)],
    ['푸시 알림', async () => { throw new Error('푸시 서버 응답 없음'); }],
    ['셋', async () => ran.push(3)],
  ]);
  assert.deepEqual(ran, [1, 3]);
  assert.equal(alerts().length, 1);
  assert.match(alerts()[0].body.text, /cron:푸시 알림/);
  assert.match(alerts()[0].body.text, /푸시 서버 응답 없음/);
});

test('/api/health: 로그인 없이, cron이 5분 안에 돌았으면 200 아니면 503', async () => {
  assert.deepEqual(await health(), { status: 503, body: { ok: false, cronAgoSeconds: null } });

  const pending = [];
  await worker.scheduled({}, t.env, { waitUntil: (p) => pending.push(p) });
  await Promise.all(pending);
  const ok = await health();
  assert.equal(ok.status, 200);
  assert.equal(ok.body.ok, true);
  assert.equal(alerts().length, 0); // 실제 1분 작업들이 오류 없이 돌았다

  t.env.DB.exec(`UPDATE ops_heartbeat SET at = at - ${6 * 60 * 1000}`);
  const stale = await health();
  assert.equal(stale.status, 503);
  assert.ok(stale.body.cronAgoSeconds >= 360);
});
