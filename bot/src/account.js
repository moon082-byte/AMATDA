// 계정: 약관 동의 기록, 회원 탈퇴 (로그인·PIN 확인 뒤)
// - POST /api/account/consent {version, agree: true}   이용약관·개인정보 수집 동의. 약관 버전이 오르면 다시 받는다
// - POST /api/account/delete  {confirm: '탈퇴'}        회원 탈퇴: 계정과 데이터를 모두 지운다 (account_delete.js)

import { deleteAccount } from './account_delete.js';
import { HttpError, readJson } from './http.js';
import { TERMS_VERSION } from './terms.js';

export async function accountRoute(path, method, user, request, env, ctx) {
  if (path === '/api/account/consent' && method === 'POST') {
    const raw = await readJson(request);
    if (raw?.agree !== true) throw new HttpError(400, '필수 약관에 동의해 주세요');
    if (raw?.version !== TERMS_VERSION) {
      throw new HttpError(409, '약관이 바뀌었어요. 앱을 새로고침한 뒤 다시 확인해 주세요');
    }
    await env.DB.prepare('UPDATE users SET terms_version = ?, terms_agreed_at = ? WHERE id = ?')
      .bind(TERMS_VERSION, Date.now(), user.id).run();
    return [{ ok: true, termsAgreed: true }];
  }
  if (path === '/api/account/delete' && method === 'POST') {
    const raw = await readJson(request);
    if (raw?.confirm !== '탈퇴') throw new HttpError(400, "확인을 위해 '탈퇴'를 입력해 주세요");
    await deleteAccount(env, ctx, user);
    return [{ ok: true }];
  }
  return null;
}
