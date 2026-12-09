-- 알림 발송 개선
-- 1) 보내기 전에 '보내는 중' 시각을 남겨, 실행이 1분을 넘겨도 다음 실행이 같은 알림을 또 보내지 않게 한다 (텔레그램·푸시 따로)
ALTER TABLE reminders ADD COLUMN claimed_at INTEGER;
ALTER TABLE reminders ADD COLUMN push_claimed_at INTEGER;

-- 2) 매분·매시 조회가 표 전체를 훑지 않도록
CREATE INDEX IF NOT EXISTS reminders_due_at ON reminders (due_at);                               -- 지난 알림 정리
CREATE INDEX IF NOT EXISTS reminders_fire ON reminders (fire_at);                                -- 기한 지남 알림함
CREATE INDEX IF NOT EXISTS reminders_nag ON reminders (next_at) WHERE sent = 1 AND acked = 0;   -- 끈질긴 알림
CREATE INDEX IF NOT EXISTS sessions_idle ON sessions (last_used_at);                             -- 만료 로그인 정리
