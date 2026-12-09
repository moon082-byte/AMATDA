-- 엄격한 요청 횟수 제한을 DB에서 센다 (ratelimit.js)
-- Cloudflare Rate Limiting 바인딩이 무료 요금제에서 실제로 막지 않아서, 로그인·웹훅 등록·무거운 요청만 여기서 센다.
-- key: 'ip:<IP>' 또는 'user:<계정>', window_start: 1분 구간 시작 시각(ms), count: 그 구간의 요청 수
CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS rate_limits_window ON rate_limits (window_start);
