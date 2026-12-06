import { formatTaipeiDateTime } from '@shared/time/taipei-time';

/**
 * 截止日的顯示文字（D-111）。案件詳情的 dueAt 是目前階段的期限（RC-DTV-05），畫面不自己算是哪一個階段的期限；
 * 作業頁只在自己的階段顯示（D-111 第 5 點），其他狀態一律是「—」。不標示逾期（D-111 第 6 點）。
 */
export const INITIAL_STAGE_STATUSES: readonly string[] = ['PENDING_INITIAL_REVIEW', 'INITIAL_REVIEW_IN_PROGRESS'];
export const REREVIEW_STAGE_STATUSES: readonly string[] = ['PENDING_REREVIEW', 'REREVIEW_IN_PROGRESS'];

/** 案件詳情頁（UI-010）：有值就顯示，台北時間。 */
export function dueAtText(dueAt: string | null | undefined): string {
  return formatTaipeiDateTime(dueAt, '—');
}

/** 作業頁（UI-012、UI-013）：狀態在自己的階段才顯示。 */
export function dueAtTextInStage(status: string, dueAt: string | null | undefined, stageStatuses: readonly string[]): string {
  return stageStatuses.includes(status) ? dueAtText(dueAt) : '—';
}

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * 到期日區間的查詢參數（D-138）。畫面選的是台北的日期（YYYY-MM-DD），兩端都含；
 * 後端是 dueFrom 含、dueTo 不含（RC-LST-11），所以 dueTo 送結束日的隔天 00:00（台北時間）。
 * 格式不對的一端不送；開始晚於結束時整個區間不送（避免 RC-LST-12 的 BAD_REQUEST）。
 */
export function dueRangeQuery(fromDate?: string, toDate?: string): { dueFrom?: string; dueTo?: string } {
  const from = fromDate && DATE.test(fromDate) ? fromDate : undefined;
  const to = toDate && DATE.test(toDate) ? toDate : undefined;
  if (from && to && from > to) {
    return {};
  }
  const out: { dueFrom?: string; dueTo?: string } = {};
  if (from) {
    out.dueFrom = `${from}T00:00:00+08:00`;
  }
  if (to) {
    const [, y, m, d] = DATE.exec(to)!;
    const next = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d) + 1));
    out.dueTo = `${next.toISOString().slice(0, 10)}T00:00:00+08:00`;
  }
  return out;
}

/** 開始日期晚於結束日期（畫面提示用；這時不送區間）。 */
export function dueRangeInvalid(fromDate?: string, toDate?: string): boolean {
  return !!fromDate && !!toDate && DATE.test(fromDate) && DATE.test(toDate) && fromDate > toDate;
}
