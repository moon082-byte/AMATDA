// 이용약관·개인정보 수집 동의 버전 (account.js에서 기록, auth.js가 앱에 알려 준다)

/** 약관·처리방침을 크게 바꾸면 올리고 앱의 kTermsVersion(lib/config/bot_config.dart)도 같이 올린다 */
export const TERMS_VERSION = 1;

export const termsAgreed = (u) => (u?.terms_version ?? 0) >= TERMS_VERSION;
