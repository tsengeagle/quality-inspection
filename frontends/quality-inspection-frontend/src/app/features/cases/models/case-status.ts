/**
 * 案件狀態的值。必須與後端的 CaseStatus 相同（specs/review-case/model.yaml 的列舉 CaseStatus）。
 * 列表的 status 查詢參數只接受這些值，其他值後端回 400 BAD_REQUEST（RC-LST-02）。
 */
export const CASE_STATUSES = [
  'SELECTED_PENDING_ASSIGNMENT',
  'PENDING_INITIAL_REVIEW',
  'INITIAL_REVIEW_IN_PROGRESS',
  'INITIAL_REVIEW_COMPLETED',
  'PENDING_REREVIEW',
  'REREVIEW_IN_PROGRESS',
  'RETURNED',
  'CLOSED',
  'CANCELLED'
] as const;

export type CaseStatus = typeof CASE_STATUSES[number];

/** 狀態的中文名稱，列表的狀態欄與狀態按鈕共用（UI-009 §4.4，D-109 第 9 點）。 */
export const CASE_STATUS_LABELS: Record<CaseStatus, string> = {
  SELECTED_PENDING_ASSIGNMENT: '待分派',
  PENDING_INITIAL_REVIEW: '待初審',
  INITIAL_REVIEW_IN_PROGRESS: '初審中',
  INITIAL_REVIEW_COMPLETED: '初審完成',
  PENDING_REREVIEW: '待複審',
  REREVIEW_IN_PROGRESS: '複審中',
  RETURNED: '已退回',
  CLOSED: '已結案',
  CANCELLED: '已取消'
};

/** 不認得的值照原樣顯示，不要讓畫面空白。 */
export function caseStatusLabel(status: string | null | undefined): string {
  return CASE_STATUS_LABELS[status as CaseStatus] ?? status ?? '';
}
