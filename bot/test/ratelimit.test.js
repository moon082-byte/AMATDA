import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import worker from '../src/index.js';
import { STRICT_LIMIT, TOO_MANY, isHeavy, strictLimit } from '../src/ratelimit.js';
import { setup } from './support/notion_fake.js';

const realFetch = globalThis.fetch;
let t;
let keys;

/** 한도 [limit]번까지 통과시키는 가짜 제한기 (Cloudflare Rate Limiting과 같은 모양) */
function limiter(name, limit) {
  const count = new Map();
  return {
    async limit({ key }) {
      keys.push(`${name} ${key}`);
      const n = (count.get(key) ?? 0) + 1;
      count.set(key, n);
      return { success: n <= limit };
    },
  };
}

beforeEach(async () => {
  t = await setup();
  keys = [];
});
afterEach(() => { globalThis.fetch = realFetch; });

const publicGet = (path, ip = '1.2.3.4') => worker.fetch(
  new Request(`https://bot.test${path}`, { headers: { 'CF-Connecting-IP': ip } }), t.env, { waitUntil() {} });

test('제한 설정이 없으면(테스트·다른 서버) 막지 않는다', async () => {
  for (let i = 0; i < 5; i++) assert.equal((await t.call('GET', '/auth/me')).status, 200);
});

test('계정마다 한도를 넘으면 429와 안내 문구를 돌려준다', async () => {
  t.env.RL_USER = limiter('user', 2);
  assert.equal((await t.call('GET', '/auth/me')).status, 200);
  assert.equal((await t.call('GET', '/auth/me')).status, 200);
  const res = await t.call('GET', '/auth/me');
  assert.equal(res.status, 429);
  assert.equal(res.body.error, TOO_MANY);
  assert.equal(res.body.retryAfter, 60);
  assert.deepEqual(new Set(keys), new Set(['user u1']));
});

test('무거운 요청은 계정마다, 로그인·웹훅 등록은 IP마다 DB에서 1분 20회까지', async () => {
  for (let i = 0; i < STRICT_LIMIT; i++) assert.notEqual((await t.call('GET', '/api/users/lookup?q=x')).status, 429);
  const res = await t.call('GET', '/api/users/lookup?q=y');
  assert.equal(res.status, 429);
  assert.equal(res.body.error, TOO_MANY);
  assert.ok(res.body.retryAfter >= 1 && res.body.retryAfter <= 60);
  assert.notEqual((await t.call('GET', '/auth/me')).status, 429, '가벼운 요청은 엄격한 한도를 쓰지 않는다');

  for (let i = 0; i < STRICT_LIMIT; i++) assert.notEqual((await publicGet('/auth/google/start')).status, 429);
  assert.equal((await publicGet('/auth/google/start')).status, 429);
  assert.equal((await publicGet('/setup')).status, 429, '로그인·웹훅 등록은 IP 한도를 함께 쓴다');
  assert.notEqual((await publicGet('/auth/google/start', '5.6.7.8')).status, 429, '다른 IP는 따로 센다');
  assert.deepEqual(t.env.DB.rows('SELECT key, count FROM rate_limits ORDER BY key').map((r) => `${r.key}=${r.count}`),
    ['ip:1.2.3.4=22', 'ip:5.6.7.8=1', 'user:u1=21']);
});

test('엄격한 제한은 1분 구간이 바뀌면 다시 센다', async () => {
  const at = Date.UTC(2026, 11, 10, 9, 0, 30);
  for (let i = 0; i < STRICT_LIMIT; i++) await strictLimit(t.env, 'ip:x', at);
  await assert.rejects(strictLimit(t.env, 'ip:x', at + 10_000), (e) => e.status === 429 && e.extra.retryAfter === 20);
  await strictLimit(t.env, 'ip:x', at + 30_000); // 9:01:00, 새 구간
  assert.equal(t.env.DB.rows("SELECT count FROM rate_limits WHERE key = 'ip:x'")[0].count, 1);
});

test('DB 확인에 실패하면 막지 않는다', async () => {
  t.env.DB.exec('DROP TABLE rate_limits');
  await strictLimit(t.env, 'ip:y');
});

test('텔레그램 웹훅은 IP로 막지 않고, 제한기 오류는 통과시킨다', async () => {
  t.env.RL_IP = limiter('ip', 0);
  const hook = await worker.fetch(new Request('https://bot.test/telegram/webhook', { method: 'POST', body: '{}' }),
    t.env, { waitUntil() {} });
  assert.equal(hook.status, 403, '비밀값이 없으면 웹훅이 거절한다 (IP 제한까지 가지 않음)');
  assert.equal(keys.length, 0);
  t.env.RL_IP = { limit: async () => { throw new Error('down'); } };
  assert.notEqual((await publicGet('/api/health')).status, 429);
});

test('무거운 요청 구분', () => {
  assert.ok(isHeavy('/api/profile', 'PUT'));
  assert.ok(!isHeavy('/api/profile', 'GET'));
  assert.ok(isHeavy('/api/users/lookup', 'GET'));
  assert.ok(isHeavy('/api/notion/check', 'POST'));
  assert.ok(isHeavy('/api/telegram/code', 'POST'));
  assert.ok(!isHeavy('/api/sync', 'POST'));
});
