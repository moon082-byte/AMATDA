// 2차 비밀번호(PIN) 주소 묶음: GET·PUT·DELETE /auth/pin, POST /auth/pin/verify, /auth/pin/reset/send, /auth/pin/reset

import { HttpError, readJson } from './http.js';
import { disablePin, pinStatus, resetPin, sendResetCode, setPin, verifyPin } from './pin.js';

export async function pinRoute(path, method, user, request, env) {
  if (!env.PIN_PEPPER) throw new HttpError(503, 'PIN 설정(PIN_PEPPER)이 아직 없어요');
  const body = method === 'GET' || path === '/auth/pin/reset/send' ? null : await readJson(request);
  if (path === '/auth/pin' && method === 'GET') return pinStatus(user, env);
  if (path === '/auth/pin' && method === 'PUT') return setPin(user, body, env);
  if (path === '/auth/pin' && method === 'DELETE') return disablePin(user, body, env);
  if (path === '/auth/pin/verify' && method === 'POST') return verifyPin(user, body, env);
  if (path === '/auth/pin/reset/send' && method === 'POST') return sendResetCode(user, env);
  if (path === '/auth/pin/reset' && method === 'POST') return resetPin(user, body, env);
  throw new HttpError(404, '없는 주소예요');
}
