import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { NEVER, Observable, of, throwError } from 'rxjs';

import { ActorContextService } from '@core/actor-context/actor-context.service';
import { UI_RULES } from '../../../contract/ui-rules.generated';
import { CaseSummaryHeaderComponent } from '../components/case-summary-header/case-summary-header.component';
import { ModeIndicatorStripComponent } from '../components/mode-indicator-strip/mode-indicator-strip.component';
import { ProjectionNoticeBannerComponent } from '../components/projection-notice-banner/projection-notice-banner.component';
import { ScoreSheetAnswerFormComponent } from '../components/score-sheet-answer-form/score-sheet-answer-form.component';
import { StatusOrBlockedBannerComponent } from '../components/status-or-blocked-banner/status-or-blocked-banner.component';
import {
  CaseDetailViewModel,
  CaseMetadataViewModel,
  CasesService,
  SubmissionDetailViewModel,
  SubmissionSummaryItem
} from '../services/cases.service';
import { CaseDetailPageComponent } from './case-detail-page.component';
import { CaseControlCenterNavComponent } from './components/case-control-center-nav/case-control-center-nav.component';
import { InitialSummaryRegionComponent } from './components/initial-summary-region/initial-summary-region.component';
import { LifecycleProgressRegionComponent } from './components/lifecycle-progress-region/lifecycle-progress-region.component';
import { RereviewSummaryRegionComponent } from './components/rereview-summary-region/rereview-summary-region.component';
import { SubmissionAnswersRegionComponent } from './components/submission-answers-region/submission-answers-region.component';

/**
 * 頁面行為的範例（D-178）：specs-ui/case-detail-page/rules.yaml 的每一列，畫出整頁後比對。
 * 頁面元件、十個子元件、登入脈絡服務都是真的；只有 CasesService、Router 是假的。
 * 規則改了就改 specs-ui/ 再執行 node tools/ui-rules/generate.js；這裡不手寫期望值。
 *
 * 後端准不准讀、採用哪一個身分、遮了哪些欄位，作答內容區的內容，提示與模式列的文字不在這裡。
 */
const CASE_ID = 'C-1';

// 假的回應故意帶這些分數與評語（UI010-PAGE-08）
const INITIAL_SCORE = '73.25';
const REREVIEW_SCORE = '81.75';
const FINAL_SCORE = '79.5';
const INITIAL_REVIEW_SCORE = '68.125';
const COMMENTS = ['初審的評語不能出現', '複審的評語不能出現'];

const INITIAL_SUB = { submissionId: 'S-I', stage: 'INITIAL', reviewerId: 'u-r', status: 'SUBMITTED', revisionNo: 2, totalScore: 73.25, isCurrentEffective: true } as SubmissionSummaryItem;
const REREVIEW_SUB = { submissionId: 'S-R', stage: 'REREVIEW', reviewerId: 'u-rr', status: 'SUBMITTED', revisionNo: 1, totalScore: 81.75, isCurrentEffective: true } as SubmissionSummaryItem;

const BUTTON_CODE: Record<string, string> = {
  初審作業: 'initial',
  複審作業: 'rereview',
  案件指派: 'assign',
  'Revision 歷程': 'revisions',
  返回案件列表: 'back'
};
const BUTTON_ROUTE: Record<string, string[]> = {
  initial: ['/cases', CASE_ID, 'initial-review'],
  rereview: ['/cases', CASE_ID, 'rereview'],
  assign: ['/cases', CASE_ID, 'assign'],
  revisions: ['/cases', CASE_ID, 'revisions'],
  back: ['/cases']
};

type Row = (typeof UI_RULES)['case-detail-page']['rows'][number];

function responseOf(row: Row): Observable<CaseDetailViewModel | CaseMetadataViewModel> {
  switch (row.load) {
    case 'forbidden':
      return throwError(() => ({ status: 403 }));
    case 'not_found':
      return throwError(() => ({ status: 404 }));
    case 'failed':
      return throwError(() => ({ status: 500 }));
    case 'pending':
      return NEVER;
    case 'ok':
      break;
    default:
      throw new Error(`規格裡有不認得的 load：${String((row as { load: unknown }).load)}`);
  }
  if (row.shape === 'METADATA') {
    return of({
      projectionType: 'METADATA_ONLY', caseId: CASE_ID, status: row.case_status ?? '',
      projectName: 'P', hospitalId: 'H', reviewerId: 'u-r', rereviewerId: null, updatedAt: null
    });
  }
  if (row.shape !== 'FULL') {
    throw new Error(`規格裡有不認得的 shape：${String((row as { shape: unknown }).shape)}`);
  }
  return of({
    caseId: CASE_ID, status: row.case_status ?? '', projectionType: 'FULL',
    actorRole: row.actor_role as CaseDetailViewModel['actorRole'], isOwner: row.owner === true,
    batchId: 'B', hospitalId: 'H', reviewerId: 'u-r', rereviewerId: 'u-rr',
    medicalRecordType: 'OUTPATIENT', sourceCaseKey: 'K',
    initialReviewScore: 68.125, finalScore: 79.5, dueAt: '2026-05-01T08:00:00Z',
    submissions: row.rereview_sub ? [INITIAL_SUB, REREVIEW_SUB] : [INITIAL_SUB],
    latestRereviewSubmissionId: row.rereview_sub ? 'S-R' : null
  });
}

function render(row: Row): { fixture: ComponentFixture<CaseDetailPageComponent>; casesService: jasmine.SpyObj<CasesService>; router: jasmine.SpyObj<Router> } {
  const casesService = jasmine.createSpyObj<CasesService>('CasesService', ['getCaseDetailOrMetadata', 'getCaseScoreSheet', 'getSubmissionDetail']);
  casesService.getCaseDetailOrMetadata.and.returnValue(responseOf(row));
  casesService.getCaseScoreSheet.and.returnValue(of({ caseId: CASE_ID, scoreSheetVersionId: 'SS', sections: [] }));
  casesService.getSubmissionDetail.and.callFake((id: string) => of({
    submissionId: id, caseId: CASE_ID, stage: id === 'S-I' ? 'INITIAL' : 'REREVIEW', reviewerId: 'u-x', status: 'SUBMITTED', revisionNo: 1,
    totalScore: id === 'S-I' ? 73.25 : 81.75, comment: id === 'S-I' ? COMMENTS[0] : COMMENTS[1], submittedAt: '2026-04-01T08:00:00Z', answers: []
  } as unknown as SubmissionDetailViewModel));
  const router = jasmine.createSpyObj<Router>('Router', ['navigate']);
  const actor = new ActorContextService({ rawState$: of({}), initialize: () => undefined } as never);

  TestBed.configureTestingModule({
    declarations: [
      CaseDetailPageComponent, CaseSummaryHeaderComponent, StatusOrBlockedBannerComponent, ModeIndicatorStripComponent,
      ProjectionNoticeBannerComponent, CaseControlCenterNavComponent, InitialSummaryRegionComponent, RereviewSummaryRegionComponent,
      LifecycleProgressRegionComponent, SubmissionAnswersRegionComponent, ScoreSheetAnswerFormComponent
    ],
    providers: [
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ caseId: CASE_ID }) } } },
      { provide: Router, useValue: router },
      { provide: CasesService, useValue: casesService },
      { provide: ActorContextService, useValue: actor }
    ]
  });
  const fixture = TestBed.createComponent(CaseDetailPageComponent);
  fixture.detectChanges();
  fixture.detectChanges();
  return { fixture, casesService, router };
}

describe('案件詳情頁的規則（specs-ui/case-detail-page）', () => {
  const spec = UI_RULES['case-detail-page'];

  it('規格有範例', () => {
    expect(spec.rows.length).toBeGreaterThan(0);
  });

  spec.rows.forEach((row, index) => {
    const label = `第 ${index + 1} 列：${row.load}／${row.shape}／${row.actor_role}／owner=${row.owner}／${row.case_status}／複審提交=${row.rereview_sub}`;

    it(label, () => {
      const { fixture, casesService, router } = render(row);
      const el: HTMLElement = fixture.nativeElement;
      const text = el.textContent ?? '';
      const has = (selector: string): boolean => el.querySelector(selector) !== null;

      // UI010-PAGE-02、10、11
      const banner = el.querySelector('app-status-or-blocked-banner');
      const bannerText = banner?.textContent ?? '';
      const bannerKind = banner === null ? 'none' : bannerText.includes('終止') ? 'terminal' : 'error';
      expect(bannerKind).withContext('提示').toBe(row.banner);

      // UI010-PAGE-03、04、05、10、11、12
      const buttons = Array.from(el.querySelectorAll('button'));
      const codes = buttons.map(button => BUTTON_CODE[button.textContent?.trim() ?? ''] ?? `不認得的按鈕「${button.textContent?.trim()}」`);
      expect(codes.length === 0 ? 'none' : codes.join('+')).withContext('頁面上的按鈕').toBe(row.buttons);
      expect(el.querySelectorAll('a').length).withContext('連結').toBe(0);
      buttons.forEach((button, i) => {
        router.navigate.calls.reset();
        button.click();
        expect(router.navigate.calls.allArgs()).withContext(`按鈕 ${codes[i]} 導到的路由`).toEqual([[BUTTON_ROUTE[codes[i]]]]);
      });

      // UI010-PAGE-09
      expect(has('[data-testid="case-metadata-block"]')).withContext('案件 metadata 區塊').toBe(row.metadata_block);
      const headerNotice = (el.querySelector('app-projection-notice-banner')?.textContent ?? '').trim() !== '';
      expect(headerNotice).withContext('頁首的 metadata 提示').toBe(row.metadata_block);

      // UI010-PAGE-06
      expect(has('app-initial-summary-region')).withContext('初審摘要').toBe(row.summaries);
      expect(has('app-rereview-summary-region')).withContext('複審摘要').toBe(row.summaries);

      // UI010-PAGE-07
      expect(has('[data-testid="case-detail-initial-answers"]')).withContext('初審作答內容區').toBe(row.answers);
      expect(has('[data-testid="case-detail-rereview-answers"]')).withContext('複審作答內容區').toBe(row.answers);
      if (!row.answers) {
        expect(casesService.getSubmissionDetail).withContext('不讀提交明細').not.toHaveBeenCalled();
        expect(casesService.getCaseScoreSheet).withContext('不讀題目').not.toHaveBeenCalled();
      }

      // UI010-PAGE-08
      if (row.actor_role === 'REVIEWER' || row.actor_role === 'REREVIEWER') {
        [INITIAL_SCORE, REREVIEW_SCORE, ...COMMENTS].forEach(secret =>
          expect(text).withContext(`提交的分數或評語 ${secret}`).not.toContain(secret));
      }
      if (row.actor_role === 'REREVIEWER') {
        [FINAL_SCORE, INITIAL_REVIEW_SCORE].forEach(secret =>
          expect(text).withContext(`複審醫師不能看到 ${secret}`).not.toContain(secret));
      }

      expect(has('app-lifecycle-progress-region')).withContext('生命週期區').toBe(row.lifecycle);

      // UI010-PAGE-10、11：載入失敗與載入中沒有模式列
      if (row.load !== 'ok') {
        expect(has('app-mode-indicator-strip')).withContext('模式列').toBe(false);
      }
    });
  });
});
