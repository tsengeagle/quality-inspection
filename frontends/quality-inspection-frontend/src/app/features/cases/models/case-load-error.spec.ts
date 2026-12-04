import { HttpErrorResponse } from '@angular/common/http';

import { caseLoadErrorLabel, classifyCaseLoadError, workPageLoadErrorMessage } from './case-load-error';

describe('classifyCaseLoadError', () => {
  it('maps 403 to FORBIDDEN and 404 to NOT_FOUND', () => {
    expect(classifyCaseLoadError(new HttpErrorResponse({ status: 403 }))).toBe('FORBIDDEN');
    expect(classifyCaseLoadError(new HttpErrorResponse({ status: 404 }))).toBe('NOT_FOUND');
  });

  it('treats every other failure as FAILED, including errors that are not HTTP responses', () => {
    expect(classifyCaseLoadError(new HttpErrorResponse({ status: 500 }))).toBe('FAILED');
    expect(classifyCaseLoadError(new HttpErrorResponse({ status: 0 }))).toBe('FAILED');
    expect(classifyCaseLoadError(new Error('metadata 形狀'))).toBe('FAILED');
    expect(classifyCaseLoadError(null)).toBe('FAILED');
    expect(classifyCaseLoadError(undefined)).toBe('FAILED');
    expect(classifyCaseLoadError('403')).toBe('FAILED');
  });

  it('gives each kind its own wording', () => {
    expect(caseLoadErrorLabel('FORBIDDEN')).toBe('無權限');
    expect(caseLoadErrorLabel('NOT_FOUND')).toBe('案件不存在');
    expect(caseLoadErrorLabel('FAILED')).toBe('載入失敗');
    expect(workPageLoadErrorMessage('FORBIDDEN')).toContain('無權限處理此案件');
    expect(workPageLoadErrorMessage('NOT_FOUND')).toContain('案件不存在');
    expect(workPageLoadErrorMessage('FAILED')).toContain('案件載入失敗');
  });
});
