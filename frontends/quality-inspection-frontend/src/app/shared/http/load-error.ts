/**
 * 讀取失敗的種類（D-118 第 6 點、D-181 第 1 點）。頁面要分得出「沒有權限」「不存在」「其他失敗」，
 * 不可以把讀取失敗顯示成「沒有資料」或資料的某一種狀態。
 */
export type LoadError = 'FORBIDDEN' | 'NOT_FOUND' | 'FAILED';

/** 只看 HTTP 狀態碼：403 是沒有權限，404 是不存在，其餘（含連線失敗與非 HTTP 的錯誤）一律是讀取失敗。 */
export function classifyLoadError(error: unknown): LoadError {
  const status = (error as { status?: unknown } | null | undefined)?.status;

  if (status === 403) {
    return 'FORBIDDEN';
  }
  if (status === 404) {
    return 'NOT_FOUND';
  }
  return 'FAILED';
}
