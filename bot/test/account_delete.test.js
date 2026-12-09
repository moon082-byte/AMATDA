import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { GOODBYE } from '../src/account_delete.js';
import { TERMS_VERSION } from '../src/terms.js';
import { record, setup } from './support/notion_fake.js';

const realFetch = globalThis.fetch;
let t;
const count = (sql) => t.env.DB.rows(sql)[0].n;

beforeEach(async () => {
  t = await setup();
  t.env.DB.exec(`
    INSERT INTO users (id, google_sub, email, created_at, nickname, tag) VALUES
      ('u2', 'g2', 'b@x.com', 0, '민지', '0002'), ('u3', 'g3', 'c@x.com', 0, '준호', '0003');
    UPDATE users SET nickname = '나', tag = '0001' WHERE id = 'u1';
    INSERT INTO allowed_emails (email, created_at) VALUES ('a@x.com', 0), ('b@x.com', 0);
    INSERT INTO project_rooms (id, name, leader_id, created_at, updated_at) VALUES
      ('r1', '팀 방', 'u1', 0, 0), ('r2', '혼자 방', 'u1', 0, 0), ('r3', '남의 방', 'u2', 0, 0);
    INSERT INTO project_members (room_id, user_id, role, status, created_at) VALUES
      ('r1', 'u1', 'leader', 'active', 1), ('r1', 'u3', 'member', 'active', 3), ('r1', 'u2', 'member', 'active', 2),
      ('r2', 'u1', 'leader', 'active', 1), ('r3', 'u2', 'leader', 'active', 1), ('r3', 'u1', 'member', 'active', 2);
    INSERT INTO projects (id, room_id, name, created_at) VALUES ('p2', 'r2', '혼자 프로젝트', 0), ('p3', 'r3', '남의 프로젝트', 0);
    INSERT INTO project_tasks (id, project_id, room_id, title, assignee_id, created_at, updated_at) VALUES
      ('t2', 'p2', 'r2', '내 업무', 'u1', 0, 0), ('t3', 'p3', 'r3', '맡은 업무', 'u1', 0, 0);
    INSERT INTO links (code, chat_id, chat_name, created_at, user_id) VALUES ('u1', 777, '나', 0, 'u1');
    INSERT INTO reminders (code, key, fire_at, due_at, text) VALUES ('u1', 'k1', 0, 0, '알림');
    INSERT INTO push_subscriptions (endpoint, user_id, p256dh, auth, created_at) VALUES ('https://push/1', 'u1', 'p', 'a', 0);
    INSERT INTO notifications (id, user_id, kind, title, created_at) VALUES ('n1', 'u1', 'reminder', '알림', 0);`);
  await t.sync({ tasks: [record('task1', { title: '할 일' })], memos: [record('memo1', { title: '메모' })] });
});
afterEach(() => { globalThis.fetch = realFetch; });

test('약관 동의: 앱에 동의 여부를 알려 주고, 지금 버전에 동의하면 기록한다', async () => {
  assert.equal((await t.call('GET', '/auth/me')).body.user.termsAgreed, false);
  assert.equal((await t.call('POST', '/api/account/consent', { version: TERMS_VERSION })).status, 400);
  assert.equal((await t.call('POST', '/api/account/consent', { version: 0, agree: true })).status, 409);
  const res = await t.call('POST', '/api/account/consent', { version: TERMS_VERSION, agree: true });
  assert.equal(res.status, 200);
  assert.equal((await t.call('GET', '/auth/me')).body.user.termsAgreed, true);
  assert.ok(t.row('users', 'u1').terms_agreed_at > 0);
});

test('회원 탈퇴: 확인 문구가 있어야 하고, 계정과 데이터를 모두 지운다', async () => {
  assert.equal((await t.call('POST', '/api/account/delete', { confirm: '네' })).status, 400);
  assert.equal(count("SELECT COUNT(*) n FROM tasks WHERE user_id = 'u1'") > 0, true);

  const res = await t.call('POST', '/api/account/delete', { confirm: '탈퇴' });
  assert.equal(res.status, 200);
  for (const table of ['tasks', 'memos', 'sessions', 'notifications', 'push_subscriptions', 'project_members']) {
    assert.equal(count(`SELECT COUNT(*) n FROM ${table} WHERE user_id = 'u1'`), 0, table);
  }
  assert.equal(count("SELECT COUNT(*) n FROM users WHERE id = 'u1'"), 0);
  assert.equal(count("SELECT COUNT(*) n FROM links WHERE user_id = 'u1' OR code = 'u1'"), 0);
  assert.equal(count("SELECT COUNT(*) n FROM reminders WHERE code = 'u1'"), 0);
  assert.equal(count("SELECT COUNT(*) n FROM allowed_emails WHERE email = 'a@x.com'"), 0);
  assert.equal(count("SELECT COUNT(*) n FROM allowed_emails WHERE email = 'b@x.com'"), 1); // 남의 것은 그대로
  // 텔레그램에 탈퇴 안내를 보냈다
  const sent = t.state.calls.filter((c) => c.path.endsWith('/sendMessage'));
  assert.ok(sent.some((c) => c.body.chat_id === 777 && c.body.text === GOODBYE));
  // 같은 로그인으로는 더 이상 쓸 수 없다
  assert.equal((await t.call('GET', '/auth/me')).status, 401);
});

test('회원 탈퇴: 팀장인 방은 가장 먼저 들어온 팀원에게 넘기고, 팀원이 없는 방은 지운다', async () => {
  await t.call('POST', '/api/account/delete', { confirm: '탈퇴' });
  const r1 = t.env.DB.rows("SELECT leader_id FROM project_rooms WHERE id = 'r1'")[0];
  assert.equal(r1.leader_id, 'u2'); // u3보다 먼저 들어옴
  assert.equal(t.env.DB.rows("SELECT role FROM project_members WHERE room_id = 'r1' AND user_id = 'u2'")[0].role, 'leader');
  const notes = t.env.DB.rows("SELECT user_id, body FROM notifications WHERE kind = 'project_leader' ORDER BY user_id");
  assert.deepEqual(notes.map((n) => n.user_id), ['u2', 'u3']);
  assert.match(notes[0].body, /나#0001님이 탈퇴해서 민지#0002님이 "팀 방"방의 팀장이 됐어요/);

  assert.equal(count("SELECT COUNT(*) n FROM project_rooms WHERE id = 'r2'"), 0);
  assert.equal(count("SELECT COUNT(*) n FROM project_tasks WHERE room_id = 'r2'"), 0);
  // 남의 방에서 맡았던 업무는 담당자 없음
  assert.equal(t.env.DB.rows("SELECT assignee_id FROM project_tasks WHERE id = 't3'")[0].assignee_id, null);
  assert.equal(count("SELECT COUNT(*) n FROM project_members WHERE room_id = 'r3'"), 1);
});

test('가입 방식: invite면 허용 이메일만, open이면 누구나', async () => {
  t.env.DB.exec("DELETE FROM allowed_emails WHERE email = 'a@x.com'");
  t.env.ALLOWED_EMAILS = '';
  assert.equal((await t.call('GET', '/auth/me')).status, 403);
  t.env.SIGNUP_MODE = 'open';
  assert.equal((await t.call('GET', '/auth/me')).status, 200);
});
