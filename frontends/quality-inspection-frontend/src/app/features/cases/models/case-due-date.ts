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
