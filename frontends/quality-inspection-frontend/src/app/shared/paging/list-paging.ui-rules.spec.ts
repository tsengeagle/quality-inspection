import { TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { BehaviorSubject, NEVER, Observable, of, Subject, throwError } from 'rxjs';

import { RawShellContextState } from '@core/actor-context/actor-context.model';
import { ActorContextService } from '@core/actor-context/actor-context.service';
import { IdentityScopeComponent } from '@shared/identity/identity-scope.component';
import { ReviewProjectsService } from '@shared/projects/review-projects.service';
import { SharedModule } from '@shared/shared.module';
import { UI_RULES } from '../../contract/ui-rules.generated';
import { CaseListPageComponent } from '../../features/cases/cases-worklist/case-list-page.component';
import { CaseRowActionSetComponent } from '../../features/cases/cases-worklist/components/case-row-action-set/case-row-action-set.component';
import { CaseWorkQueueFilterBarComponent } from '../../features/cases/cases-worklist/components/case-work-queue-filter-bar/case-work-queue-filter-bar.component';
import { CaseWorkQueueTableComponent } from '../../features/cases/cases-worklist/components/case-work-queue-table/case-work-queue-table.component';
import { CaseSummaryHeaderComponent } from '../../features/cases/components/case-summary-header/case-summary-header.component';
import { ModeIndicatorStripComponent } from '../../features/cases/components/mode-indicator-strip/mode-indicator-strip.component';
import { ProjectionNoticeBannerComponent } from '../../features/cases/components/projection-notice-banner/projection-notice-banner.component';
import { CasesService } from '../../features/cases/services/cases.service';
import { BatchFilterBarComponent } from '../../features/sampling/batch-list/components/batch-filter-bar/batch-filter-bar.component';
import { BatchRowActionsComponent } from '../../features/sampling/batch-list/components/batch-row-actions/batch-row-actions.component';
import { BatchStatusTabComponent } from '../../features/sampling/batch-list/components/batch-status-tab/batch-status-tab.component';
import { BatchTableComponent } from '../../features/sampling/batch-list/components/batch-table/batch-table.component';
import { RetryConfirmModalComponent } from '../../features/sampling/batch-list/components/retry-confirm-modal/retry-confirm-modal.component';
import { SamplingBatchListPageComponent } from '../../features/sampling/batch-list/sampling-batch-list-page.component';
import { SamplingService } from '../../features/sampling/services/sampling.service';

/**
 * 兩個清單頁換頁的範例（D-183）：specs-ui/list-paging/rules.yaml 的每一列，在真的頁面上執行。
 * 頁面元件、子元件、換頁列、登入脈絡服務都是真的；UI-007 照路由的寫法包在 IdentityScopeComponent 裡。
 * 假的只有 shell 的來源、兩支讀清單的服務與 Router。假的 Router 會把頁面要改的查詢參數併回網址並通知頁面，
 * 所以「改網址 → 頁面照網址重查」這一段走的是頁面真的程式。
 * 規則改了就改 specs-ui/ 再執行 node tools/ui-rules/generate.js；這裡不手寫期望值。
 */
const PAGE_SIZE = 20;

interface ListQuery { page?: number; size?: number; }
interface ListResult { items: unknown[]; page: number; size: number; totalElements: number; totalPages: number; projectionType?: string; }

function rawState(currentRole: string): RawShellContextState {
  return {
    userInfo: { userId: 'U-1', userName: 'User One', hospitalId: 'H-1' },
    userRoles: ['HOSPITAL_MANAGER', 'REVIEWER'],
    currentRole
  };
}

function caseItem(index: number): unknown {
  return {
    caseId: `C${index}`, status: 'SELECTED_PENDING_ASSIGNMENT', projectionType: 'FULL', batchId: 'B1', hospitalId: 'H-1',
    medicalRecordType: 'OUTPATIENT', sourceCaseKey: `S${index}`, awaitingMyAction: false
  };
}

function batchItem(index: number): unknown {
  return {
    batchId: `B${index}`, batchName: `B${index}`, status: 'COMPLETED', createdAt: '2026-12-14T10:00:00+08:00',
    projectId: 'P1', projectName: 'P1', populationCount: 9, eligibleCount: 8, excludedCount: 1, selectedCount: 5, canRetry: false
  };
}

/** 假的後端：回被要求的那一頁。超過最後一頁時這一頁 0 筆，總筆數照舊（RC-LST-09、SB-LST-04 的算法）。 */
function pageOf(total: number, query: ListQuery, item: (index: number) => unknown): ListResult {
  const page = query.page ?? 0;
  const count = Math.max(0, Math.min(PAGE_SIZE, total - page * PAGE_SIZE));
  return {
    items: Array.from({ length: count }, (_, i) => item(page * PAGE_SIZE + i)),
    page, size: PAGE_SIZE, totalElements: total, totalPages: Math.ceil(total / PAGE_SIZE),
    projectionType: count > 0 ? 'FULL' : undefined
  };
}

const SELECTORS: Record<string, { row: string; empty: string; loading: string | null; error: string; tab: string }> = {
  'UI-009': { row: '[data-testid="case-row-status"]', empty: '.empty-state', loading: '查詢中', error: '查詢失敗，請稍後再試', tab: '[data-testid="case-list-tab-all-cases"]' },
  'UI-007': { row: '[data-testid^="batch-row-summary-"]', empty: '.empty-hint', loading: null, error: '抽選批次載入失敗', tab: '[data-testid="batch-tab-FAILED"]' }
};

async function run(pageId: string, urlPage: string | null, total: number, action: string, extraParams: Params = {}) {
  const shell$ = new BehaviorSubject<RawShellContextState>(rawState('HOSPITAL_MANAGER'));
  const actor = new ActorContextService({ rawState$: shell$, initialize: () => undefined });
  actor.initialize();

  // 網址：假的 Router 把查詢參數併回來（null、undefined 是拿掉），頁面訂閱的 queryParams 收得到
  const initial: Params = { ...extraParams, ...(urlPage === null ? {} : { page: urlPage }), ...(action === 'clear_batch' ? { batchId: 'B1' } : {}) };
  const params$ = new BehaviorSubject<Params>(initial);
  const route = {
    queryParams: params$.asObservable(),
    snapshot: { data: { page: SamplingBatchListPageComponent }, get queryParams(): Params { return params$.value; } }
  };
  const router = {
    navigate: (commands: unknown[], extras?: { queryParams?: Params }): Promise<boolean> => {
      if (commands.length !== 0) {
        throw new Error(`這裡不該導到別的頁面：${JSON.stringify(commands)}`);
      }
      const next: Params = { ...params$.value };
      Object.entries(extras?.queryParams ?? {}).forEach(([key, value]) => {
        if (value === null || value === undefined) {
          delete next[key];
        } else {
          next[key] = String(value);
        }
      });
      params$.next(next);
      return Promise.resolve(true);
    }
  };

  // 假的後端
  const queries: ListQuery[] = [];
  const first = new Subject<ListResult>();
  const item = pageId === 'UI-009' ? caseItem : batchItem;
  const respond = (query: ListQuery): Observable<ListResult> => {
    queries.push(query);
    if (action === 'pending') {
      return NEVER;
    }
    if (action === 'fail') {
      return throwError(() => new HttpErrorResponse({ status: 500 }));
    }
    if ((action === 'stale_ok' || action === 'stale_fail') && queries.length === 1) {
      return first;
    }
    if (action === 'next_pending' && queries.length === 2) {
      return NEVER;
    }
    if (action === 'next_fail' && queries.length === 2) {
      return throwError(() => new HttpErrorResponse({ status: 500 }));
    }
    return of(pageOf(total, query, item));
  };
  const cases = { getCases: respond };
  const sampling = { getBatches: respond, retrySamplingBatch: () => NEVER };
  const projects = jasmine.createSpyObj<ReviewProjectsService>('ReviewProjectsService', ['listOptions']);
  projects.listOptions.and.returnValue(of([]));

  await TestBed.configureTestingModule({
    declarations: [
      CaseListPageComponent, CaseSummaryHeaderComponent, ModeIndicatorStripComponent, ProjectionNoticeBannerComponent,
      CaseWorkQueueFilterBarComponent, CaseWorkQueueTableComponent, CaseRowActionSetComponent,
      SamplingBatchListPageComponent, BatchStatusTabComponent, BatchFilterBarComponent, BatchTableComponent,
      BatchRowActionsComponent, RetryConfirmModalComponent
    ],
    imports: [SharedModule, FormsModule],
    providers: [
      { provide: ActivatedRoute, useValue: route },
      { provide: Router, useValue: router },
      { provide: CasesService, useValue: cases },
      { provide: SamplingService, useValue: sampling },
      { provide: ReviewProjectsService, useValue: projects },
      { provide: ActorContextService, useValue: actor }
    ]
  }).compileComponents();

  // UI-007 的路由是 IdentityScopeComponent 加 data.page（sampling-routing.module.ts）；UI-009 的路由直接是頁面
  const fixture = pageId === 'UI-009' ? TestBed.createComponent(CaseListPageComponent) : TestBed.createComponent(IdentityScopeComponent);
  const root = fixture.nativeElement as HTMLElement;
  const settle = async (): Promise<void> => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  await settle();

  const selectors = SELECTORS[pageId];
  const click = async (selector: string, what: string): Promise<void> => {
    const element = root.querySelector<HTMLElement>(selector);
    if (!element) {
      throw new Error(`步驟走不下去：畫面上沒有${what}`);
    }
    element.click();
    await settle();
  };
  const clickText = async (text: string): Promise<void> => {
    const element = Array.from(root.querySelectorAll<HTMLElement>('button')).find(button => (button.textContent ?? '').trim() === text);
    if (!element) {
      throw new Error(`步驟走不下去：畫面上沒有「${text}」`);
    }
    element.click();
    await settle();
  };
  const changeIdentity = async (): Promise<void> => {
    shell$.next(rawState('REVIEWER'));
    await settle();
  };

  switch (action) {
    case 'none': case 'pending': case 'fail': break;
    case 'next': case 'next_pending': case 'next_fail': await click('[data-testid="list-pager-next"]', '「下一頁」'); break;
    case 'prev': await click('[data-testid="list-pager-prev"]', '「上一頁」'); break;
    case 'tab': await click(selectors.tab, '頁籤'); break;
    case 'status': await clickText('已結案'); break;
    case 'clear_batch': await click('[data-testid="case-list-batch-filter-clear"]', '批次篩選的「清除」'); break;
    case 'search': await clickText('查詢'); break;
    case 'reset': await clickText('重置'); break;
    case 'identity': await changeIdentity(); break;
    case 'identity_then_tab': await changeIdentity(); await click(selectors.tab, '頁籤'); break;
    case 'stale_ok':
    case 'stale_fail':
      await click(selectors.tab, '頁籤');
      if (first.observed) {
        // 頁面沒有取消第一次查詢時，晚到的回應才送得進去
        if (action === 'stale_ok') {
          first.next(pageOf(45, { page: 0 }, item));
        } else {
          first.error(new HttpErrorResponse({ status: 500 }));
        }
      }
      await settle();
      break;
    default: throw new Error(`規格裡有不認得的 action：${action}`);
  }

  const text = (selector: string): string | null => root.querySelector(selector)?.textContent?.trim() ?? null;
  const enabled = (selector: string): boolean | null => {
    const button = root.querySelector<HTMLButtonElement>(selector);
    return button ? !button.disabled : null;
  };
  const whole = root.textContent ?? '';
  const hasRows = root.querySelectorAll(selectors.row).length > 0;
  const hasEmpty = root.querySelector(selectors.empty) !== null;
  const shows = hasRows ? 'rows'
    : hasEmpty ? 'empty'
    : whole.includes(selectors.error) ? 'error'
    : 'loading';
  if (shows === 'loading' && selectors.loading !== null) {
    expect(whole).withContext('查詢中的字').toContain(selectors.loading);
  }
  expect(hasRows && hasEmpty).withContext('資料列與「沒有資料」同時出現').toBeFalse();

  return {
    queryPages: queries.map(query => String(query.page ?? 0)).join('/'),
    querySizes: queries.map(query => query.size),
    shows,
    pager: root.querySelector('[data-testid="list-pager"]') === null ? null
      : [text('[data-testid="list-pager-total"]'), text('[data-testid="list-pager-position"]')].filter(part => part !== null).join('｜'),
    prev: enabled('[data-testid="list-pager-prev"]'),
    next: enabled('[data-testid="list-pager-next"]'),
    urlPageAfter: (params$.value['page'] as string | undefined) ?? null
  };
}

describe('清單的換頁（specs-ui/list-paging）', () => {
  const spec = UI_RULES['list-paging'];

  it('has examples to run', () => {
    expect(spec.rows.length).toBeGreaterThan(0);
  });

  spec.rows.forEach((row, index) => {
    it(`第 ${index + 1} 列：${row.page}、page=${row.url_page}、共 ${row.total} 筆、${row.action} → 查 ${row.query_pages}、${row.shows}`, async () => {
      const result = await run(String(row.page), row.url_page === null ? null : String(row.url_page), Number(row.total), String(row.action));

      expect(result.queryPages).withContext('依序送給後端的 page').toBe(String(row.query_pages));
      expect(result.shows).withContext('清單的位置').toBe(String(row.shows));
      expect(result.pager).withContext('換頁列').toBe(row.pager as string | null);
      expect(result.prev).withContext('「上一頁」能不能按').toBe(row.prev as boolean | null);
      expect(result.next).withContext('「下一頁」能不能按').toBe(row.next as boolean | null);
      expect(result.urlPageAfter).withContext('做完之後網址的 page').toBe(row.url_page_after === null ? null : String(row.url_page_after));
      // LISTPAGE-08
      expect(result.querySizes.every(size => size === PAGE_SIZE)).withContext(`每一次查詢的 size：${result.querySizes.join('/')}`).toBeTrue();
    });
  });

  ['UI-009', 'UI-007'].forEach(pageId => {
    it(`LISTPAGE-08：${pageId} 網址帶 size=500，送給後端的還是 20`, async () => {
      const result = await run(pageId, null, 45, 'none', { size: '500' });

      expect(result.querySizes).toEqual([PAGE_SIZE]);
    });
  });
});
