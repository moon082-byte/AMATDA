// 요청 횟수 제한 (Cloudflare Workers Rate Limiting, wrangler.toml의 [[ratelimits]])
// - RL_IP     IP마다 모든 요청 (넉넉하게, 마구 보내는 것만 막는다)
// - RL_USER   계정마다 로그인 후 요청
// - RL_STRICT 로그인·웹훅 등록(IP마다)과 무거운 요청(계정마다)
// 한도는 Cloudflare 위치(데이터센터)마다 대략 지켜진다. 설정이 없거나 확인에 실패하면 막지 않는다.
// 다른 서버(Railway 등)로 옮기면 이 파일만 바꾸면 된다.

import { HttpError } from './http.js';

export const TOO_MANY = '요청이 너무 많아요. 잠시 뒤 다시 시도해 주세요';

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
  if (success) return;
  const e = new HttpError(429, TOO_MANY);
  e.extra = { retryAfter: 60 };
  throw e;
}

const ipOf = (request) => request.headers.get('CF-Connecting-IP') ?? 'unknown';

/** 로그인 확인 전: IP마다 전체 한도, 로그인·웹훅 등록은 더 엄격하게 (텔레그램 웹훅은 비밀값으로 따로 막는다) */
export async function limitPublic(request, env, path) {
  if (path === '/telegram/webhook') return;
  const ip = ipOf(request);
  await rateLimit(env, 'RL_IP', ip);
  if (STRICT_PUBLIC.has(path)) await rateLimit(env, 'RL_STRICT', `ip:${ip}`);
}

/** 로그인 확인 후: 계정마다 한도, 무거운 요청은 더 엄격하게 */
export async function limitUser(env, user, path, method) {
  await rateLimit(env, 'RL_USER', user.id);
  if (isHeavy(path, method)) await rateLimit(env, 'RL_STRICT', `user:${user.id}`);
}
