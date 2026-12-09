// 매시 정각에 지난 기록을 지운다 (매분 지우면 표를 너무 자주 훑는다)
// - 마감이 지나 더 보낼 일이 없는 알림 일정
// - 오래 쓰지 않아 만료된 로그인, 만료된 일회용 값(로그인 시작 등), 지난 요청 횟수 기록

import { SESSION_IDLE_MS, cleanupBefore } from './logic.js';

/** [at](cron 예약 시각)이 정각일 때만 지운다 */
export async function cleanupHourly(env, at = Date.now()) {
  if (new Date(at).getUTCMinutes() !== 0) return;
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM reminders WHERE due_at < ?').bind(cleanupBefore(now)),
    env.DB.prepare('DELETE FROM sessions WHERE last_used_at < ?').bind(now - SESSION_IDLE_MS),
    env.DB.prepare('DELETE FROM oauth_states WHERE expires_at < ?').bind(now),
    env.DB.prepare('DELETE FROM rate_limits WHERE window_start < ?').bind(now - 60 * 60 * 1000),
  ]);
}
