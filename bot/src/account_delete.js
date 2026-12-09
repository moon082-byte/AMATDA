// 회원 탈퇴: 계정과 그 사람의 데이터를 모두 지운다 (POST /api/account/delete)
// - 내가 팀장인 프로젝트방: 가장 먼저 들어온 팀원에게 팀장을 넘기고 팀원들에게 알린다. 팀원이 없으면 방을 지운다
// - 다른 방에서 내가 맡은 세부업무: 담당자 없음으로 돌린다
// - 텔레그램이 연결돼 있으면 탈퇴 안내를 보낸 뒤 연결을 끊는다
// 노션에 이미 만든 페이지는 사용자의 노션에 그대로 남는다 (우리 서버에는 토큰·설정이 남지 않는다).
// 데이터베이스 백업(Cloudflare D1 시점 복원)에는 최대 30일 동안 남았다가 사라진다.

import { stopNotifications } from './admin.js';
import { SYNC_TABLES } from './logic.js';
import { notifyUsers } from './notify.js';
import { handleOf, touchRoom } from './project_db.js';
import { refreshMirrors } from './project_mirror.js';
import { deleteRoom } from './project_rooms.js';
import { tg } from './telegram.js';

/** user_id 칸으로 지우는 표 (업무 데이터 표는 SYNC_TABLES) */
const OWN_TABLES = ['notifications', 'sessions', 'bot_drafts', 'push_subscriptions', 'oauth_states'];

export const GOODBYE = '아맞다 회원 탈퇴가 처리됐어요. 이 대화방으로는 더 이상 알림을 보내지 않아요.';

export async function deleteAccount(env, ctx, user) {
  const me = await env.DB.prepare('SELECT email, nickname, tag, name FROM users WHERE id = ?').bind(user.id).first();
  if (!me) return;
  const email = String(me.email).toLowerCase();
  await handOverRooms(env, ctx, user.id, handleOf(me));
  await sayGoodbye(env, user.id);
  await stopNotifications(env, email); // 푸시 구독·알림 일정·텔레그램 연결

  const { results: rooms } = await env.DB.prepare('SELECT room_id FROM project_members WHERE user_id = ?')
    .bind(user.id).all();
  const del = (table, column = 'user_id') => env.DB.prepare(`DELETE FROM ${table} WHERE ${column} = ?`);
  // 한 번의 batch(트랜잭션)로 지워 중간에 실패해도 반쯤 지워진 계정이 남지 않게 한다
  await env.DB.batch([
    env.DB.prepare('UPDATE project_tasks SET assignee_id = NULL WHERE assignee_id = ?').bind(user.id),
    del('project_members').bind(user.id),
    ...rooms.map((r) => touchRoom(env, r.room_id)), // 팀원들 화면에서 빠지도록
    ...[...SYNC_TABLES, ...OWN_TABLES].map((t) => del(t).bind(user.id)),
    del('allowed_emails', 'email').bind(email),
    del('users', 'id').bind(user.id),
  ]);
}

/** 내가 팀장인 방: 가장 먼저 들어온 팀원에게 넘기고 알린다. 팀원이 없으면 지운다 */
async function handOverRooms(env, ctx, userId, myHandle) {
  const { results: rooms } = await env.DB.prepare('SELECT id, name FROM project_rooms WHERE leader_id = ?')
    .bind(userId).all();
  for (const room of rooms) {
    const { results: members } = await env.DB.prepare(
      `SELECT m.user_id, u.nickname, u.tag, u.name FROM project_members m JOIN users u ON u.id = m.user_id
       WHERE m.room_id = ? AND m.user_id != ? AND m.status = 'active' ORDER BY m.created_at, m.user_id`,
    ).bind(room.id, userId).all();
    if (!members.length) {
      await deleteRoom(env, room.id);
      continue;
    }
    const next = members[0];
    await env.DB.batch([
      env.DB.prepare('UPDATE project_rooms SET leader_id = ? WHERE id = ?').bind(next.user_id, room.id),
      env.DB.prepare(`UPDATE project_members SET role = 'leader' WHERE room_id = ? AND user_id = ?`)
        .bind(room.id, next.user_id),
      touchRoom(env, room.id),
    ]);
    await refreshMirrors(env, 't.room_id = ?', room.id); // 팀원 개인 할일의 팀장 정보도 맞춘다
    await notifyUsers(env, ctx, members.map((m) => m.user_id), {
      kind: 'project_leader',
      title: '팀장 변경',
      body: `${myHandle}님이 탈퇴해서 ${handleOf(next)}님이 "${room.name}"방의 팀장이 됐어요`,
      target: `project:${room.id}`,
    });
  }
}

async function sayGoodbye(env, userId) {
  if (!env.BOT_TOKEN) return;
  const { results } = await env.DB.prepare('SELECT DISTINCT chat_id FROM links WHERE user_id = ?1 OR code = ?1')
    .bind(userId).all();
  for (const { chat_id } of results) {
    await tg(env, 'sendMessage', { chat_id, text: GOODBYE }).catch(() => null);
  }
}
