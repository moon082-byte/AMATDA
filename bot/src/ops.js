// 운영 감시: 서버 오류·1분 작업(cron) 실패를 관리자(OWNER_EMAIL) 텔레그램으로 알리고,
// 가동 확인용 /api/health에 cron이 마지막으로 돈 시각을 알려 준다.
// 같은 종류의 오류는 10분에 한 번만 알리고 그사이 생긴 건수를 함께 보낸다 (오류가 쏟아져도 알림이 넘치지 않게).

import { sendBudget } from './budget.js';
import { parseEmails } from './logic.js';
import { tg } from './telegram.js';

export const ALERT_GAP_MS = 10 * 60 * 1000;
/** cron이 이보다 오래 돌지 않았으면 /api/health가 503 */
export const CRON_STALE_MS = 5 * 60 * 1000;

/** 사용자에게 보여 주고 로그·알림에서 같은 오류를 찾을 짧은 코드 (6자리) */
export const errorCode = () =>
  [...crypto.getRandomValues(new Uint8Array(3))].map((b) => b.toString(16).padStart(2, '0')).join('');

const describe = (e) => String(e?.stack ?? e?.message ?? e).split('\n').slice(0, 3).join('\n').slice(0, 500);

/**
 * 오류를 로그에 남기고 관리자에게 알린 뒤 오류 코드를 돌려준다.
 * 알림이 실패해도 원래 처리에는 영향을 주지 않는다.
 */
export async function reportError(env, kind, error, { code = errorCode(), where = '' } = {}) {
  console.error(`[${kind}] 코드 ${code} ${where}`, error);
  try {
    const detail = describe(error);
    const row = await env.DB.prepare(
      `INSERT INTO ops_alerts (kind, pending, sent_at, last_error) VALUES (?1, 1, 0, ?2)
       ON CONFLICT (kind) DO UPDATE SET pending = pending + 1, last_error = ?2
       RETURNING pending, sent_at`,
    ).bind(kind, detail).first();
    const now = Date.now();
    if (now - row.sent_at < ALERT_GAP_MS) return code;
    // 여러 요청이 동시에 실패해도 한 번만 보내도록 보낼 차례를 먼저 차지한다
    const claimed = await env.DB.prepare(
      'UPDATE ops_alerts SET sent_at = ?2, pending = 0 WHERE kind = ?1 AND sent_at = ?3 RETURNING kind',
    ).bind(kind, now, row.sent_at).first();
    if (!claimed) return code;
    await notifyAdmins(env, [
      `🚨 아맞다 서버 오류: ${kind}`,
      where && `위치: ${where}`,
      `코드: ${code}`,
      row.pending > 1 ? `지난 알림 뒤로 ${row.pending}건 (같은 오류는 10분에 한 번만 알려요)` : '',
      detail,
    ].filter(Boolean).join('\n'));
  } catch (e) {
    console.error('운영 알림 실패', e);
  }
  return code;
}

/** 관리자 계정에 연결된 텔레그램 대화방으로 보낸다 */
async function notifyAdmins(env, text) {
  const emails = [...parseEmails(env.OWNER_EMAIL)];
  if (!env.BOT_TOKEN || !emails.length) return;
  const { results } = await env.DB.prepare(
    `SELECT DISTINCT l.chat_id FROM links l JOIN users u ON u.id = l.user_id
     WHERE lower(u.email) IN (${emails.map(() => '?').join(',')})`,
  ).bind(...emails).all();
  for (const { chat_id } of results) {
    const res = await tg(env, 'sendMessage', { chat_id, text });
    if (!res.ok) console.error('운영 알림 보내기 실패', res.status, res.description);
  }
}

/**
 * 1분 작업을 차례대로 돌린다. 모든 단계가 외부 호출 예산 하나(budget.js)를 앞에서부터 나눠 쓴다.
 * 한 단계가 실패해도 다음 단계는 계속하고 실패는 알린다. 끝나면 돈 시각을 남긴다.
 * steps: [[이름, (env, budget) => Promise], ...]
 */
export async function runCron(env, steps) {
  const budget = sendBudget(env);
  for (const [name, run] of steps) {
    try {
      await run(env, budget);
    } catch (e) {
      await reportError(env, `cron:${name}`, e);
    }
  }
  await env.DB.prepare(
    `INSERT INTO ops_heartbeat (name, at) VALUES ('cron', ?1) ON CONFLICT (name) DO UPDATE SET at = ?1`,
  ).bind(Date.now()).run();
}

/** 가동 상태: cron이 5분 안에 돌았으면 200, 아니면 503. 로그인 없이 부를 수 있어 시각 외에는 알려 주지 않는다. */
export async function health(env) {
  const row = await env.DB.prepare("SELECT at FROM ops_heartbeat WHERE name = 'cron'").first();
  const ago = row ? Date.now() - row.at : null;
  const ok = ago !== null && ago < CRON_STALE_MS;
  return [{ ok, cronAgoSeconds: ago === null ? null : Math.round(ago / 1000) }, ok ? 200 : 503];
}
