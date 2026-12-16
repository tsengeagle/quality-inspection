import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { NEVER, Observable, of, throwError } from 'rxjs';

import { ActorContextService } from '@core/actor-context/actor-context.service';
import { UI_RULES } from '../../../contract/ui-rules.generated';
import { CaseSummaryHeaderComponent } from '../components/case-summary-header/case-summary-header.component';
import { ModeIndicatorStripComponent } from '../components/mode-indicator-strip/mode-indicator-strip.component';
import { ProjectionNoticeBannerComponent } from '../components/projection-notice-banner/projection-notice-banner.component';
import { StatusOrBlockedBannerComponent } from '../components/status-or-blocked-banner/status-or-blocked-banner.component';
import { CasesService, RevisionHistoryItem, RevisionHistoryViewModel } from '../services/cases.service';
import { RevisionCompareSummaryComponent } from './components/revision-compare-summary/revision-compare-summary.component';
import { RevisionTimelineComponent } from './components/revision-timeline/revision-timeline.component';
import { RevisionHistoryPageComponent } from './revision-history-page.component';

/**
 * 頁面行為的範例（D-176）：specs-ui/revision-history-page/rules.yaml 的每一列，畫出整頁後比對。
 * 頁面元件、子元件、登入脈絡服務都是真的；只有 CasesService、Router 是假的。
 * 規則改了就改 specs-ui/ 再執行 node tools/ui-rules/generate.js；這裡不手寫期望值。
 *
 * 後端遮了哪些欄位、採用哪一個身分、提示的文字、讀取失敗時的訊息不在這裡。
 */
const CASE_ID = 'C-1';

// 假的回應故意每一筆都帶分數與評語：畫面上不能出現（UI014-PAGE-04）
const SCORES = ['88.5', '91.25', '77.75'];
const COMMENTS = ['評語甲', '評語乙', '評語丙'];
const REVISIONS: RevisionHistoryItem[] = [
  { submissionId: 'S-1', stage: 'INITIAL', reviewerId: 'u-r1', status: 'SUPERSEDED', revisionNo: 1, totalScore: 88.5, comment: COMMENTS[0], submittedAt: '2026-04-01T08:00:00Z', supersededBySubmissionId: 'S-2', isCurrentEffective: false },
  { submissionId: 'S-2', stage: 'INITIAL', reviewerId: 'u-r1', status: 'SUBMITTED', revisionNo: 2, totalScore: 91.25, comment: COMMENTS[1], submittedAt: '2026-04-02T08:00:00Z', isCurrentEffective: true },
  { submissionId: 'S-3', stage: 'REREVIEW', reviewerId: 'u-rr1', status: 'SUBMITTED', revisionNo: 1, totalScore: 77.75, comment: COMMENTS[2], submittedAt: '2026-04-03T08:00:00Z', isCurrentEffective: true }
];

const TAB_TEXT: Record<string, string> = { ALL: '全部', INITIAL_ONLY: '僅初審', REREVIEW_ONLY: '僅複審' };

function responseOf(load: string, shape: string | null, caseStatus: string | null, actorRole: string | null): Observable<RevisionHistoryViewModel> {
  const failures: Record<string, number> = { forbidden: 403, not_found: 404, failed: 500, offline: 0 };
  if (load in failures) {
    return throwError(() => ({ status: failures[load] }));
  }
  if (load === 'pending') {
    return NEVER;
  }
  if (load !== 'ok' && load !== 'empty') {
    throw new Error(`規格裡有不認得的 load：${load}`);
  }
  if (shape !== 'FULL' && shape !== 'METADATA') {
    throw new Error(`規格裡有不認得的 shape：${shape}`);
  }
  return of({
    caseId: CASE_ID,
    status: caseStatus ?? '',
    actorRole: actorRole as RevisionHistoryViewModel['actorRole'],
    projectionType: shape === 'METADATA' ? 'METADATA_ONLY' : 'FULL',
    revisions: load === 'ok' ? REVISIONS : []
  });
}

function render(load: string, shape: string | null, caseStatus: string | null, actorRole: string | null, tabParam: string | null): ComponentFixture<RevisionHistoryPageComponent> {
  const casesService = jasmine.createSpyObj<CasesService>('CasesService', ['getRevisionHistory']);
  casesService.getRevisionHistory.and.returnValue(responseOf(load, shape, caseStatus, actorRole));
  const actor = new ActorContextService({ rawState$: of({}), initialize: () => undefined } as never);

  TestBed.configureTestingModule({
    declarations: [
      RevisionHistoryPageComponent, CaseSummaryHeaderComponent, StatusOrBlockedBannerComponent,
      ModeIndicatorStripComponent, ProjectionNoticeBannerComponent, RevisionTimelineComponent, RevisionCompareSummaryComponent
    ],
    providers: [
      {
        provide: ActivatedRoute,
        useValue: { snapshot: { paramMap: convertToParamMap({ caseId: CASE_ID }), queryParamMap: convertToParamMap(tabParam === null ? {} : { stageTab: tabParam }) } }
      },
      { provide: Router, useValue: jasmine.createSpyObj<Router>('Router', ['navigate']) },
      { provide: CasesService, useValue: casesService },
      { provide: ActorContextService, useValue: actor }
    ]
  });
  const fixture = TestBed.createComponent(RevisionHistoryPageComponent);
  fixture.detectChanges();
  return fixture;
}

describe('revision 歷程頁的規則（specs-ui/revision-history-page）', () => {
  const spec = UI_RULES['revision-history-page'];

  it('規格有範例', () => {
    expect(spec.rows.length).toBeGreaterThan(0);
  });

  spec.rows.forEach((row, index) => {
    const label = `第 ${index + 1} 列：${row.load}／${row.shape}／${row.case_status}／${row.actor_role}／stageTab=${row.tab_param}`;

    it(label, () => {
      const fixture = render(row.load, row.shape, row.case_status, row.actor_role, row.tab_param);
      const el: HTMLElement = fixture.nativeElement;
      const text = el.textContent ?? '';

      // UI014-PAGE-02
      expect(el.querySelector('app-status-or-blocked-banner') !== null).withContext('終止狀態的提示').toBe(row.banner);

      // UI014-PAGE-01：頁首的提示與差異摘要區要一致
      const headerNotice = (el.querySelector('app-projection-notice-banner')?.textContent ?? '').trim() !== '';
      expect(headerNotice).withContext('頁首的 metadata 提示').toBe(row.metadata_notice);
      expect(el.querySelector('.compare-summary .metadata-notice') !== null).withContext('差異摘要區的「不適用」').toBe(row.metadata_notice);
      if (el.querySelector('app-revision-compare-summary') !== null) {
        expect(el.querySelector('.compare-summary .diff-skeleton') === null).withContext('差異摘要區不顯示差異').toBe(row.metadata_notice);
      }

      // UI014-PAGE-03
      const active = Array.from(el.querySelectorAll('.tab-btn.active')).map(button => button.textContent?.trim());
      expect(active).withContext('選中的頁籤').toEqual(row.tab === null ? [] : [TAB_TEXT[row.tab]]);

      // UI014-PAGE-04
      const nodes = Array.from(el.querySelectorAll('.revision-node'));
      expect(nodes.length).withContext('時間軸的列數').toBe(row.rows);
      const expectedStage = row.tab === 'INITIAL_ONLY' ? 'INITIAL' : row.tab === 'REREVIEW_ONLY' ? 'REREVIEW' : null;
      if (expectedStage !== null) {
        nodes.forEach(node => expect(node.querySelector('.version-label')?.textContent).withContext('列的階段').toContain(expectedStage));
      }
      [...SCORES, ...COMMENTS].forEach(secret => expect(text).withContext(`分數或評語 ${secret}`).not.toContain(secret));

      // UI014-PAGE-05、07
      const controls = Array.from(el.querySelectorAll<HTMLElement>('button, a, input, select, textarea'));
      const buttons = String((row as { buttons: unknown }).buttons);
      if (buttons !== 'tabs' && buttons !== 'back') {
        throw new Error(`規格裡有不認得的 buttons：${buttons}`);
      }
      expect(controls.map(control => control.textContent?.trim())).withContext('按鈕與連結')
        .toEqual(buttons === 'tabs' ? ['全部', '僅初審', '僅複審'] : ['返回案件詳情']);
      const messages = Array.from(el.querySelectorAll('[data-testid="revision-history-load-error"] .load-error-panel__message')).map(node => node.textContent?.trim());
      expect(messages).withContext('讀取失敗的訊息').toEqual(row.message === null ? [] : [row.message as string]);
      if (buttons === 'back') {
        expect(el.querySelector('app-revision-timeline, app-revision-compare-summary')).withContext('時間軸與差異摘要區').toBeNull();
        controls[0].click();
        const router = TestBed.inject(Router) as jasmine.SpyObj<Router>;
        expect(router.navigate.calls.allArgs()).withContext('「返回案件詳情」前往的路由').toEqual([[['/cases', CASE_ID]]]);
      }

      // UI014-PAGE-06
      expect(el.querySelector('.revision-timeline .empty-hint') !== null).withContext('「沒有 revision 記錄」的提示').toBe(row.empty_hint);
    });
  });
});
