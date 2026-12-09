-- 운영 감시 (src/ops.js): 오류 알림을 10분에 한 번으로 묶기 위한 기록, cron이 마지막으로 돈 시각
CREATE TABLE IF NOT EXISTS ops_alerts (
  kind       TEXT PRIMARY KEY,            -- 'http', 'cron:텔레그램 알림' 등
  pending    INTEGER NOT NULL DEFAULT 0,  -- 마지막으로 알린 뒤 생긴 건수
  sent_at    INTEGER NOT NULL DEFAULT 0,  -- 마지막으로 알린 시각 (ms)
  last_error TEXT                         -- 가장 최근 오류 내용 (앞부분만)
);

CREATE TABLE IF NOT EXISTS ops_heartbeat (
  name TEXT PRIMARY KEY,                  -- 'cron'
  at   INTEGER NOT NULL                   -- 마지막으로 돈 시각 (ms)
);
