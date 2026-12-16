import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { Subject, Subscription, takeUntil } from 'rxjs';
import { CaseListResult, CasesService, CaseSummaryItem, CasesQueryCriteria } from '../services/cases.service';
import { createdRangeQuery, dueRangeInvalid, dueRangeQuery } from '../models/case-due-date';

import { actorIdentityKey } from '@core/actor-context/actor-identity';
import { ActorContextService } from '@core/actor-context/actor-context.service';
import { ActorContext, CanonicalActorRole } from '@core/actor-context/actor-context.model';
import { LIST_PAGE_SIZE, lastPageWhenBeyondEnd, pageQueryParam, parsePageParam } from '@shared/paging/page-param';

/** 可以列出專案的角色（RP-G-01）。 */
const PROJECT_LISTING_ROLES: readonly string[] = ['SYSTEM_ADMIN', 'HOSPITAL_MANAGER', 'AUDITOR'];

/** C-01 CaseListPage UI state */
export interface CaseListUIState {
  tab: string;
  /** 後端的 CaseStatus；沒有套用狀態的篩選時是 undefined */
  status?: string;
  /** 從抽選的頁面導覽過來時帶的批次（網址的 batchId） */
  batchId?: string;
  /** 專案的篩選（網址的 projectId，D-117）；沒有是全部專案 */
  projectId?: string;
  /** 到期日區間（網址的 dueFrom、dueTo，台北的日期 YYYY-MM-DD，兩端都含；D-138） */
  dueFromDate?: string;
  dueToDate?: string;
  /** 建立時間區間（網址的 createdFrom、createdTo，台北的日期；D-140） */
  createdFromDate?: string;
  createdToDate?: string;
  page: number;
  size: number;
}

/** C-01 — UI-009 CaseListPageComponent
 *  A1 work queue — 依 role 顯示對應預設 tab/filter；metadata-only mode 隱藏 business commands。
 *  Mode 由 container 計算（role + projectionType），絕不從 URL params 讀取。 */
@Component({
  selector: 'app-case-list-page',
  templateUrl: './case-list-page.component.html',
  styleUrls: ['./case-list-page.component.scss']
})
export class CaseListPageComponent implements OnInit, OnDestroy {

  private readonly fallbackRole: CanonicalActorRole = 'REVIEWER';

  /** 正式 primary role 來源為 shared actor context，fallback 僅作過渡保護。 */
  role = this.fallbackRole;
  /** backend list response 提供的 projection truth */
  projectionType?: 'FULL' | 'METADATA_ONLY';

  /** 當前 UI state（驅動 filter/tab） */
  uiState: CaseListUIState = { tab: 'MY_QUEUE', page: 0, size: LIST_PAGE_SIZE };

  /** mode 決定是否顯示 business commands（metadata-only → hidden） */
  showBusinessCommands = true;

  /** modeLabel 傳入 C03 */
  modeLabel = '';

  /** C04 showProjectionNotice */
  showProjectionNotice = false;

  /** 案件列表 */
  cases: CaseSummaryItem[] = [];
  /** 後端回的總筆數與總頁數，給換頁列用（D-183，LISTPAGE-01）。 */
  totalElements = 0;
  totalPages = 0;

  /**
   * 目前身分的識別（使用者、院區、角色）。頁面開著時身分改變，整頁照新的身分重新載入；
   * 也交給專案的選單，讓它重新載入選項（D-117）。
   */
  contextKey: string | null = null;

  /**
   * 清單位置顯示什麼（D-181 第 3 點，UI009-PAGE-10、11）：查到了才顯示表格或「目前沒有案件」；
   * 查詢中與查詢失敗顯示 listMessage，不可以顯示成「沒有案件」。
   */
  listLoaded = false;
  listMessage: string | null = '查詢中';

  private readonly destroy$ = new Subject<void>();
  /** 進行中的列表查詢；換身分或換條件時取消，上一個的回應不會蓋掉新的。 */
  private loading?: Subscription;
  private lastParams: Params = {};

  /** 登入者持有的全部角色（主要角色加上其他角色）。 */
  private get actorRoles(): string[] {
    const context = this.actorContextService.getSnapshot();
    return [context.currentRole, ...context.roles].filter((r): r is CanonicalActorRole => !!r);
  }

  /** UI-009 §4.2：「我的佇列」只給會被指派案件的角色（初審醫師、複審醫師）。 */
  get showMyQueueTab(): boolean {
    return this.actorRoles.includes('REVIEWER') || this.actorRoles.includes('REREVIEWER');
  }

  /** 「指派」只給管理者（D-109 第 8 點）。 */
  get canAssign(): boolean {
    return this.actorRoles.includes('HOSPITAL_MANAGER');
  }

  /**
   * 專案的篩選只給能列出專案的角色（D-117 第 3、7 點）：看所有角色的聯集。
   * 只有醫師角色的帳號不顯示、也不會呼叫 GET /review-projects。
   */
  get showProjectFilter(): boolean {
    return this.actorRoles.some(r => PROJECT_LISTING_ROLES.includes(r));
  }

  /** 登入者的 id，表格用它判斷每一列是不是輪到他（D-109 第 7 點）。 */
  get actorUserId(): string | null {
    return this.actorContextService.getSnapshot().userId;
  }

  /**
   * 「我的佇列」沒有按狀態時，列的是等登入者處理的案件（D-109 第 1、6 點）；
   * 按了狀態之後，列的是他的案件裡那個狀態的。
   */
  get isAwaitingQueue(): boolean {
    return this.uiState.tab === 'MY_QUEUE' && !this.uiState.status;
  }

  /** 「我管理的專案」只給管理者（UI-009 §4.2.1 第 6 點）。SYSTEM_ADMIN 不管理專案裡的案件，不顯示。 */
  get showManagedProjectsTab(): boolean {
    return this.actorContextService.isManagementRole(this.role);
  }

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private casesService: CasesService,
    private actorContextService: ActorContextService
  ) {}

  ngOnInit(): void {
    this.role = this.actorContextService.resolvePrimaryRole('REVIEWER');

    // context$ 是 BehaviorSubject：第一次只記下身分；之後身分改變才重新載入
    this.actorContextService.context$
      .pipe(takeUntil(this.destroy$))
      .subscribe(context => this._applyActorContext(context));

    // 從 query params 還原 UI state（filter/tab 持久化）
    this.route.queryParams.pipe(takeUntil(this.destroy$)).subscribe(params => {
      this.lastParams = params;
      this._applyParams(params);
    });
  }

  ngOnDestroy(): void {
    this.loading?.unsubscribe();
    this.destroy$.next();
    this.destroy$.complete();
  }

  private _applyParams(params: Params): void {
    // 網址指定了登入者看不到的頁籤時（例如別人給的連結），改用他的預設頁籤
    const tab = this._tabAvailable(params['tab']) ? params['tab'] : this._defaultTab();
    // 頁籤被換掉時，網址上的狀態是給原本那個頁籤的，不沿用
    const status = tab === (params['tab'] ?? tab) ? params['status'] : undefined;
    this.uiState = {
      tab,
      status: status ?? this._defaultStatus(tab),
      batchId: params['batchId'] || undefined,
      // 看不到專案篩選的人（醫師）不套用網址上的 projectId：畫面上沒有地方顯示或取消它
      projectId: this.showProjectFilter ? params['projectId'] || undefined : undefined,
      dueFromDate: params['dueFrom'] || undefined,
      dueToDate: params['dueTo'] || undefined,
      createdFromDate: params['createdFrom'] || undefined,
      createdToDate: params['createdTo'] || undefined,
      // D-183 第 3、6 點：不合理的 page 當成第一頁；每頁固定 20 筆，網址的 size 不採用
      page: parsePageParam(params['page']),
      size: LIST_PAGE_SIZE
    };
    this._loadCases();
  }

  /**
   * 頁面開著時身分改變（hosted 模式下 shell 換了使用者、院區或角色）：
   * 馬上清掉上一個身分的案件，照新的身分重新決定頁籤並重新查詢；
   * 專案回到全部、頁碼回到第一頁（上一個身分選的專案，新的身分不一定看得到）。
   */
  private _applyActorContext(context: ActorContext): void {
    const key = actorIdentityKey(context);
    const changed = this.contextKey !== null && this.contextKey !== key;
    this.contextKey = key;
    if (!changed) {
      return;
    }
    this.role = this.actorContextService.resolvePrimaryRole('REVIEWER');
    this.cases = [];
    const hadScopedParams = this.lastParams['projectId'] != null || this.lastParams['page'] != null;
    this.lastParams = { ...this.lastParams, projectId: undefined, page: undefined };
    if (hadScopedParams) {
      // 網址要改：改完之後網址的變化會帶出唯一的一次查詢（IDENTITY-03、LISTPAGE-05）。
      // 先取消進行中的查詢並收起清單，上一個身分的回應不會在這段時間顯示出來
      this.loading?.unsubscribe();
      this.listLoaded = false;
      this.listMessage = '查詢中';
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { projectId: null, page: null },
        queryParamsHandling: 'merge'
      });
      return;
    }
    this._applyParams(this.lastParams);
  }

  /** 網址的 tab 是登入者看得到的頁籤才採用；看不到的、不認得的都改用預設頁籤（D-171 第 6 點）。 */
  private _tabAvailable(tab: string | undefined): tab is string {
    switch (tab) {
      case 'MY_QUEUE': return this.showMyQueueTab;
      case 'ALL_CASES': return true;
      case 'MY_MANAGED_PROJECTS': return this.showManagedProjectsTab;
      default: return false;
    }
  }

  /** 依 role 設定 default tab */
  private _defaultTab(): string {
    switch (this.role) {
      case 'REVIEWER': return 'MY_QUEUE';
      case 'REREVIEWER': return 'MY_QUEUE';
      case 'HOSPITAL_MANAGER': return 'MY_MANAGED_PROJECTS';
      case 'SYSTEM_ADMIN': return 'ALL_CASES';
      // 稽核等沒有指派的角色：「我的佇列」一定是空的（D-108 第 5 點），預設看所有案件
      default: return this.showMyQueueTab ? 'MY_QUEUE' : 'ALL_CASES';
    }
  }

  private _defaultStatus(tab: string): string | undefined {
    switch (tab) {
      case 'MY_QUEUE':
        // D-109 第 1 點（取代 D-108 第 7 點）：不帶狀態，列等登入者處理的案件
        return undefined;
      case 'MY_MANAGED_PROJECTS':
        return 'SELECTED_PENDING_ASSIGNMENT';
      default:
        return undefined;
    }
  }

  /**
   * metadata 視角（D-171 第 3、4 點）：回應是 METADATA_ONLY，或登入者持有 SYSTEM_ADMIN，任何一個成立就是。
   * 後端也是持有就算（RC-LST-03）；看角色是為了這一頁沒有案件、回應判斷不出來的時候。
   */
  get isMetadataView(): boolean {
    return this.projectionType === 'METADATA_ONLY' || this.actorRoles.includes('SYSTEM_ADMIN');
  }

  /** 視角的標示與業務按鈕（D-171 第 7 點）：metadata、管理者、醫師，其他（稽核）是查詢視角。 */
  private _resolveMode(): void {
    if (this.isMetadataView) {
      this.showBusinessCommands = false;
      this.showProjectionNotice = true;
      this.modeLabel = '唯讀（metadata-only）';
    } else {
      this.showBusinessCommands = true;
      this.showProjectionNotice = false;
      this.modeLabel = this.actorContextService.isManagementRole(this.role)
        ? '管理者視角'
        : this.showMyQueueTab ? '審查佇列' : '查詢視角';
    }
  }

  private _loadCases(): void {
    const criteria: CasesQueryCriteria = {
      role: this.role,
      status: this.uiState.status,
      batchId: this.uiState.batchId,
      projectId: this.uiState.projectId,
      // D-109 第 6 點：「我的佇列」沒有按狀態時是等我處理的（RC-LST-07）；
      // 按了狀態之後是我的案件裡那個狀態的（RC-LST-06）。都由後端依登入者篩選
      awaitingMyAction: this.isAwaitingQueue ? true : undefined,
      ...dueRangeQuery(this.uiState.dueFromDate, this.uiState.dueToDate),
      // RC-LST-15（D-140）：SYSTEM_ADMIN 不用建立時間篩選
      ...(this.showCreatedFilter ? createdRangeQuery(this.uiState.createdFromDate, this.uiState.createdToDate) : {}),
      assignedToMe: this.uiState.tab === 'MY_QUEUE' && !this.isAwaitingQueue ? true : undefined,
      page: this.uiState.page,
      size: this.uiState.size
    };
    this.loading?.unsubscribe();
    this.listLoaded = false;
    this.listMessage = '查詢中';
    // 視角的標示不等查詢回來（查詢失敗時也要有）；回應是 metadata 形狀時回來之後再更新
    this.projectionType = undefined;
    this._resolveMode();
    this.loading = this.casesService.getCases(criteria).subscribe({
      next: (result: CaseListResult) => {
        // D-183 第 4 點（LISTPAGE-04）：頁碼超過最後一頁時改到最後一頁再查，不可以顯示成「沒有案件」
        const lastPage = lastPageWhenBeyondEnd(this.uiState.page, result);
        if (lastPage !== null) {
          this._navigateToPage(lastPage, true);
          return;
        }
        this.cases = result.items;
        this.totalElements = result.totalElements;
        this.totalPages = result.totalPages;
        this.projectionType = result.projectionType;
        this.listLoaded = true;
        this.listMessage = null;
        this._resolveMode();
      },
      error: (error: unknown) => {
        this.cases = [];
        this.listMessage = this._queryErrorMessage(error);
      }
    });
  }

  /** 403 是沒有權限；400 用後端的訊息（例如網址帶了不認得的 status，RC-LST-02）；其他一律是查詢失敗。 */
  private _queryErrorMessage(error: unknown): string {
    const status = error instanceof HttpErrorResponse ? error.status : null;
    if (status === 403) {
      return '無權限查看案件列表';
    }
    const backendMessage = status === 400 ? (error as HttpErrorResponse).error?.error?.message : null;
    return typeof backendMessage === 'string' && backendMessage.trim() ? backendMessage : '查詢失敗，請稍後再試';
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

  /** tab 切換 → query params 持久化；回到第一頁（LISTPAGE-05） */
  onTabChange(tab: string): void {
    const status = this._defaultStatus(tab);
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab, status: status ?? null, page: null },
      queryParamsHandling: 'merge'
    });
  }

  /** filter 變更 → query params 持久化。再按一次同一個狀態就取消篩選。 */
  onFilterChange(status: string): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { status: status === this.uiState.status ? null : status, tab: this.uiState.tab, page: null },
      queryParamsHandling: 'merge'
    });
  }

  /** 選了專案 → query params 持久化；全部專案時拿掉參數。回到第一頁。換頁籤時保留（D-117）。 */
  onProjectChange(projectId: string): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { projectId: projectId || null, page: null },
      queryParamsHandling: 'merge'
    });
  }

  /** 建立時間的篩選：持有 SYSTEM_ADMIN 的帳號不顯示（D-140 第 3 點；後端依是否持有這個角色判斷）。 */
  get showCreatedFilter(): boolean {
    return !this.actorRoles.includes('SYSTEM_ADMIN');
  }

  get createdRangeInvalid(): boolean {
    return dueRangeInvalid(this.uiState.createdFromDate, this.uiState.createdToDate);
  }

  /** 改了建立時間區間 → query params 持久化；回到第一頁。 */
  onCreatedRangeChange(fromDate: string, toDate: string): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { createdFrom: fromDate || null, createdTo: toDate || null, page: null },
      queryParamsHandling: 'merge'
    });
  }

  /** 開始日期晚於結束日期：不送區間，畫面提示（D-138） */
  get dueRangeInvalid(): boolean {
    return dueRangeInvalid(this.uiState.dueFromDate, this.uiState.dueToDate);
  }

  /** 改了到期日區間 → query params 持久化；清空的一端拿掉參數。回到第一頁。 */
  onDueRangeChange(fromDate: string, toDate: string): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { dueFrom: fromDate || null, dueTo: toDate || null, page: null },
      queryParamsHandling: 'merge'
    });
  }

  /** 拿掉批次的篩選（網址的 batchId） */
  clearBatchFilter(): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { batchId: null, page: null },
      queryParamsHandling: 'merge'
    });
  }

  /** 導航至案件詳情 */
  navigateToDetail(caseId: string): void {
    this.router.navigate(['/cases', caseId]);
  }
}

