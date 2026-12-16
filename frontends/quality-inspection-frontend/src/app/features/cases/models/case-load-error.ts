import { LoadError, classifyLoadError } from '@shared/http/load-error';

/**
 * 案件載入失敗的種類。頁面要分得出「沒有權限」「案件不存在」「其他失敗」，
 * 不可以把載入失敗顯示成案件的某一種狀態（UI-010 §9.2、§9.3；UI-012 §4.3、§9.5；UI-013 §9.5）。
 */
export type CaseLoadError = LoadError;

/** 分類的規則在 shared/http/load-error.ts（D-181 第 1 點：抽選的頁面也用同一套）。 */
export const classifyCaseLoadError = classifyLoadError;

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
