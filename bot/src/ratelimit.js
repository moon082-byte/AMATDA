// 요청 횟수 제한
// - 엄격한 제한(1분 STRICT_LIMIT회): 로그인·웹훅 등록(IP마다)과 무거운 요청(계정마다). DB(rate_limits)에서 센다.
//   이 주소들은 드물게 불려서 DB 쓰기가 거의 늘지 않는다.
// - 넉넉한 제한: Cloudflare Workers Rate Limiting (wrangler.toml의 [[ratelimits]])
//   RL_IP는 IP마다 모든 요청, RL_USER는 계정마다 로그인 후 요청.
//   무료 요금제에서는 설정만 받고 실제로는 막지 않는 것으로 보인다 (2026-12-10 확인). 유료나 자체 도메인에서 다시 확인.
// 설정이 없거나 확인에 실패하면 막지 않는다. 다른 서버(Railway 등)로 옮기면 이 파일만 바꾸면 된다.

import { HttpError } from './http.js';

export const TOO_MANY = '요청이 너무 많아요. 잠시 뒤 다시 시도해 주세요';

/** 엄격한 제한: 1분에 이만큼 */
export const STRICT_LIMIT = 20;
const WINDOW_MS = 60 * 1000;

/** 로그인 없이 부르는 주소 중 엄격하게 제한할 것 (외부 서비스를 부르거나 DB에 쓴다) */
const STRICT_PUBLIC = new Set(['/setup', '/api/info', '/auth/google/start', '/auth/exchange', '/auth/telegram']);

/** 로그인 후 무거운 요청: 외부 서비스(텔레그램·노션)를 부르거나, 사진처럼 크게 쓰거나, 다른 사용자를 찾는다 */
export function isHeavy(path, method) {
  if (method === 'GET' || method === 'OPTIONS') return path === '/api/users/lookup';
  return path === '/api/profile' || path === '/api/telegram/code' || path === '/auth/pin/reset/send'
    || path.startsWith('/api/notion');
}

/** [binding] 한도를 [key]로 하나 쓴다. 넘었으면 429 */
export async function rateLimit(env, binding, key) {
  const limiter = env[binding];
  if (typeof limiter?.limit !== 'function') return;
  let success = true;
  try {
    ({ success } = await limiter.limit({ key }));
  } catch (e) {
    console.error('요청 제한 확인 실패', binding, e?.message);
    return;
  }
  if (!success) tooMany(60);
}

function tooMany(retryAfter) {
  const e = new HttpError(429, TOO_MANY);
  e.extra = { retryAfter };
  throw e;
}

/** 엄격한 제한: [key]의 이번 1분 구간 요청 수를 DB에서 하나 올리고, STRICT_LIMIT을 넘었으면 429 */
export async function strictLimit(env, key, now = Date.now()) {
  const windowStart = now - (now % WINDOW_MS);
  let count = 0;
  try {
    // DO UPDATE SET의 식은 바뀌기 전 값을 본다: 같은 구간이면 +1, 새 구간이면 1부터
    const row = await env.DB.prepare(
      `INSERT INTO rate_limits (key, window_start, count) VALUES (?1, ?2, 1)
       ON CONFLICT (key) DO UPDATE SET count = CASE WHEN window_start = ?2 THEN count + 1 ELSE 1 END, window_start = ?2
       RETURNING count`,
    ).bind(key, windowStart).first();
    count = row?.count ?? 0;
  } catch (e) {
    console.error('요청 제한 확인 실패', key, e?.message);
    return;
  }
  if (count > STRICT_LIMIT) tooMany(Math.ceil((windowStart + WINDOW_MS - now) / 1000));
}

const ipOf = (request) => request.headers.get('CF-Connecting-IP') ?? 'unknown';

/** 로그인 확인 전: IP마다 전체 한도, 로그인·웹훅 등록은 더 엄격하게 (텔레그램 웹훅은 비밀값으로 따로 막는다) */
export async function limitPublic(request, env, path) {
  if (path === '/telegram/webhook') return;
  const ip = ipOf(request);
  await rateLimit(env, 'RL_IP', ip);
  if (STRICT_PUBLIC.has(path)) await strictLimit(env, `ip:${ip}`);
}

/** 로그인 확인 후: 계정마다 한도, 무거운 요청은 더 엄격하게 */
export async function limitUser(env, user, path, method) {
  await rateLimit(env, 'RL_USER', user.id);
  if (isHeavy(path, method)) await strictLimit(env, `user:${user.id}`);
}
