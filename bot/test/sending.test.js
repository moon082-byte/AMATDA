import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { CLAIM_MS } from '../src/claim.js';
import { cleanupHourly } from '../src/cleanup.js';
import { replaceReminders } from '../src/db.js';
import { runCron } from '../src/ops.js';
import { sendDueReminders } from '../src/reminder_send.js';
import { fakeD1 } from './support/d1.js';

let env;
let sent;
let reply; // (body) => Promise<{status, json}>
const realFetch = globalThis.fetch;
const now = () => Date.now();
const item = (key) => ({ key, fireAt: now() - 1000, dueAt: now() + 3600_000, text: `[할 일] ${key}`, buttons: [] });
const rows = (sql) => env.DB.rows(sql);

/** 사용자 [n]명, 각자 대화방 하나와 알림 [per]개 */
async function users(n, per = 1) {
  for (let i = 1; i <= n; i++) {
    env.DB.exec(`INSERT INTO users (id, google_sub, email, created_at) VALUES ('u${i}', 'g${i}', '${i}@x.com', 0);
      INSERT INTO links (code, chat_id, chat_name, created_at, user_id) VALUES ('u${i}', ${100 + i}, 'c', 0, 'u${i}');`);
    await replaceReminders(env, `u${i}`, Array.from({ length: per }, (_, k) => item(`k${k}`)));
  }
}

beforeEach(() => {
  env = { DB: fakeD1(), BOT_TOKEN: '123:test' };
  sent = [];
  reply = async () => ({ status: 200, json: { ok: true, result: {} } });
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    const r = await reply(body);
    if (r.status === 200) sent.push(body);
    return new Response(JSON.stringify(r.json ?? { ok: false }), { status: r.status });
  };
});
afterEach(() => { globalThis.fetch = realFetch; });

test('예산만큼만 보내고 나머지는 다음 1분에 보낸다 (보내는 중 표시는 풀린다)', async () => {
  await users(50);
  const budget = { left: 45 };
  await sendDueReminders(env, budget);
  assert.equal(sent.length, 45);
  assert.equal(budget.left, 0);
  assert.equal(rows('SELECT COUNT(*) n FROM reminders WHERE sent = 0 AND claimed_at IS NULL')[0].n, 5);
  await sendDueReminders(env, { left: 45 });
  assert.equal(sent.length, 50);
  assert.equal(new Set(sent.map((m) => m.chat_id)).size, 50, '같은 알림을 두 번 보내지 않는다');
});

test('실행이 겹쳐도 같은 알림은 한 번만 간다', async () => {
  await users(3);
  let open;
  const gate = new Promise((r) => { open = r; });
  reply = async () => { await gate; return { status: 200, json: { ok: true } }; };
  const first = sendDueReminders(env, { left: 45 });
  await new Promise((r) => setTimeout(r, 20)); // 첫 실행이 '보내는 중'으로 표시하고 응답을 기다리는 동안
  await sendDueReminders(env, { left: 45 });
  open();
  await first;
  assert.equal(sent.length, 3);
});

test('도중에 멈춘 알림은 2분이 지나야 다시 집는다', async () => {
  await users(1);
  env.DB.exec(`UPDATE reminders SET claimed_at = ${now() - 60_000}`);
  await sendDueReminders(env, { left: 45 });
  assert.equal(sent.length, 0);
  env.DB.exec(`UPDATE reminders SET claimed_at = ${now() - CLAIM_MS - 1000}`);
  await sendDueReminders(env, { left: 45 });
  assert.equal(sent.length, 1);
});

test('텔레그램이 429를 보내면 이번 1분은 멈추고, 같은 대화방 알림은 차례로 보낸다', async () => {
  await users(1, 3);
  let calls = 0;
  reply = async () => (++calls === 2 ? { status: 429, json: { ok: false, parameters: { retry_after: 5 } } } : { status: 200, json: { ok: true } });
  await sendDueReminders(env, { left: 45 });
  assert.equal(sent.length, 1);
  assert.equal(calls, 2, '429 뒤에는 더 보내지 않는다');
  assert.equal(rows('SELECT COUNT(*) n FROM reminders WHERE sent = 0 AND claimed_at IS NULL')[0].n, 2);
  await sendDueReminders(env, { left: 45 });
  assert.equal(sent.length, 3);
});

test('보내는 중에 앱이 일정을 다시 올려도 표시가 남는다', async () => {
  await users(1);
  env.DB.exec(`UPDATE reminders SET claimed_at = ${now()}, push_claimed_at = ${now()}`);
  await replaceReminders(env, 'u1', [item('k0')]);
  const [r] = rows('SELECT claimed_at, push_claimed_at FROM reminders');
  assert.ok(r.claimed_at && r.push_claimed_at);
});

test('1분 작업의 모든 단계가 예산 하나를 나눠 쓴다', async () => {
  env.SEND_BUDGET = '7';
  const seen = [];
  await runCron(env, [
    ['a', async (_e, b) => { seen.push(b.left); b.left -= 5; }],
    ['b', async (_e, b) => { seen.push(b.left); }],
  ]);
  assert.deepEqual(seen, [7, 2]);
});

test('정리는 매시 정각에만: 지난 알림, 만료된 로그인, 만료된 일회용 값, 지난 요청 횟수', async () => {
  env.DB.exec(`INSERT INTO users (id, google_sub, email, created_at) VALUES ('u1', 'g1', 'a@x.com', 0);
    INSERT INTO reminders (code, key, fire_at, due_at, text) VALUES ('u1', 'old', 0, 0, 'x'), ('u1', 'new', 0, ${now()}, 'y');
    INSERT INTO sessions (token_hash, user_id, created_at, last_used_at) VALUES ('h1', 'u1', 0, 0), ('h2', 'u1', 0, ${now()});
    INSERT INTO oauth_states (state, kind, expires_at) VALUES ('s1', 'state', 0);
    INSERT INTO rate_limits (key, window_start, count) VALUES ('ip:old', 0, 5), ('ip:new', ${now()}, 1);`);
  await cleanupHourly(env, Date.UTC(2026, 11, 10, 9, 5));
  assert.equal(rows('SELECT COUNT(*) n FROM reminders')[0].n, 2);
  await cleanupHourly(env, Date.UTC(2026, 11, 10, 10, 0));
  assert.deepEqual(rows('SELECT key FROM reminders').map((r) => r.key), ['new']);
  assert.deepEqual(rows('SELECT token_hash FROM sessions').map((r) => r.token_hash), ['h2']);
  assert.equal(rows('SELECT COUNT(*) n FROM oauth_states')[0].n, 0);
  assert.deepEqual(rows('SELECT key FROM rate_limits').map((r) => r.key), ['ip:new']);
});
