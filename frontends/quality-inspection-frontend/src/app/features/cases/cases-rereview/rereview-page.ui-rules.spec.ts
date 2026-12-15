import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { NEVER, Observable, of, throwError } from 'rxjs';

import { UI_RULES } from '../../../contract/ui-rules.generated';
import { CaseSummaryHeaderComponent } from '../components/case-summary-header/case-summary-header.component';
import { ModeIndicatorStripComponent } from '../components/mode-indicator-strip/mode-indicator-strip.component';
import { ProjectionNoticeBannerComponent } from '../components/projection-notice-banner/projection-notice-banner.component';
import { ReviewCommandBarComponent } from '../components/review-command-bar/review-command-bar.component';
import { ReviewFormSummaryStripComponent } from '../components/review-form-summary-strip/review-form-summary-strip.component';
import { ReviewVersionSummaryRegionComponent } from '../components/review-version-summary-region/review-version-summary-region.component';
import { ScoreSheetAnswerFormComponent } from '../components/score-sheet-answer-form/score-sheet-answer-form.component';
import { StatusOrBlockedBannerComponent } from '../components/status-or-blocked-banner/status-or-blocked-banner.component';
import { CaseDetailViewModel, CaseScoreSheetViewModel, CasesService, SubmissionDetailViewModel } from '../services/cases.service';
import { RereviewPageComponent } from './rereview-page.component';

/**
 * 頁面行為的範例（D-177）：specs-ui/rereview-page/rules.yaml 的每一列，畫出整頁後比對。
 * 頁面元件與子元件都是真的；只有 CasesService 是假的。
 * 規則改了就改 specs-ui/ 再執行 node tools/ui-rules/generate.js；這裡不手寫期望值。
 *
 * 後端在什麼情況給哪一種作業脈絡、表單的互動與命令的流程、提示的文字不在這裡。
 */
const CASE_ID = 'C-1';
const OWN_SUBMISSION = 'SUB-OWN';
const OWN_COMMENT = '自己的評語';
// 假的回應故意放進初審的分數與評語（型別以外的欄位）：畫面上不能出現（UI013-PAGE-08）
const INITIAL_SCORE = '73.25';
const FINAL_SCORE = '81.75';
const INITIAL_COMMENT = '初審的評語不能出現';

// 規格裡動作的簡稱 → 契約的 allowedActions
const ACTION: Record<string, string> = {
  start: 'START_REREVIEW', save: 'SAVE_REREVIEW_DRAFT', submit: 'SUBMIT_REREVIEW',
  revise: 'REVISE_REREVIEW', close: 'CLOSE_REREVIEW'
};
// 畫面上按鈕的文字 → 規格裡的簡稱
const BUTTON: Record<string, string> = { 開始複審: 'start', 保存複審草稿: 'save', 提交複審: 'submit', 提交複審修正: 'revise', 結案: 'close' };
const LOAD_ERROR_STATUS: Record<string, number> = { forbidden: 403, not_found: 404, failed: 500 };

function split(value: string | null): string[] {
  return value === null ? [] : value.split('+');
}

function scoreSheet(sheet: string): Observable<CaseScoreSheetViewModel> {
  if (sheet === 'failed') {
    return throwError(() => ({ status: 500 }));
  }
  if (sheet !== 'ok' && sheet !== 'required_missing') {
    throw new Error(`規格裡有不認得的 sheet：${sheet}`);
  }
  const item = (itemId: string, requiredRule: string) => ({
    itemId, code: itemId, title: `題目 ${itemId}`, scoreType: 'RANGE', maxScore: 20, weight: 1, requiredRule, conditionExpression: null
  });
  return of({
    caseId: CASE_ID, scoreSheetVersionId: 'SS-1',
    sections: [{ sectionId: 'SEC-1', title: '第一章', items: [item('ITEM-1', 'OPTIONAL'), item('ITEM-2', sheet === 'required_missing' ? 'ALWAYS_REQUIRED' : 'OPTIONAL')] }]
  } as unknown as CaseScoreSheetViewModel);
}

type Row = (typeof UI_RULES)['rereview-page']['rows'][number];

function caseDetail(row: Row): Observable<CaseDetailViewModel> {
  if (row.load === 'pending') {
    return NEVER;
  }
  if (row.load !== 'ok') {
    const status = LOAD_ERROR_STATUS[row.load];
    if (!status) {
      throw new Error(`規格裡有不認得的 load：${row.load}`);
    }
    return throwError(() => ({ status }));
  }

  const ref = (status: string) => ({ submissionId: OWN_SUBMISSION, version: 1, status });
  let context: Record<string, unknown> | undefined;
  if (row.page_mode !== null) {
    context = {
      pageMode: row.page_mode === 'NEW' ? 'NEW_REREVIEW' : row.page_mode,
      hasDraft: false, hasSubmittedBase: false,
      readonly: row.blocked, blocked: row.blocked, blockedReason: row.blocked_reason,
      scoreSheetVersionId: 'SS-1',
      allowedActions: split(row.actions).map(name => {
        if (!ACTION[name]) {
          throw new Error(`規格裡有不認得的動作：${name}`);
        }
        return ACTION[name];
      }),
      initialSubmissionId: 'SUB-INIT-9', initialReviewerId: 'u-r1', initialReviewerName: null,
      initialTotalScore: Number(INITIAL_SCORE), finalScore: Number(FINAL_SCORE), initialComment: INITIAL_COMMENT
    };
    if (row.own) {
      if (row.page_mode === 'EDIT_DRAFT') {
        Object.assign(context, { hasDraft: true, editableSubmission: ref('DRAFT'), currentSubmission: ref('DRAFT') });
      } else {
        Object.assign(context, { hasSubmittedBase: true, basedOnVersion: ref('SUBMITTED'), currentSubmission: ref('SUBMITTED') });
      }
    }
  }
  return of({
    caseId: CASE_ID, status: row.case_status ?? '', projectionType: 'FULL', actorRole: 'REREVIEWER', isOwner: true,
    batchId: 'B-1', hospitalId: 'H-1', reviewerId: 'u-r1', rereviewerId: 'u-rr1',
    medicalRecordType: 'OUTPATIENT', sourceCaseKey: 'SK-1', submissions: [],
    initialReviewScore: Number(INITIAL_SCORE), finalScore: Number(FINAL_SCORE), initialReviewComment: INITIAL_COMMENT,
    rereviewContext: context
  } as unknown as CaseDetailViewModel);
}

async function render(row: Row): Promise<ComponentFixture<RereviewPageComponent>> {
  const casesService = jasmine.createSpyObj<CasesService>('CasesService', ['getCaseDetail', 'getSubmissionDetail', 'getCaseScoreSheet']);
  casesService.getCaseDetail.and.returnValue(caseDetail(row));
  casesService.getCaseScoreSheet.and.returnValue(scoreSheet(row.sheet));
  casesService.getSubmissionDetail.and.returnValue(of({
    submissionId: OWN_SUBMISSION, caseId: CASE_ID, stage: 'REREVIEW', revisionNo: 1, status: 'DRAFT', reviewerId: 'u-me',
    answers: [{ itemId: 'ITEM-1', answerValue: '10' }], comment: OWN_COMMENT, totalScore: 66, maskedFields: []
  } as unknown as SubmissionDetailViewModel));

  TestBed.configureTestingModule({
    declarations: [
      RereviewPageComponent, CaseSummaryHeaderComponent, ProjectionNoticeBannerComponent, StatusOrBlockedBannerComponent,
      ModeIndicatorStripComponent, ReviewFormSummaryStripComponent, ReviewCommandBarComponent,
      ReviewVersionSummaryRegionComponent, ScoreSheetAnswerFormComponent
    ],
    imports: [FormsModule],
    providers: [
      { provide: CasesService, useValue: casesService },
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ caseId: CASE_ID }) } } }
    ]
  });
  const fixture = TestBed.createComponent(RereviewPageComponent);
  // 評語欄用 ngModel，停用與內容要等表單綁定完成才會反映在畫面上
  for (let i = 0; i < 3; i++) {
    fixture.detectChanges();
    await fixture.whenStable();
  }
  fixture.detectChanges();
  return fixture;
}

function lockState(controls: Array<{ disabled: boolean }>): string {
  if (controls.length === 0) {
    return 'none';
  }
  if (controls.every(control => control.disabled)) {
    return 'locked';
  }
  if (controls.every(control => !control.disabled)) {
    return 'editable';
  }
  return 'mixed';
}

describe('複審作業頁的規則（specs-ui/rereview-page）', () => {
  const spec = UI_RULES['rereview-page'];

  it('規格有範例', () => {
    expect(spec.rows.length).toBeGreaterThan(0);
  });

  spec.rows.forEach((row, index) => {
    const label = `第 ${index + 1} 列：${row.load}／${row.case_status}／${row.page_mode}／${row.blocked_reason}／blocked=${row.blocked}／${row.actions}／${row.sheet}／own=${row.own}`;

    it(label, async () => {
      const fixture = await render(row);
      const el: HTMLElement = fixture.nativeElement;

      expect(el.querySelector('app-status-or-blocked-banner') !== null).withContext('提示').toBe(row.banner);

      const form = el.querySelector('section.rereview-shell');
      expect(form !== null).withContext('表單區').toBe(row.form);

      const answerControls = Array.from(el.querySelectorAll<HTMLInputElement | HTMLSelectElement>(
        'app-score-sheet-answer-form input, app-score-sheet-answer-form select, app-score-sheet-answer-form textarea'));
      expect(lockState(answerControls)).withContext('作答區').toBe(row.answers);

      const comment = el.querySelector<HTMLTextAreaElement>('[data-testid="rereview-comment-input"]');
      expect(comment === null ? null : lockState([comment])).withContext('評語').toBe(row.comment);

      const buttons = Array.from(el.querySelectorAll<HTMLButtonElement>('app-review-command-bar button'));
      const named = buttons.map(button => {
        const text = button.textContent?.trim() ?? '';
        if (!BUTTON[text]) {
          throw new Error(`畫面上有規格不認得的按鈕：${text}`);
        }
        return { name: BUTTON[text], disabled: button.disabled };
      });
      expect(named.map(button => button.name)).withContext('操作列上的按鈕').toEqual(split(row.buttons));
      expect(named.filter(button => !button.disabled).map(button => button.name)).withContext('可以按的按鈕').toEqual(split(row.enabled));
      // 操作列以外沒有別的按鈕或連結
      expect(el.querySelectorAll('button, a').length).withContext('按鈕與連結的總數').toBe(buttons.length);

      // UI013-PAGE-08
      expect(el.querySelector('[data-testid="rereview-initial-summary-reference"]') !== null).withContext('初審摘要參照').toBe(row.initial_ref);
      const text = el.textContent ?? '';
      [INITIAL_SCORE, FINAL_SCORE, INITIAL_COMMENT].forEach(secret => expect(text).withContext(`初審的資料 ${secret}`).not.toContain(secret));
      // 寫死的假資料不能出現（D-177 第 3 點）
      ['SUB-INITIAL-001', '原初審醫師'].forEach(fake => expect(text).withContext(`假資料 ${fake}`).not.toContain(fake));

      // UI013-PAGE-09
      expect(el.querySelector('[data-testid="rereview-total-score"]') !== null).withContext('草稿總分').toBe(row.draft_total);
    });
  });
});
