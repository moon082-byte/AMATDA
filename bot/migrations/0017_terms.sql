-- 이용약관·개인정보 수집 동의 (account.js): 동의한 약관 버전과 시각
-- 비어 있으면 아직 동의하지 않은 것이라, 기존 사용자도 다음에 앱을 열 때 한 번 동의한다
ALTER TABLE users ADD COLUMN terms_version INTEGER;
ALTER TABLE users ADD COLUMN terms_agreed_at INTEGER;
