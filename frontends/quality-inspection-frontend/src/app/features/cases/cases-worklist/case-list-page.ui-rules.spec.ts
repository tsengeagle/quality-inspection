import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { NEVER, Observable, of, throwError } from 'rxjs';

import { RawShellContextState } from '@core/actor-context/actor-context.model';
import { ActorContextService } from '@core/actor-context/actor-context.service';
import { ReviewProjectsService } from '@shared/projects/review-projects.service';
import { SharedModule } from '@shared/shared.module';
import { UI_RULES } from '../../../contract/ui-rules.generated';
import { CaseSummaryHeaderComponent } from '../components/case-summary-header/case-summary-header.component';
import { ModeIndicatorStripComponent } from '../components/mode-indicator-strip/mode-indicator-strip.component';
import { ProjectionNoticeBannerComponent } from '../components/projection-notice-banner/projection-notice-banner.component';
import { CaseListResult, CasesQueryCriteria, CasesService, CaseSummaryItem } from '../services/cases.service';
import { CaseListPageComponent } from './case-list-page.component';
import { CaseRowActionSetComponent } from './components/case-row-action-set/case-row-action-set.component';
import { CaseWorkQueueFilterBarComponent } from './components/case-work-queue-filter-bar/case-work-queue-filter-bar.component';
import { CaseWorkQueueTableComponent } from './components/case-work-queue-table/case-work-queue-table.component';

/**
 * 頁面行為的範例（D-171）：specs-ui/case-list-page/rules.yaml 的每一列，畫出整頁後比對。
 * 登入脈絡服務、頁面元件與子元件都是真的；只有 CasesService、ReviewProjectsService、Router 是假的（D-171 第 2 點）。
 * 假的查詢回什麼由範例的 response 欄決定。規則改了就改 specs-ui/ 再執行 node tools/ui-rules/generate.js；這裡不手寫期望值。
 *
 * 送給後端的請求、後端回什麼、專案選單的內容不在這裡。
 */
function rawState(roles: string): RawShellContextState {
  return {
    userInfo: { userId: 'U-1', userName: 'User One', hospitalId: 'H-1' },
    userRoles: roles.split('+'),
    currentRole: null
  };
}

const FULL_ITEM: CaseSummaryItem = {
  caseId: 'C1', status: 'SELECTED_PENDING_ASSIGNMENT', projectionType: 'FULL', batchId: 'B1', hospitalId: 'H-1',
  medicalRecordType: 'OUTPATIENT', sourceCaseKey: 'S1', awaitingMyAction: false
};
/** metadata 形狀沒有來源案件、病歷類型、awaitingMyAction（RC-LST-03）。 */
const METADATA_ITEM: CaseSummaryItem = {
  caseId: 'C1', status: 'SELECTED_PENDING_ASSIGNMENT', projectionType: 'METADATA_ONLY', batchId: 'B1', hospitalId: 'H-1'
};

function listResult(response: string): CaseListResult {
  if (response === 'EMPTY') {
    return { items: [], page: 0, size: 20, totalElements: 0, totalPages: 0, projectionType: undefined };
  }
  const item = response === 'METADATA_ONLY' ? METADATA_ITEM : FULL_ITEM;
  return { items: [item], page: 0, size: 20, totalElements: 1, totalPages: 1, projectionType: item.projectionType };
}

/** ERR_400 時後端回的訊息；範例的 message 欄要和它一樣（UI009-PAGE-10）。 */
const BACKEND_400_MESSAGE = 'status 不是合法的值';

function responseOf(response: string): Observable<CaseListResult> {
  switch (response) {
    case 'ERR_403': return throwError(() => new HttpErrorResponse({ status: 403, error: { error: { code: 'ACCESS_DENIED', message: '後端的 403 訊息' } } }));
    case 'ERR_400': return throwError(() => new HttpErrorResponse({ status: 400, error: { error: { code: 'VALIDATION_ERROR', message: BACKEND_400_MESSAGE } } }));
    case 'ERR_500': return throwError(() => new HttpErrorResponse({ status: 500, error: { error: { code: 'INTERNAL_ERROR', message: '後端的 500 訊息' } } }));
    case 'ERR_OFFLINE': return throwError(() => new HttpErrorResponse({ status: 0 }));
    case 'PENDING': return NEVER;
    case 'FULL':
    case 'METADATA_ONLY':
    case 'EMPTY': return of(listResult(response));
    default: throw new Error(`規格裡有不認得的 response：${response}`);
  }
}

/** 把頁面交給查詢的條件寫成範例的說法：awaiting、status:<狀態>、all。 */
function describeQuery(criteria: CasesQueryCriteria): string {
  const parts: string[] = [];
  if (criteria.awaitingMyAction) {
    parts.push('awaiting');
  }
  if (criteria.assignedToMe) {
    parts.push('mine');
  }
  if (criteria.status) {
    parts.push(`status:${criteria.status}`);
  }
  return parts.join('+') || 'all';
}

async function open(roles: string, response: string, queryParams: Params) {
  const actor = new ActorContextService({ rawState$: of(rawState(roles)), initialize: () => undefined });
  actor.initialize();
  const router = jasmine.createSpyObj<Router>('Router', ['navigate']);
  const cases = jasmine.createSpyObj<CasesService>('CasesService', ['getCases']);
  cases.getCases.and.callFake(() => responseOf(response));
  const projects = jasmine.createSpyObj<ReviewProjectsService>('ReviewProjectsService', ['listOptions']);
  projects.listOptions.and.returnValue(of([]));

  await TestBed.configureTestingModule({
    declarations: [
      CaseListPageComponent,
      CaseSummaryHeaderComponent,
      ModeIndicatorStripComponent,
      ProjectionNoticeBannerComponent,
      CaseWorkQueueFilterBarComponent,
      CaseWorkQueueTableComponent,
      CaseRowActionSetComponent
    ],
    imports: [SharedModule],
    providers: [
      { provide: ActivatedRoute, useValue: { queryParams: of(queryParams) } },
      { provide: Router, useValue: router },
      { provide: CasesService, useValue: cases },
      { provide: ReviewProjectsService, useValue: projects },
      { provide: ActorContextService, useValue: actor }
    ]
  }).compileComponents();

  const fixture = TestBed.createComponent(CaseListPageComponent);
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  return {
    cases,
    has: (selector: string): boolean => root.querySelector(selector) !== null,
    texts: (selector: string): string[] => Array.from(root.querySelectorAll(selector)).map(e => (e.textContent ?? '').trim())
  };
}

describe('UI-009 整頁（specs-ui/case-list-page）', () => {
  const spec = UI_RULES['case-list-page'];

  it('has examples to run', () => {
    expect(spec.rows.length).toBeGreaterThan(0);
  });

  spec.rows.forEach((row, index) => {
    it(`第 ${index + 1} 列：${row.roles}、回應 ${row.response}、tab=${row.url_tab} → ${row.tabs}、選中 ${row.active_tab}`, async () => {
      const page = await open(row.roles, row.response, row.url_tab === null ? {} : { tab: row.url_tab });

      expect(page.texts('[data-testid^="case-list-tab-"]').join('/')).withContext('頁籤').toBe(row.tabs);
      expect(page.texts('[data-testid^="case-list-tab-"].active').join('/')).withContext('選中的頁籤').toBe(row.active_tab);
      expect(describeQuery(page.cases.getCases.calls.mostRecent().args[0])).withContext('交給查詢的條件').toBe(row.query);
      expect(page.has('[data-testid="case-list-project-filter"]')).withContext('專案的篩選').toBe(row.project_filter);
      expect(page.has('[data-testid="case-list-created-filter"]')).withContext('建立日期的篩選').toBe(row.created_filter);
      expect(page.has('.projection-notice-banner')).withContext('metadata 的提示').toBe(row.notice);
      expect(page.texts('.mode-indicator-strip__label').join('')).withContext('視角的標示').toBe(row.mode);

      const headers = page.texts('th');
      if (row.content_columns === null) {
        expect(headers).withContext('沒有表格').toEqual([]);
      } else {
        expect(headers.includes('來源案件') && headers.includes('病歷類型')).withContext('來源案件、病歷類型兩欄').toBe(row.content_columns);
        expect(headers.includes('來源案件') || headers.includes('病歷類型')).withContext('兩欄要一起有或一起沒有').toBe(row.content_columns);
      }

      // UI009-PAGE-10、11
      expect(page.has('.empty-state')).withContext('「目前沒有案件」').toBe(row.empty_hint);
      expect(page.texts('[data-testid="case-list-message"]')).withContext('清單位置的訊息').toEqual(row.message === null ? [] : [row.message as string]);
    });
  });
});
