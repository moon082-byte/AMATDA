// 1분 작업(cron) 한 번에 쓸 외부 호출(텔레그램·푸시·노션) 예산. 모든 발송 단계가 차례로 나눠 쓴다.
// 무료 요금제는 실행 한 번에 외부 호출이 50건까지라, 관리자 오류 알림 몫을 남기고 45건.
// 유료 요금제(실행당 1만 건)로 바꾸면 wrangler.toml의 SEND_BUDGET을 올린다.

export const DEFAULT_SEND_BUDGET = 45;

/** 동시에 응답을 기다릴 수 있는 외부 연결 수 (Workers 제한: 6) */
export const CONCURRENCY = 6;

/** 이번 실행의 예산 { left } */
export function sendBudget(env) {
  const n = Number(env?.SEND_BUDGET);
  return { left: Number.isInteger(n) && n > 0 ? n : DEFAULT_SEND_BUDGET };
}

/** 예산에서 [n]건을 쓴다. 모자라면 쓰지 않고 false. 예산이 없으면(요청 처리 중 바로 보낼 때) 늘 true */
export function take(budget, n = 1) {
  if (!budget) return true;
  if (budget.left < n) return false;
  budget.left -= n;
  return true;
}

/** [items]를 최대 [limit]개씩 동시에 처리한다 */
export async function pool(items, limit, fn) {
  let next = 0;
  const worker = async () => {
    while (next < items.length) await fn(items[next++]);
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}
