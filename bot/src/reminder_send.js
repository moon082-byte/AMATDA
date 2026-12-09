// 1분마다(cron) 시각이 된 리마인더를 텔레그램으로 보낸다.
// - 보내기 전에 '보내는 중'으로 표시해 같은 알림이 두 번 가지 않게 한다 (claim.js)
// - 대화방이 다른 알림은 동시에, 같은 대화방은 차례로 보낸다 (텔레그램: 대화방당 초당 1건)
// - 외부 호출 예산(budget.js)을 다 쓰거나 텔레그램이 기다리라고(429) 하면 남은 것은 다음 1분에 보낸다
// - 끈질긴 알림을 켠 계정은 확인하지 않은 알림을 5분마다 최대 3번 더 보낸다 (nag.js)

import { CONCURRENCY, pool, sendBudget, take } from './budget.js';
import { claim, CLAIM_MS, release } from './claim.js';
import { markDelivered, unlinkCodes } from './db.js';
import { recordReminders } from './inbox.js';
import { STALE_MS } from './logic.js';
import { afterSend, nagKeyboard, nagText } from './nag.js';
import { tg } from './telegram.js';

const COLS = `r.code, r.key, r.text, r.buttons, r.ack_id, r.sent, r.repeats, l.chat_id, COALESCE(u.nag_enabled, 0) AS nag`;
const FROM = 'FROM reminders r JOIN links l ON l.code = r.code LEFT JOIN users u ON u.id = l.user_id';
const FREE = 'r.due_at >= ?1 AND (r.claimed_at IS NULL OR r.claimed_at < ?3)';

/** 끈질긴 알림인지 (예전 앱 연결처럼 계정이 없는 연결은 쓰지 않는다) */
const isNag = (row) => row.nag === 1 && !!row.ack_id;

export async function sendDueReminders(env, budget = sendBudget(env)) {
  if (budget.left <= 0) return;
  const now = Date.now();
  // 처음 보낼 것과 다시 보낼 것(끈질긴 알림)을 따로 찾아 각각 인덱스를 쓰게 한다.
  // 다시 보낼 것은 sent 인덱스로 보낸 알림 전체를 읽지 않도록 확인 안 한 알림만 담은 인덱스(0018)를 쓴다
  const { results } = await env.DB.prepare(
    `SELECT * FROM (
       SELECT ${COLS}, r.fire_at AS at ${FROM} WHERE r.sent = 0 AND r.fire_at <= ?2 AND ${FREE}
       UNION ALL
       SELECT ${COLS}, r.next_at AS at ${FROM.replace('reminders r', 'reminders r INDEXED BY reminders_nag')}
       WHERE r.sent = 1 AND r.acked = 0 AND r.next_at <= ?2 AND u.nag_enabled = 1 AND ${FREE}
     ) ORDER BY at LIMIT ?4`,
  ).bind(now - STALE_MS, now, now - CLAIM_MS, budget.left).all();
  const rows = await claim(env, 'claimed_at', results, now);
  if (!rows.length) return;

  const chats = new Map();
  for (const row of rows) chats.set(row.chat_id, [...(chats.get(row.chat_id) ?? []), row]);
  const done = [];
  const left = [];
  const blocked = new Set();
  let paused = false; // 텔레그램이 429(너무 많음)를 보내면 이번 1분은 멈춘다
  await pool([...chats.values()], CONCURRENCY, async (chatRows) => {
    for (const row of chatRows) {
      const res = paused || blocked.has(row.code) ? null : await sendOne(env, row, budget);
      if (res?.status === 403) {
        blocked.add(row.code); // 사용자가 봇을 차단함
      } else if (res?.ok) {
        done.push(afterSend(row, isNag(row), now));
      } else if (res?.status === 400) {
        // 400(잘못된 요청)은 다시 보내도 실패하므로 보낸 것으로 처리하고 더 보내지 않는다
        done.push(afterSend(row, false, now));
      } else {
        if (res?.status === 429) paused = true;
        left.push(row); // 예산 부족·일시적인 오류: 다음 1분에
      }
    }
  });
  await markDelivered(env, done);
  await release(env, 'claimed_at', left);
  await recordReminders(env, rows.filter((r) => !r.sent), done); // 처음 보낸 것만 알림함에
  await unlinkCodes(env, [...blocked]);
}

/**
 * 한 건 보내기. [앱에서 보기]는 미니앱 버튼(개인 대화방만 가능)으로, 텔레그램이 거부하면 링크 버튼,
 * 그래도 안 되면 글만 보낸다. 예산이 모자라 다 시도하지 못하면 null.
 */
async function sendOne(env, row, budget) {
  const message = { chat_id: row.chat_id, text: nagText(row.text, row.sent ? row.repeats + 2 : 1) };
  const ackId = isNag(row) ? row.ack_id : null;
  const tries = [
    ...(row.chat_id > 0 ? [nagKeyboard(row.buttons, ackId, { webApp: true })] : []),
    nagKeyboard(row.buttons, ackId),
    undefined,
  ];
  let res = null;
  for (const keyboard of tries) {
    if (!take(budget)) return null;
    res = await tg(env, 'sendMessage', keyboard ? { ...message, reply_markup: keyboard } : message)
      .catch(() => ({ ok: false, status: 0 })); // 네트워크 오류는 일시적인 오류로
    if (res.status !== 400) break;
  }
  return res;
}
