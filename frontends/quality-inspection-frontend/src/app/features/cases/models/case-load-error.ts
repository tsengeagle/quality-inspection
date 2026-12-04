/**
 * 案件載入失敗的種類。頁面要分得出「沒有權限」「案件不存在」「其他失敗」，
 * 不可以把載入失敗顯示成案件的某一種狀態（UI-010 §9.2、§9.3；UI-012 §4.3、§9.5；UI-013 §9.5）。
 */
export type CaseLoadError = 'FORBIDDEN' | 'NOT_FOUND' | 'FAILED';

/** 只看 HTTP 狀態碼：403 是沒有權限，404 是不存在，其餘（含非 HTTP 的錯誤）一律是載入失敗。 */
export function classifyCaseLoadError(error: unknown): CaseLoadError {
  const status = (error as { status?: unknown } | null | undefined)?.status;

  if (status === 403) {
    return 'FORBIDDEN';
  }
  if (status === 404) {
    return 'NOT_FOUND';
  }
  return 'FAILED';
}

/** 頁首「階段」欄位在載入失敗時顯示的文字。 */
export function caseLoadErrorLabel(error: CaseLoadError): string {
  switch (error) {
    case 'FORBIDDEN':
      return '無權限';
    case 'NOT_FOUND':
      return '案件不存在';
    default:
      return '載入失敗';
  }
}

/** 作業頁（初審、複審）的提示。 */
export function workPageLoadErrorMessage(error: CaseLoadError): string {
  switch (error) {
    case 'FORBIDDEN':
      return '無權限處理此案件。';
    case 'NOT_FOUND':
      return '案件不存在。';
    default:
      return '案件載入失敗，請重新整理頁面。';
  }
}
