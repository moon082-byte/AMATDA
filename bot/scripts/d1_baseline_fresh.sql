-- 새 DB용 (npm run db:init이 schema.sql 다음에 실행한다)
-- schema.sql에는 0001(링크 버튼 칸)이 이미 들어 있으므로 '적용됨'으로 기록하고, 0002부터는 db:migrate가 적용한다.
CREATE TABLE IF NOT EXISTS d1_migrations(
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT UNIQUE,
  applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
);
INSERT OR IGNORE INTO d1_migrations (name) VALUES ('0001_reminder_buttons.sql');
