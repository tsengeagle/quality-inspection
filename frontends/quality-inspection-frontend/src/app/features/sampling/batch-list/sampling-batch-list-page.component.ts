import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, Subscription, takeUntil } from 'rxjs';
import { SamplingService, SamplingBatchSummaryItem } from '../services/sampling.service';

import { ActorContextService } from '@core/actor-context/actor-context.service';
import { CanonicalActorRole } from '@core/actor-context/actor-context.model';
import { AccessControlService } from '@shared/access/access-control.service';
import { LoadError, classifyLoadError } from '@shared/http/load-error';
import { LIST_PAGE_SIZE, lastPageWhenBeyondEnd, pageQueryParam, parsePageParam } from '@shared/paging/page-param';

export type SamplingBatchListRole = CanonicalActorRole;

export type BatchListTab = 'ALL_BATCHES' | 'COMPLETED' | 'FAILED' | 'RETRYABLE';

export interface BatchListUIState {
  tab: BatchListTab;
  status: '' | 'COMPLETED' | 'FAILED' | 'RETRYABLE';
  page: number;
  size: number;
}

export interface BatchFilterState {
  projectId: string;
  batchId: string;
}

@Component({
  selector: 'app-sampling-batch-list-page',
  templateUrl: './sampling-batch-list-page.component.html',
  styleUrls: ['./sampling-batch-list-page.component.scss']
})
export class SamplingBatchListPageComponent implements OnInit, OnDestroy {

  role: SamplingBatchListRole = 'HOSPITAL_MANAGER';

  uiState: BatchListUIState = {
    tab: 'ALL_BATCHES',
    status: '',
    page: 0,
    size: LIST_PAGE_SIZE
  };

  filters: BatchFilterState = {
    projectId: '',
    batchId: ''
  };

  batches: SamplingBatchSummaryItem[] = [];
  totalElements = 0;
  totalPages = 0;

  retryTargetBatchId: string | null = null;
  showRetryModal = false;

  /** 讀到清單了沒有。讀取中與讀取失敗都不顯示數字與清單，不可以顯示成「沒有批次」（D-181 第 2 點，UI007-PAGE-09）。 */
  loaded = false;
  loadError: LoadError | null = null;
  /** 最近一次重跑失敗（D-181 第 5 點，UI007-PAGE-10）。 */
  retryFailed = false;

  private readonly destroy$ = new Subject<void>();
  /** 進行中的讀取；重查前取消，上一次的回應晚到不會蓋掉新的（D-183 第 8 點，LISTPAGE-06）。 */
  private loading?: Subscription;

  get loadErrorMessage(): string {
    if (!this.loadError) {
      return '';
    }
    return this.loadError === 'FORBIDDEN' ? '無權限查看抽選批次' : '抽選批次載入失敗';
  }

  get totalCount(): number {
    return this.totalElements;
  }

  get activeFilterChips(): string[] {
    const chips: string[] = [];

    if (this.uiState.tab !== 'ALL_BATCHES') {
      chips.push(`狀態：${this.availableTabs.find(tab => tab.value === this.uiState.tab)?.label ?? this.uiState.tab}`);
    }
    if (this.filters.projectId) {
      chips.push(`專案：${this.filters.projectId}`);
    }
    if (this.filters.batchId) {
      chips.push(`批次：${this.filters.batchId}`);
    }

    return chips;
  }

  /**
   * D-170 第 4 點（UI007-PAGE-01）：整頁用同一個算法。
   * 持有 SYSTEM_ADMIN，而且沒有 HOSPITAL_MANAGER、AUDITOR，才是 metadata 視角。
   */
  get isMetadataOnly(): boolean {
    return this.accessControlService.hasAnyRole('SYSTEM_ADMIN')
      && !this.accessControlService.hasAnyRole(['HOSPITAL_MANAGER', 'AUDITOR']);
  }

  get availableTabs(): Array<{ value: BatchListTab; label: string }> {
    const tabs: Array<{ value: BatchListTab; label: string }> = [
      { value: 'ALL_BATCHES', label: '全部批次' }
    ];

    if (!this.isMetadataOnly) {
      tabs.push({ value: 'COMPLETED', label: '成功' });
    }

    tabs.push({ value: 'FAILED', label: '失敗' });

    if (this.accessControlService.hasAnyPermission('RETRY_SAMPLING_BATCH')) {
      tabs.push({ value: 'RETRYABLE', label: '可重跑' });
    }

    return tabs;
  }

  get pageSummary(): string {
    if (this.accessControlService.hasAnyPermission('RETRY_SAMPLING_BATCH')) {
      return '本院抽選批次追蹤';
    }

    if (this.isMetadataOnly) {
      return '抽選批次 metadata 監控';
    }

    if (this.accessControlService.hasAnyPermission('VIEW_SAMPLING_BATCH_CASES')) {
      return '授權範圍批次查詢';
    }

    return '抽選批次列表';
  }

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private samplingService: SamplingService,
    private actorContextService: ActorContextService,
    private accessControlService: AccessControlService
  ) {}

  ngOnInit(): void {
    this.role = this.actorContextService.resolvePrimaryRole('HOSPITAL_MANAGER');

    // 銷毀時取消：頁面被重新建立之後，舊的那一份不可以還在聽網址（D-183 第 8 點，LISTPAGE-07）
    this.route.queryParams.pipe(takeUntil(this.destroy$)).subscribe(params => {
      this.uiState.tab = this._resolveTab(params['tab']);
      this.uiState.status = this._tabToStatus(this.uiState.tab);
      // D-183 第 2、3 點：頁碼放網址；不合理的值當成第一頁
      this.uiState.page = parsePageParam(params['page']);
      this.filters = {
        projectId: params['projectId'] ?? '',
        batchId: params['batchId'] ?? ''
      };
      this._loadBatches();
    });
  }

  ngOnDestroy(): void {
    this.loading?.unsubscribe();
    this.destroy$.next();
    this.destroy$.complete();
  }

  /** D-170 第 6 點（UI007-PAGE-05）：網址的 tab 不在登入者的頁籤裡時當成全部批次 */
  private _resolveTab(tab: unknown): BatchListTab {
    return this.availableTabs.find(available => available.value === tab)?.value ?? 'ALL_BATCHES';
  }

  private _loadBatches(): void {
    this.loading?.unsubscribe();
    this.loaded = false;
    this.loadError = null;
    this.loading = this.samplingService.getBatches({
      role: this.role,
      status: this.uiState.status,
      projectId: this.filters.projectId || undefined,
      batchId: this.filters.batchId || undefined,
      page: this.uiState.page,
      size: this.uiState.size
    }).subscribe({
      next: result => {
        // D-183 第 4 點（LISTPAGE-04）：頁碼超過最後一頁時改到最後一頁再查，不可以顯示成「沒有批次」
        const lastPage = lastPageWhenBeyondEnd(this.uiState.page, result);
        if (lastPage !== null) {
          this._navigateToPage(lastPage, true);
          return;
        }
        this.batches = result.items;
        this.totalElements = result.totalElements;
        this.totalPages = result.totalPages;
        this.loaded = true;
      },
      error: (error: unknown) => {
        this.batches = [];
        this.totalElements = 0;
        this.totalPages = 0;
        this.loadError = classifyLoadError(error);
      }
    });
  }

  private _tabToStatus(tab: BatchListTab): BatchListUIState['status'] {
    switch (tab) {
      case 'COMPLETED':
        return 'COMPLETED';
      case 'FAILED':
        return 'FAILED';
      case 'RETRYABLE':
        return 'RETRYABLE';
      default:
        return '';
    }
  }

  /** 換頁（LISTPAGE-02）：頁碼放網址，第一頁不帶參數。 */
  onPageChange(page: number): void {
    this._navigateToPage(page, false);
  }

  private _navigateToPage(page: number, replaceUrl: boolean): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { page: pageQueryParam(page) },
      queryParamsHandling: 'merge',
      replaceUrl
    });
  }

  /** 換頁籤回到第一頁（LISTPAGE-05）。 */
  onTabChange(tab: string): void {
    const nextTab = tab as BatchListTab;
    this.uiState.tab = nextTab;
    this.uiState.status = this._tabToStatus(nextTab);
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab: nextTab, page: null },
      queryParamsHandling: 'merge'
    });
  }

  onFilterChange(filters: Partial<BatchFilterState>): void {
    this.filters = {
      ...this.filters,
      ...filters
    };

    this.router.navigate([], {
      relativeTo: this.route,
      // 「查詢」「重置」回到第一頁（LISTPAGE-05）
      queryParams: { ...this.filters, page: null },
      queryParamsHandling: 'merge'
    });
  }

  onViewCases(batchId: string): void {
    this.router.navigate(['/cases'], {
      queryParams: { batchId }
    });
  }

  openRetryConfirm(batchId: string): void {
    this.retryTargetBatchId = batchId;
    this.showRetryModal = true;
  }

  cancelRetry(): void {
    this.showRetryModal = false;
    this.retryTargetBatchId = null;
  }

  confirmRetry(batchId: string): void {
    this.cancelRetry();
    // F-001: 呼叫真實 POST /sampling-batches/{batchId}/retry
    this.samplingService.retrySamplingBatch(batchId).subscribe({
      next: () => {
        this.retryFailed = false;
        this._loadBatches();
      },
      error: () => {
        // 最常見的原因是別人已經重跑過：重讀之後那一列的「重跑」自然消失（D-181 第 5 點）
        this.retryFailed = true;
        this._loadBatches();
      }
    });
  }
}
