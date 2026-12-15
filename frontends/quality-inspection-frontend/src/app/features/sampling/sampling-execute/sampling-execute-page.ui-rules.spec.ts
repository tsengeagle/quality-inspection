import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { NEVER, Observable, of, throwError } from 'rxjs';

import { UI_RULES } from '../../../contract/ui-rules.generated';
import { SamplingExecuteContext, SamplingService } from '../services/sampling.service';
import { SamplingBlockedBannerComponent } from './components/sampling-blocked-banner/sampling-blocked-banner.component';
import { SamplingExecuteConfirmModalComponent } from './components/sampling-execute-confirm-modal/sampling-execute-confirm-modal.component';
import { SamplingPostExecuteRegionComponent } from './components/sampling-post-execute-region/sampling-post-execute-region.component';
import { SamplingPreviewStatsComponent } from './components/sampling-preview-stats/sampling-preview-stats.component';
import { SamplingRuleSummaryComponent } from './components/sampling-rule-summary/sampling-rule-summary.component';
import { SamplingExecutePageComponent } from './sampling-execute-page.component';

/**
 * 頁面行為的範例（D-175）：specs-ui/sampling-execute-page/rules.yaml 的每一列，畫出整頁、照 steps 按按鈕後比對。
 * 頁面元件與五個子元件都是真的；只有 SamplingService、Router 是假的（D-175 第 2 點）。
 * 規則改了就改 specs-ui/ 再執行 node tools/ui-rules/generate.js；這裡不手寫期望值。
 *
 * 後端在什麼情況回哪一種 execute-context、摘要卡的文字不在這裡。讀取中、讀不到、預估失敗是 UI006-PAGE-07～09（D-181）。
 */
const PROJECT_ID = 'P-1';
const OLD_BATCH = 'B-OLD';

const ACTIVE: SamplingExecuteContext = {
  projectId: PROJECT_ID, projectName: '專案一', hospitalId: 'H-1', projectStatus: 'ACTIVE', versionNo: 1,
  scoreSheetId: 'S-1', qualityThreshold: 80, ruleSummary: '規則摘要',
  previewReady: false, executing: false, executeFailed: false, executedBatchId: null,
  blockedReason: null, previewStats: null, postExecuteSummary: null
};

/** 後端對「最新的批次是完成的」回的樣子（GetSamplingExecuteContextUseCase）。 */
function completed(batchId: string): SamplingExecuteContext {
  return {
    ...ACTIVE, executedBatchId: batchId,
    postExecuteSummary: { tone: 'success', title: '抽選完成', description: '已建立正式抽選批次', batchId }
  };
}

function contextOf(name: string): SamplingExecuteContext {
  switch (name) {
    case 'READY': return ACTIVE;
    case 'NOT_PUBLISHED': return { ...ACTIVE, projectStatus: 'DRAFT', blockedReason: 'PROJECT_VERSION_NOT_PUBLISHED' };
    case 'NOT_ACTIVE': return { ...ACTIVE, projectStatus: 'DEACTIVATED', blockedReason: 'PROJECT_NOT_ACTIVE' };
    case 'NOT_ACTIVE_WITH_BATCH': return { ...completed(OLD_BATCH), projectStatus: 'DEACTIVATED', blockedReason: 'PROJECT_NOT_ACTIVE' };
    case 'COMPLETED': return completed(OLD_BATCH);
    case 'FAILED': return {
      ...ACTIVE, executeFailed: true,
      postExecuteSummary: { tone: 'failed', title: '抽選失敗', description: '抽選執行失敗', batchId: OLD_BATCH }
    };
    case 'RUNNING': return { ...ACTIVE, executing: true };
    default: throw new Error(`規格裡有不認得的 context：${name}`);
  }
}

// 擋下的原因 → 契約的 blockedReason；畫面上要有對應的訊息（文字由元件的單元測試守）
const BLOCKED_REASON: Record<string, string> = {
  NOT_PUBLISHED: 'PROJECT_VERSION_NOT_PUBLISHED',
  NOT_ACTIVE: 'PROJECT_NOT_ACTIVE'
};

/** 讀不到 execute-context 的幾種情況（UI006-PAGE-07、08）；null 是讀得到。 */
function loadFailureOf(name: string): Observable<SamplingExecuteContext> | null {
  switch (name) {
    case 'PENDING': return NEVER;
    case 'LOAD_403': return throwError(() => new HttpErrorResponse({ status: 403 }));
    case 'LOAD_404': return throwError(() => new HttpErrorResponse({ status: 404 }));
    case 'LOAD_500': return throwError(() => new HttpErrorResponse({ status: 500 }));
    case 'LOAD_OFFLINE': return throwError(() => new HttpErrorResponse({ status: 0 }));
    default: return null;
  }
}

async function run(contextName: string, steps: string | null) {
  const loadFailure = loadFailureOf(contextName);
  // execute-context 目前回的內容；execute 成功之後換成「最新的批次是完成的新批次」
  let current = loadFailure ? ACTIVE : contextOf(contextName);
  let latestBatch: string | null = current.executedBatchId;
  let previewFails = false;
  let executed = 0;
  let eligible = 5;
  let executeFails = false;

  const sampling = jasmine.createSpyObj<SamplingService>('SamplingService', ['getExecuteContext', 'previewSampling', 'executeSampling']);
  sampling.getExecuteContext.and.callFake(() => loadFailure ?? of(current));
  sampling.previewSampling.and.callFake(() => previewFails
    ? throwError(() => new HttpErrorResponse({ status: 422, error: { error: { code: 'PROJECT_NOT_ACTIVE', message: '專案已停用' } } }))
    : of({ populationCount: 5, eligibleCount: eligible, excludedCount: 5 - eligible }));
  sampling.executeSampling.and.callFake(() => {
    if (executeFails) {
      return throwError(() => new HttpErrorResponse({ status: 422 }));
    }
    executed += 1;
    latestBatch = `B-NEW-${executed}`;
    current = completed(latestBatch);
    return of({ batchId: latestBatch });
  });
  const router = jasmine.createSpyObj<Router>('Router', ['navigate']);

  await TestBed.configureTestingModule({
    declarations: [
      SamplingExecutePageComponent, SamplingBlockedBannerComponent, SamplingPostExecuteRegionComponent,
      SamplingPreviewStatsComponent, SamplingExecuteConfirmModalComponent, SamplingRuleSummaryComponent
    ],
    imports: [CommonModule],
    schemas: [CUSTOM_ELEMENTS_SCHEMA],
    providers: [
      { provide: SamplingService, useValue: sampling },
      { provide: Router, useValue: router },
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ projectId: PROJECT_ID }) } } }
    ]
  }).compileComponents();

  const fixture: ComponentFixture<SamplingExecutePageComponent> = TestBed.createComponent(SamplingExecutePageComponent);
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const one = (selector: string): HTMLElement | null => root.querySelector(selector);
  const click = (selector: string, what: string): void => {
    const element = one(selector);
    if (!element) {
      throw new Error(`步驟走不下去：畫面上沒有${what}`);
    }
    element.click();
    fixture.detectChanges();
  };

  let executeRequests = 0;
  for (const step of steps ? steps.split('+') : []) {
    switch (step) {
      case 'preview':
      case 'preview0':
      case 'preview_fail':
        previewFails = step === 'preview_fail';
        eligible = step === 'preview0' ? 0 : 5;
        click('.preview-btn', '預估按鈕');
        break;
      case 'execute':
      case 'execute_fail': {
        executeFails = step === 'execute_fail';
        const before = sampling.executeSampling.calls.count();
        click('.execute-btn', '「正式執行抽選」');
        // UI006-PAGE-02：按了先出確認視窗，還沒有送出
        if (sampling.executeSampling.calls.count() !== before) {
          throw new Error('還沒有確認就送出了執行');
        }
        click('.confirm-btn', '確認視窗的確認按鈕');
        executeRequests += 1;
        break;
      }
      default:
        throw new Error(`規格裡有不認得的 step：${step}`);
    }
  }

  const banner = one('.blocked-banner');
  const messages = Array.from(root.querySelectorAll<HTMLElement>('[data-testid="sampling-execute-load-error"] .load-error-panel__message, [data-testid="sampling-preview-error"]'))
    .map(element => (element.textContent ?? '').trim());
  const navButtons = Array.from(root.querySelectorAll<HTMLElement>('.post-execute-actions button'));
  navButtons.forEach(button => button.click());
  const destinations = router.navigate.calls.allArgs().map(args => {
    const path = (args[0] as string[]).join('');
    const query = (args[1] as { queryParams?: Record<string, string> } | undefined)?.queryParams;
    return query ? `${path}?${Object.keys(query).map(key => `${key}=${query[key]}`).join('&')}` : path;
  });

  return {
    stage: (one('.sampling-page-mode-pill')?.textContent ?? '').trim(),
    blockedBanner: banner !== null,
    blockedReasonShown: fixture.componentInstance.blockedReason,
    previewButton: one('.preview-btn') ? (one('.preview-btn')!.textContent ?? '').trim() : null,
    stats: one('.preview-stats') !== null,
    executeButton: one('.execute-btn') !== null,
    result: one('.post-execute-region') === null
      ? null
      : one('.post-execute-region--failed') !== null ? 'failed' : 'success',
    destinations,
    messages,
    body: one('.page-content') !== null || one('[data-testid="sampling-execute-summary-grid"]') !== null,
    notLoaded: loadFailure !== null,
    latestBatch,
    executeRequests,
    executeCalls: sampling.executeSampling.calls.count()
  };
}

describe('UI-006 抽選執行頁（specs-ui/sampling-execute-page）', () => {
  const spec = UI_RULES['sampling-execute-page'];

  it('has examples to run', () => {
    expect(spec.rows.length).toBeGreaterThan(0);
  });

  spec.rows.forEach((row, index) => {
    it(`第 ${index + 1} 列：${row.context}、${row.steps ?? '只看進頁面時'} → ${row.stage}、預估按鈕 ${row.preview_button}、執行按鈕 ${row.execute_button}、結果 ${row.result}、導覽 ${row.nav}`, async () => {
      const page = await run(row.context, row.steps);

      expect(page.stage).withContext('階段').toBe(row.stage);
      expect(page.blockedBanner).withContext('擋下的訊息').toBe(row.blocked !== null);
      expect(page.blockedReasonShown).withContext('擋下的原因').toBe(row.blocked === null ? null : BLOCKED_REASON[row.blocked] as typeof page.blockedReasonShown);
      expect(page.previewButton).withContext('預估按鈕').toBe(row.preview_button);
      expect(page.stats).withContext('預估的卡片').toBe(row.stats);
      expect(page.executeButton).withContext('「正式執行抽選」').toBe(row.execute_button);
      expect(page.result).withContext('執行結果區').toBe(row.result);

      const expectedDestinations = (row.nav ? row.nav.split('+') : []).map(target => {
        switch (target) {
          case 'batches': return '/sampling/batches';
          case 'cases': return `/cases?batchId=${page.latestBatch}`;
          default: throw new Error(`規格裡有不認得的 nav：${target}`);
        }
      });
      expect(page.destinations).withContext('導覽按鈕前往的網址').toEqual(expectedDestinations);
      // UI006-PAGE-08、09
      expect(page.messages).withContext('讀取失敗或預估失敗的訊息').toEqual(row.message === null ? [] : [row.message as string]);
      // UI006-PAGE-07、08：讀取中與讀取失敗沒有摘要與流程區
      expect(page.body).withContext('摘要與流程區').toBe(!page.notLoaded);
      // 每確認一次只送出一次（UI006-PAGE-02）
      expect(page.executeCalls).withContext('送出執行的次數').toBe(page.executeRequests);
    });
  });
});
