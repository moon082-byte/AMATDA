// 1분마다(cron) 시각이 된 알림을 그 계정의 푸시 구독 기기로 보낸다 (텔레그램과 별도로 push_sent에 기록).
// 보내기 전에 '보내는 중'으로 표시하고(claim.js), 외부 호출 예산(budget.js) 안에서 여러 건을 동시에 보낸다.

import { CONCURRENCY, pool, sendBudget, take } from './budget.js';
import { claim, CLAIM_MS, release } from './claim.js';
import { recordReminders } from './inbox.js';
import { STALE_MS } from './logic.js';
import { pushMessage } from './push.js';
import { pushConfigured, sendWebPush } from './webpush.js';

/** 만료된 구독(404·410)은 지우고, 한 기기도 못 받은 일시적인 오류는 다음 1분에 다시 보낸다 */
export async function sendDuePushes(env, budget = sendBudget(env)) {
  if (!pushConfigured(env) || budget.left <= 0) return;
  const now = Date.now();
  const { results } = await env.DB.prepare(
    `SELECT r.code, r.key, r.text, r.buttons, r.due_at FROM reminders r
     WHERE r.push_sent = 0 AND r.fire_at <= ?2 AND r.due_at >= ?1
       AND (r.push_claimed_at IS NULL OR r.push_claimed_at < ?3)
       AND EXISTS (SELECT 1 FROM push_subscriptions s WHERE s.user_id = r.code)
     ORDER BY r.fire_at LIMIT ?4`,
  ).bind(now - STALE_MS, now, now - CLAIM_MS, budget.left).all();
  const rows = await claim(env, 'push_claimed_at', results, now);
  if (!rows.length) return;

  const codes = [...new Set(rows.map((r) => r.code))];
  const { results: subs } = await env.DB.prepare(
    `SELECT endpoint, user_id, p256dh, auth FROM push_subscriptions
     WHERE user_id IN (${codes.map(() => '?').join(',')})`,
  ).bind(...codes).all();

  const done = [];
  const left = [];
  const expired = new Set();
  await pool(rows, CONCURRENCY, async (row) => {
    const targets = subs.filter((s) => s.user_id === row.code && !expired.has(s.endpoint));
    if (!take(budget, targets.length)) return left.push(row); // 예산이 모자라면 다음 1분에
    // 마감이 지나도 12시간까지는 보관했다가 전달한다
    const ttl = Math.max(60, Math.floor((row.due_at + STALE_MS - now) / 1000));
    let ok = 0;
    let retry = false;
    for (const sub of targets) {
      const status = await sendWebPush(sub, pushMessage(row), env, Math.min(ttl, 24 * 60 * 60)).catch(() => 0);
      if (status >= 200 && status < 300) ok++;
      else if (status === 404 || status === 410) expired.add(sub.endpoint);
      else if (status === 0 || status === 429 || status >= 500) retry = true;
    }
    // 한 기기라도 받았으면 그 기기에 중복으로 가지 않도록 보낸 것으로 친다
    if (ok > 0 || !retry) done.push({ code: row.code, key: row.key });
    else left.push(row);
  });

  const statements = [...expired].map((e) => env.DB.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').bind(e));
  if (done.length) {
    statements.push(env.DB.prepare(
      `UPDATE reminders SET push_sent = 1, push_claimed_at = NULL FROM json_each(?1) AS j
       WHERE j.value ->> 'code' = reminders.code AND j.value ->> 'key' = reminders.key`,
    ).bind(JSON.stringify(done)));
  }
  if (statements.length) await env.DB.batch(statements);
  await release(env, 'push_claimed_at', left);
  await recordReminders(env, rows, done);
}
