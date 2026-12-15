import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { SamplingService, SamplingBatchSummaryItem } from '../services/sampling.service';

import { ActorContextService } from '@core/actor-context/actor-context.service';
import { CanonicalActorRole } from '@core/actor-context/actor-context.model';
import { AccessControlService } from '@shared/access/access-control.service';
import { LoadError, classifyLoadError } from '@shared/http/load-error';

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
export class SamplingBatchListPageComponent implements OnInit {

  role: SamplingBatchListRole = 'HOSPITAL_MANAGER';

  uiState: BatchListUIState = {
    tab: 'ALL_BATCHES',
    status: '',
    page: 0,
    size: 20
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

  get loadErrorMessage(): string {
    if (!this.loadError) {
      return '';
    }
    return this.loadError === 'FORBIDDEN' ? '無權限查看抽選批次' : '抽選批次載入失敗';
  }

  get totalCount(): number {
    return this.totalElements;
  }

  get failedCount(): number {
    return this.batches.filter(batch => batch.status === 'FAILED').length;
  }

  get retryableCount(): number {
    return this.batches.filter(batch => batch.status === 'FAILED' && batch.canRetry).length;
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

    this.route.queryParams.subscribe(params => {
      this.uiState.tab = this._resolveTab(params['tab']);
      this.uiState.status = this._tabToStatus(this.uiState.tab);
      this.filters = {
        projectId: params['projectId'] ?? '',
        batchId: params['batchId'] ?? ''
      };
      this._loadBatches();
    });
  }

  /** D-170 第 6 點（UI007-PAGE-05）：網址的 tab 不在登入者的頁籤裡時當成全部批次 */
  private _resolveTab(tab: unknown): BatchListTab {
    return this.availableTabs.find(available => available.value === tab)?.value ?? 'ALL_BATCHES';
  }

  private _loadBatches(): void {
    this.loaded = false;
    this.loadError = null;
    this.samplingService.getBatches({
      role: this.role,
      status: this.uiState.status,
      projectId: this.filters.projectId || undefined,
      batchId: this.filters.batchId || undefined,
      page: this.uiState.page,
      size: this.uiState.size
    }).subscribe({
      next: result => {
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

  onTabChange(tab: string): void {
    const nextTab = tab as BatchListTab;
    this.uiState.tab = nextTab;
    this.uiState.status = this._tabToStatus(nextTab);
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab: nextTab },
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
      queryParams: this.filters,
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
