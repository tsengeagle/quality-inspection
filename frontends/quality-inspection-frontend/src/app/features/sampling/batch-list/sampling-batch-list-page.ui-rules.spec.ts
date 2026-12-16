import { TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { NEVER, Observable, of, throwError } from 'rxjs';

import { RawShellContextState } from '@core/actor-context/actor-context.model';
import { ActorContextService } from '@core/actor-context/actor-context.service';
import { SharedModule } from '@shared/shared.module';
import { UI_RULES } from '../../../contract/ui-rules.generated';
import { SamplingBatchSummaryItem, SamplingService } from '../services/sampling.service';
import { BatchFilterBarComponent } from './components/batch-filter-bar/batch-filter-bar.component';
import { BatchRowActionsComponent } from './components/batch-row-actions/batch-row-actions.component';
import { BatchStatusTabComponent } from './components/batch-status-tab/batch-status-tab.component';
import { BatchTableComponent } from './components/batch-table/batch-table.component';
import { RetryConfirmModalComponent } from './components/retry-confirm-modal/retry-confirm-modal.component';
import { SamplingBatchListPageComponent } from './sampling-batch-list-page.component';

/**
 * 頁面行為的範例（D-170）：specs-ui/batch-list-page/rules.yaml 的每一列，畫出整頁後比對。
 * 登入脈絡服務、權限服務、頁面元件與子元件都是真的；只有 SamplingService 與 Router 是假的（D-170 第 2 點）。
 * 規則改了就改 specs-ui/ 再執行 node tools/ui-rules/generate.js；這裡不手寫期望值。
 *
 * 送給後端的請求、後端回什麼、重跑的確認視窗不在這裡。讀取中、讀清單失敗、重跑失敗是 UI007-PAGE-09、10（D-181）。
 * 網址的篩選參數與篩選列是 UI007-PAGE-11（D-185）、UI007-PAGE-12（D-186）。
 */

/** 「a=1&b=2」寫法的篩選參數；null 是沒有。 */
function filterParams(text: unknown): Params {
  return text === null ? {} : Object.fromEntries(String(text).split('&').map(pair => pair.split('=')));
}

/** 頁面交給查詢的 projectId、batchId，寫成與 sent_filter 相同的樣子；兩個都沒有時是 null。 */
function sentFilter(criteria: Record<string, unknown>): string | null {
  const parts = ['projectId', 'batchId']
    .filter(key => criteria[key] !== undefined && criteria[key] !== null && criteria[key] !== '')
    .map(key => `${key}=${criteria[key]}`);
  return parts.length === 0 ? null : parts.join('&');
}
function rawState(roles: string): RawShellContextState {
  return {
    userInfo: { userId: 'U-1', userName: 'User One', hospitalId: 'H-1' },
    userRoles: roles.split('+'),
    currentRole: null
  };
}

const BATCH = {
  batchId: 'B1',
  batchName: 'B1',
  status: 'COMPLETED',
  createdAt: '2026-12-14T10:00:00+08:00',
  populationCount: 9,
  eligibleCount: 8,
  excludedCount: 1,
  selectedCount: 5,
  canRetry: false
} as SamplingBatchSummaryItem;

/** 一筆可以重跑的失敗批次；只有 load 是 retry_fail 的列用到。 */
const FAILED_BATCH = { ...BATCH, batchId: 'B2', batchName: 'B2', status: 'FAILED', canRetry: true } as SamplingBatchSummaryItem;

type BatchPage = ReturnType<SamplingService['getBatches']> extends Observable<infer T> ? T : never;

function listOf(load: string): Observable<BatchPage> {
  const page = (items: SamplingBatchSummaryItem[]): BatchPage =>
    ({ items, page: 0, size: 20, totalElements: items.length, totalPages: 1 }) as BatchPage;
  switch (load) {
    case 'ok': return of(page([BATCH]));
    case 'retry_fail': return of(page([BATCH, FAILED_BATCH]));
    case '403': return throwError(() => new HttpErrorResponse({ status: 403 }));
    case '500': return throwError(() => new HttpErrorResponse({ status: 500 }));
    case 'offline': return throwError(() => new HttpErrorResponse({ status: 0 }));
    case 'pending': return NEVER;
    default: throw new Error(`規格裡有不認得的 load：${load}`);
  }
}

async function open(roles: string, queryParams: Params, load = 'ok') {
  const actor = new ActorContextService({ rawState$: of(rawState(roles)), initialize: () => undefined });
  actor.initialize();
  const router = jasmine.createSpyObj<Router>('Router', ['navigate']);
  const sampling = jasmine.createSpyObj<SamplingService>('SamplingService', ['getBatches', 'retrySamplingBatch']);
  sampling.getBatches.and.callFake(() => listOf(load));
  sampling.retrySamplingBatch.and.returnValue(throwError(() => new HttpErrorResponse({ status: 422, error: { error: { code: 'BATCH_NOT_RETRYABLE' } } })));

  await TestBed.configureTestingModule({
    declarations: [
      SamplingBatchListPageComponent,
      BatchStatusTabComponent,
      BatchFilterBarComponent,
      BatchTableComponent,
      BatchRowActionsComponent,
      RetryConfirmModalComponent
    ],
    imports: [SharedModule, FormsModule],
    providers: [
      { provide: ActivatedRoute, useValue: { queryParams: of(queryParams) } },
      { provide: Router, useValue: router },
      { provide: SamplingService, useValue: sampling },
      { provide: ActorContextService, useValue: actor }
    ]
  }).compileComponents();

  const fixture = TestBed.createComponent(SamplingBatchListPageComponent);
  fixture.detectChanges();
  // ngModel 把值寫進輸入框是非同步的（UI007-PAGE-12 要看輸入框）
  await fixture.whenStable();
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  if (load === 'retry_fail') {
    const click = (selector: string, what: string): void => {
      const element = root.querySelector<HTMLElement>(selector);
      if (!element) {
        throw new Error(`步驟走不下去：畫面上沒有${what}`);
      }
      element.click();
      fixture.detectChanges();
    };
    click('[data-testid="batch-row-retry"]', '「重跑」');
    click('.confirm-btn', '確認視窗的確認按鈕');
  }
  return {
    router,
    sampling,
    root,
    one: (id: string): HTMLElement | null => root.querySelector(`[data-testid="${id}"]`),
    texts: (selector: string): string[] => Array.from(root.querySelectorAll(selector)).map(e => (e.textContent ?? '').trim())
  };
}

describe('UI-007 整頁（specs-ui/batch-list-page）', () => {
  const spec = UI_RULES['batch-list-page'];

  it('has examples to run', () => {
    expect(spec.rows.length).toBeGreaterThan(0);
  });

  spec.rows.forEach((row, index) => {
    it(`第 ${index + 1} 列：${row.roles}、tab=${row.url_tab} → ${row.tabs}、選中 ${row.active_tab}`, async () => {
      const query = { ...filterParams(row.url_filter), ...(row.url_tab === null ? {} : { tab: row.url_tab }) };
      const page = await open(row.roles, query, String((row as { load: unknown }).load));

      expect(page.one('batch-list-summary')?.textContent?.trim()).withContext('次標題').toBe(row.summary);
      expect(page.one('batch-list-metadata-notice') !== null).withContext('metadata 的提示').toBe(row.notice);
      expect(page.texts('[data-testid^="batch-tab-"]').join('/')).withContext('頁籤').toBe(row.tabs);
      expect(page.texts('[data-testid^="batch-tab-"].active').join('/')).withContext('選中的頁籤').toBe(row.active_tab);
      expect(page.sampling.getBatches.calls.mostRecent().args[0].status).withContext('交給查詢的狀態').toBe(row.query_status ?? '');
      expect(page.one('batch-filter-scope-hint') !== null).withContext('資料範圍的說明').toBe(row.scope_hint);
      expect(page.one('batch-row-counts-B1') !== null).withContext('四個件數').toBe(row.counts === true);
      if (row.counts === null) {
        // UI007-PAGE-09：沒有表格，也不可以顯示成「沒有批次」
        expect(page.texts('table, .empty-hint')).withContext('表格與「沒有批次」的提示').toEqual([]);
      }

      // UI007-PAGE-09、10
      // D-183 第 7 點：摘要卡只有「本次查詢筆數」
      expect(page.texts('.batch-metric-card__label')).withContext('上方的摘要卡').toEqual(row.metrics === null ? [] : String(row.metrics).split('/'));
      expect(page.one('batch-metric-grid') !== null).withContext('上方的數字').toBe(row.metrics !== null);
      expect(page.texts('[data-testid="batch-list-load-error"], [data-testid="batch-retry-error"]')).withContext('讀清單失敗或重跑失敗的訊息')
        .toEqual(row.message === null ? [] : [row.message as string]);
      expect(page.sampling.getBatches.calls.count()).withContext('讀清單的次數').toBe(row.reads);

      // UI007-PAGE-05：狀態的篩選標籤跟著選中的頁籤；選中全部批次時沒有
      const statusChips = page.texts('[data-testid="batch-active-filter-chip"]').filter(text => text.startsWith('狀態：'));
      expect(statusChips).withContext('狀態的篩選標籤').toEqual(row.active_tab === '全部批次' ? [] : [`狀態：${row.active_tab}`]);

      // UI007-PAGE-11：網址的 batchId 不採用
      const criteria = page.sampling.getBatches.calls.mostRecent().args[0] as unknown as Record<string, unknown>;
      expect(sentFilter(criteria)).withContext('交給查詢的 projectId、batchId').toBe(row.sent_filter);
      const otherChips = page.texts('[data-testid="batch-active-filter-chip"]').filter(text => !text.startsWith('狀態：'));
      expect(otherChips).withContext('狀態以外的篩選標籤').toEqual(row.filter_chips === null ? [] : String(row.filter_chips).split('/'));

      // UI007-PAGE-12：輸入框顯示網址的 projectId
      expect((page.one('batch-filter-project-id') as HTMLInputElement | null)?.value).withContext('專案輸入框').toBe(row.project_input === null ? '' : String(row.project_input));
    });
  });

  it('UI007-PAGE-08：按「查看案件」導到 /cases，帶那一列的 batchId', async () => {
    const page = await open('HOSPITAL_MANAGER', {});

    page.one('batch-row-view-cases')?.click();

    expect(page.router.navigate).toHaveBeenCalledOnceWith(['/cases'], { queryParams: { batchId: 'B1' } });
  });

  it('UI007-PAGE-11：篩選列只有「專案代碼」，沒有「批次代碼」', async () => {
    const page = await open('HOSPITAL_MANAGER', {});

    expect(page.one('batch-filter-project-id')).withContext('專案代碼').not.toBeNull();
    expect(page.one('batch-filter-batch-id')).withContext('批次代碼').toBeNull();
    expect(page.texts('.batch-filter-bar label')).withContext('篩選列的欄位').toEqual(['專案代碼']);
  });

  it('UI007-PAGE-11：按「查詢」「重置」寫進網址的篩選參數只有 projectId', async () => {
    const page = await open('HOSPITAL_MANAGER', { batchId: 'B9' });
    const input = page.one('batch-filter-project-id') as HTMLInputElement;
    input.value = ' P1 ';
    input.dispatchEvent(new Event('input'));

    (page.root.querySelector('.batch-filter-bar .filter-action.primary') as HTMLElement | null)?.click();
    (page.root.querySelector('.batch-filter-bar .filter-action.secondary') as HTMLElement | null)?.click();

    const written = page.router.navigate.calls.allArgs().map(args => (args[1] as { queryParams: Params }).queryParams);
    // UI007-PAGE-12：專案是空的時把 projectId 從網址拿掉
    expect(written).toEqual([{ projectId: 'P1', page: null }, { projectId: null, page: null }]);
  });

  it('UI007-PAGE-12：輸入框空著按「查詢」，把 projectId 從網址拿掉', async () => {
    const page = await open('HOSPITAL_MANAGER', {});

    page.root.querySelector<HTMLElement>('.batch-filter-bar .filter-action.primary')?.click();

    expect(page.router.navigate).toHaveBeenCalledOnceWith([], jasmine.objectContaining({ queryParams: { projectId: null, page: null } }));
  });

  it('UI007-PAGE-12：網址帶著專案進來，不輸入直接按「查詢」，專案的篩選留著', async () => {
    const page = await open('HOSPITAL_MANAGER', { projectId: 'P1', tab: 'FAILED' });

    page.root.querySelector<HTMLElement>('.batch-filter-bar .filter-action.primary')?.click();

    expect(page.router.navigate).toHaveBeenCalledOnceWith([], jasmine.objectContaining({ queryParams: { projectId: 'P1', page: null } }));
  });

  ['HOSPITAL_MANAGER', 'AUDITOR', 'SYSTEM_ADMIN'].forEach(roles => {
    it(`UI007-PAGE-02：標題是「抽選批次列表」（${roles}）`, async () => {
      const page = await open(roles, {});

      expect(page.texts('h1')).toEqual(['抽選批次列表']);
    });
  });
});
