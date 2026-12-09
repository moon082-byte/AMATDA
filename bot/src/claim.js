// 보내기 전에 '보내는 중'으로 표시하기 (중복 발송 방지)
// 1분 작업이 길어져 다음 실행과 겹쳐도, 표시에 성공한 쪽만 그 알림을 보낸다.
// 보내지 못한 것은 바로 풀어 다음 1분에 다시 보내고, 작업이 도중에 죽으면 CLAIM_MS 뒤에 다시 집는다.

/** 보내다 멈춘 알림을 다시 집기까지 기다리는 시간 */
export const CLAIM_MS = 2 * 60 * 1000;

const COLUMNS = new Set(['claimed_at', 'push_claimed_at']);
const keys = (rows) => JSON.stringify(rows.map(({ code, key }) => ({ code, key })));
const MATCH = `j.value ->> 'code' = reminders.code AND j.value ->> 'key' = reminders.key`;

/** [rows] 중 이번 실행이 표시에 성공한 것만 돌려준다. column: claimed_at(텔레그램) | push_claimed_at(푸시) */
export async function claim(env, column, rows, now) {
  if (!COLUMNS.has(column)) throw new Error(`claim: ${column}`);
  if (!rows.length) return [];
  const { results } = await env.DB.prepare(
    `UPDATE reminders SET ${column} = ?2 FROM json_each(?1) AS j
     WHERE ${MATCH} AND (reminders.${column} IS NULL OR reminders.${column} < ?3)
     RETURNING reminders.code AS code, reminders.key AS key`,
  ).bind(keys(rows), now, now - CLAIM_MS).all();
  const got = new Set(results.map((r) => `${r.code}\n${r.key}`));
  return rows.filter((r) => got.has(`${r.code}\n${r.key}`));
}

/** 보내지 못한 [rows]의 표시를 풀어 다음 실행이 다시 보내게 한다 */
export async function release(env, column, rows) {
  if (!COLUMNS.has(column)) throw new Error(`release: ${column}`);
  if (!rows.length) return;
  await env.DB.prepare(`UPDATE reminders SET ${column} = NULL FROM json_each(?1) AS j WHERE ${MATCH}`)
    .bind(keys(rows)).run();
}
