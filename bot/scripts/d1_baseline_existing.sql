-- 운영 중인 DB에 한 번만 실행한다: npm run db:baseline
-- 예전에는 마이그레이션을 파일마다 직접 실행했다. wrangler 마이그레이션 관리(d1 migrations apply)로 바꾸면서,
-- 이미 적용한 0001~0015를 '적용됨'으로 기록해 두어 다시 실행되지 않게 한다. 0016부터는 자동 배포가 적용한다.
-- (표 모양은 wrangler가 만드는 d1_migrations와 같다)
CREATE TABLE IF NOT EXISTS d1_migrations(
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT UNIQUE,
  applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
);
INSERT OR IGNORE INTO d1_migrations (name) VALUES
  ('0001_reminder_buttons.sql'),
  ('0002_accounts.sql'),
  ('0003_pin.sql'),
  ('0004_tg_room_url.sql'),
  ('0005_nag.sql'),
  ('0006_allowed_emails.sql'),
  ('0007_push.sql'),
  ('0008_profile.sql'),
  ('0009_projects.sql'),
  ('0010_project_reminders.sql'),
  ('0011_task_review.sql'),
  ('0012_overdue.sql'),
  ('0013_bot_drafts.sql'),
  ('0014_memos.sql'),
  ('0015_notion_tasks.sql');
