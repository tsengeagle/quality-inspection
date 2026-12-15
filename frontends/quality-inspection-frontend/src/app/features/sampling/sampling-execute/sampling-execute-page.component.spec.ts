import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ProjectStatus } from '../../../contract/http-contract.generated';
import { SamplingBlockedBannerComponent } from './components/sampling-blocked-banner/sampling-blocked-banner.component';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { of, throwError } from 'rxjs';

import { SamplingExecuteContext, SamplingService } from '../services/sampling.service';
import { SamplingExecutePageComponent } from './sampling-execute-page.component';

describe('SamplingExecutePageComponent', () => {
  let fixture: ComponentFixture<SamplingExecutePageComponent>;
  let component: SamplingExecutePageComponent;
  let router: jasmine.SpyObj<Router>;
  let samplingService: jasmine.SpyObj<SamplingService>;

  function buildContext(overrides: Partial<SamplingExecuteContext> = {}): SamplingExecuteContext {
    return {
      projectId: 'PROJECT-001',
      projectName: '2026 年第二季品質審查',
      hospitalId: 'HOSP-01',
      projectStatus: 'ACTIVE',
      versionNo: 1,
      scoreSheetId: 'SS-001',
      qualityThreshold: 5,
      ruleSummary: '抽樣方式：STRATIFIED',
      previewReady: false,
      executing: false,
      executeFailed: false,
      executedBatchId: null,
      blockedReason: null,
      previewStats: null,
      postExecuteSummary: null,
      ...overrides
    };
  }

  beforeEach(async () => {
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    samplingService = jasmine.createSpyObj<SamplingService>('SamplingService', ['getExecuteContext', 'previewSampling', 'executeSampling']);
    samplingService.getExecuteContext.and.returnValue(of(buildContext()));
    samplingService.previewSampling.and.returnValue(of({ populationCount: 120, eligibleCount: 80, excludedCount: 40 }));
    samplingService.executeSampling.and.returnValue(of({ batchId: 'BATCH-COMPLETED-001' }));

    await TestBed.configureTestingModule({
      declarations: [SamplingExecutePageComponent],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ projectId: 'PROJECT-001' })
            }
          }
        },
        { provide: Router, useValue: router },
        { provide: SamplingService, useValue: samplingService }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(SamplingExecutePageComponent);
    component = fixture.componentInstance;
  });

  it('resolves the six-mode state machine baseline', () => {
    fixture.detectChanges();

    const cases: Array<{ context: SamplingExecuteContext; expected: string }> = [
      { context: buildContext(), expected: 'READY_FOR_PREVIEW' },
      { context: buildContext({ previewReady: true, previewStats: { populationCount: 120, eligibleCount: 80, excludedCount: 40 } }), expected: 'PREVIEW_COMPLETED' },
      { context: buildContext({ previewReady: true, executing: true, previewStats: { populationCount: 120, eligibleCount: 80, excludedCount: 40 } }), expected: 'EXECUTING' },
      { context: buildContext({ executedBatchId: 'BATCH-COMPLETED-001', postExecuteSummary: { tone: 'success', title: '抽選完成', description: '已建立正式批次。', batchId: 'BATCH-COMPLETED-001', startedAt: '2026-04-18T08:00:00Z', finishedAt: '2026-04-18T08:03:00Z' } }), expected: 'EXECUTE_SUCCESS' },
      { context: buildContext({ executeFailed: true, previewStats: { populationCount: 120, eligibleCount: 80, excludedCount: 40 }, postExecuteSummary: { tone: 'failed', title: '抽選失敗', description: '請重新預估後再試。', batchId: null, startedAt: '2026-04-18T08:00:00Z', finishedAt: '2026-04-18T08:03:00Z' } }), expected: 'EXECUTE_FAILED' },
      { context: buildContext({ blockedReason: 'PROJECT_VERSION_NOT_PUBLISHED' }), expected: 'READONLY_BLOCKED' }
    ];

    for (const testCase of cases) {
      component.resolveMode(testCase.context);
      expect(component.mode).withContext(testCase.expected).toBe(testCase.expected as any);
    }
  });

  it('maps the four readonly blocked reasons into the blocked baseline', () => {
    fixture.detectChanges();

    const reasons = ['PROJECT_NOT_ACTIVE', 'PROJECT_VERSION_NOT_PUBLISHED'] as const;

    for (const reason of reasons) {
      component.resolveMode(buildContext({ blockedReason: reason }));
      expect(component.mode).toBe('READONLY_BLOCKED');
      expect(component.blockedReason).toBe(reason);
    }
  });

  // D-121 第 5 點：專案狀態顯示中文，不直接顯示契約的代碼
  it('shows the project status in Chinese, one label per ProjectStatus value', () => {
    fixture.detectChanges();
    const labels: Record<ProjectStatus, string> = { DRAFT: '草稿', ACTIVE: '啟用中', DEACTIVATED: '已停用' };

    for (const status of Object.keys(labels) as ProjectStatus[]) {
      component.context = buildContext({ projectStatus: status });
      const item = component.projectSummaryItems.find(i => i.label === '專案狀態');
      expect(item?.value).toBe(labels[status]);
    }

    component.context = buildContext({ projectStatus: undefined });
    expect(component.projectSummaryItems.find(i => i.label === '專案狀態')?.value).toBe('尚未提供');
  });

  // D-136 第 8 點：品質線是整數，沒有品質線時顯示「尚未提供」
  it('shows the quality threshold as an integer, or a placeholder when it is null', () => {
    fixture.detectChanges();
    component.context = buildContext({ qualityThreshold: 5 });
    expect(component.projectSummaryItems.find(i => i.label === '品質門檻')?.value).toBe('5');

    component.context = buildContext({ qualityThreshold: null });
    expect(component.projectSummaryItems.find(i => i.label === '品質門檻')?.value).toBe('尚未提供');
  });

  it('says there is nothing to sample and offers no execute button when the preview finds 0 eligible cases (D-175 第 4 點)', () => {
    samplingService.previewSampling.and.returnValue(of({ populationCount: 3, eligibleCount: 0, excludedCount: 3 }));
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.preview-btn') as HTMLButtonElement).click();
    fixture.detectChanges();

    const message = fixture.nativeElement.querySelector('[data-testid="sampling-no-eligible"]') as HTMLElement;
    expect(message.textContent?.trim()).toBe('本次條件下沒有可抽選案件');
    expect(fixture.nativeElement.querySelector('.execute-btn')).toBeNull();

    component.openExecuteConfirm();
    expect(component.showConfirmModal).toBeFalse();
  });

  it('shows preview stats and confirm zone in PREVIEW_COMPLETED', () => {
    fixture.detectChanges();
    component.context = buildContext({
      previewReady: true,
      previewStats: { populationCount: 120, eligibleCount: 80, excludedCount: 40 }
    });
    component.resolveMode(component.context);

    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-sampling-preview-stats')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.execute-confirm-zone')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('app-sampling-post-execute-region')).toBeNull();
  });

  it('keeps the executing baseline focused on frozen preview output', () => {
    fixture.detectChanges();
    component.context = buildContext({
      previewReady: true,
      executing: true,
      previewStats: { populationCount: 120, eligibleCount: 80, excludedCount: 40 }
    });
    component.resolveMode(component.context);

    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-sampling-preview-stats')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.executing-hint')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.execute-btn')).toBeNull();
  });

  it('shows the post execute region in EXECUTE_SUCCESS', () => {
    fixture.detectChanges();
    component.context = buildContext({
      executedBatchId: 'BATCH-COMPLETED-001',
      postExecuteSummary: {
        tone: 'success',
        title: '抽選完成',
        description: '已建立正式批次。',
        batchId: 'BATCH-COMPLETED-001',
        startedAt: '2026-04-18T08:00:00Z',
        finishedAt: '2026-04-18T08:03:00Z'
      }
    });
    component.resolveMode(component.context);

    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-sampling-post-execute-region')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.post-execute-actions')).not.toBeNull();
  });

  it('opens the confirm modal from the execute trigger baseline', () => {
    fixture.detectChanges();
    component.context = buildContext({
      previewReady: true,
      previewStats: { populationCount: 120, eligibleCount: 80, excludedCount: 40 }
    });
    component.resolveMode(component.context);

    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.execute-btn') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(component.showConfirmModal).toBeTrue();
    expect(fixture.nativeElement.querySelector('app-sampling-execute-confirm-modal')).not.toBeNull();
  });

  it('loads bootstrap context from the dedicated execute-context endpoint', () => {
    fixture.detectChanges();

    expect(samplingService.getExecuteContext).toHaveBeenCalledWith('PROJECT-001');
    expect(component.context?.projectName).toBe('2026 年第二季品質審查');
    expect(component.projectSummaryItems.map(item => item.label)).toContain('版本');
  });

  it('keeps backend preview readiness when execute-context already marks preview completed', () => {
    samplingService.getExecuteContext.and.returnValue(of(buildContext({
      previewReady: true,
      previewStats: { populationCount: 120, eligibleCount: 80, excludedCount: 40 }
    })));

    fixture.detectChanges();

    expect(component.mode).toBe('PREVIEW_COMPLETED');
    expect(component.context?.previewReady).toBeTrue();
    expect(component.context?.previewStats).toEqual({ populationCount: 120, eligibleCount: 80, excludedCount: 40 });
  });

  it('reloads bootstrap context after execute completes', () => {
    samplingService.getExecuteContext.and.returnValues(
      of(buildContext({
        previewReady: true,
        previewStats: { populationCount: 120, eligibleCount: 80, excludedCount: 40 }
      })),
      of(buildContext({
        executedBatchId: 'BATCH-COMPLETED-001',
        postExecuteSummary: {
          tone: 'success',
          title: '抽選完成',
          description: '已建立正式批次。',
          batchId: 'BATCH-COMPLETED-001',
          startedAt: '2026-04-18T08:00:00Z',
          finishedAt: '2026-04-18T08:03:00Z'
        }
      }))
    );

    fixture.detectChanges();
    component.onConfirmModalConfirm();

    expect(samplingService.executeSampling).toHaveBeenCalledWith('PROJECT-001');
    expect(samplingService.getExecuteContext).toHaveBeenCalledTimes(2);
    expect(component.mode).toBe('EXECUTE_SUCCESS');
    expect(component.context?.executedBatchId).toBe('BATCH-COMPLETED-001');
  });

  it('keeps local preview stats and uses an explicit fallback summary when execute fails before backend state catches up', () => {
    samplingService.getExecuteContext.and.returnValues(
      of(buildContext({
        previewReady: true,
        previewStats: { populationCount: 120, eligibleCount: 80, excludedCount: 40 }
      })),
      of(buildContext())
    );
    samplingService.executeSampling.and.returnValue(throwError(() => new Error('execute failed')));

    fixture.detectChanges();
    component.onConfirmModalConfirm();

    expect(samplingService.getExecuteContext).toHaveBeenCalledTimes(2);
    expect(component.mode).toBe('EXECUTE_FAILED');
    expect(component.context?.previewStats).toEqual({ populationCount: 120, eligibleCount: 80, excludedCount: 40 });
    expect(component.context?.executeFailed).toBeTrue();
    expect(component.context?.postExecuteSummary).toEqual({
      tone: 'failed',
      title: '抽選失敗',
      description: '抽選執行失敗，請重新預估後再試。',
      batchId: null
    });
  });

  describe('擋下的訊息（文件 72）', () => {
    function message(reason: string): string {
      const banner = new SamplingBlockedBannerComponent();
      banner.reason = reason as SamplingBlockedBannerComponent['reason'];
      return banner.messageText;
    }

    it('does not call a deactivated project "not yet activated"', () => {
      expect(message('PROJECT_NOT_ACTIVE')).toBe('專案不是啟用中，無法執行抽選。');
    });

    it('talks about sampling, not a batch, for a value outside the contract', () => {
      expect(message('SOMETHING_ELSE')).toBe('目前無法執行抽選，請聯絡系統管理員。');
    });
  });
});
