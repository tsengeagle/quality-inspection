import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CaseLoadError, caseLoadErrorLabel, classifyCaseLoadError } from '../models/case-load-error';
import { CasesService, RevisionHistoryViewModel } from '../services/cases.service';

import { ActorContextService } from '@core/actor-context/actor-context.service';

/** C-11 RevisionHistoryPage mode 列舉 */
export type RevisionHistoryMode =
  | 'FULL_HISTORY'
  | 'METADATA_HISTORY'
  | 'READONLY_TERMINAL';

const TERMINAL_STATUSES = ['CLOSED', 'CANCELLED'];

/** Stage 篩選 tabs */
export type RevisionStageTab = 'ALL' | 'INITIAL_ONLY' | 'REREVIEW_ONLY';

/** C-11 — UI-014 RevisionHistoryPageComponent
 *  3-mode: FULL_HISTORY / METADATA_HISTORY / READONLY_TERMINAL
 *  HR-1: METADATA_HISTORY → C21 顯示 "詳細差異內容不適用於此視角"
 *  READONLY_TERMINAL：只顯示唯讀提示。D-032 撤銷 CLOSED 複審 revision 例外，本頁不提供任何修正入口
 *  終止狀態的提示與是不是 metadata 形狀無關（D-176 第 2 點）。規則與範例在 specs-ui/revision-history-page/。 */
@Component({
  selector: 'app-revision-history-page',
  templateUrl: './revision-history-page.component.html',
  styleUrls: ['./revision-history-page.component.scss']
})
export class RevisionHistoryPageComponent implements OnInit {

  caseId = '';
  vm: RevisionHistoryViewModel | null = null;

  /** 讀到資料了沒有。讀取中與讀取失敗都是 false；「沒有 revision 記錄」只在 true 時顯示（D-176 第 5 點）。 */
  loaded = false;

  /** 讀取失敗的種類（D-181 第 1 點）。失敗時只有頁首、訊息與「返回案件詳情」。 */
  loadError: CaseLoadError | null = null;

  get loadErrorMessage(): string {
    switch (this.loadError) {
      case 'FORBIDDEN':
        return '無權限查看此案件的修訂歷程';
      case 'NOT_FOUND':
        return '案件不存在';
      case 'FAILED':
        return '修訂歷程載入失敗';
      default:
        return '';
    }
  }

  /** 頁首的階段：讀取失敗不是案件的狀態（D-118 第 6 點）。 */
  get headerStageLabel(): string {
    return this.loadError ? caseLoadErrorLabel(this.loadError) : this.vm?.status ?? '';
  }

  mode: RevisionHistoryMode = 'READONLY_TERMINAL';
  stageTab: RevisionStageTab = 'ALL';

  /** C03 modeLabel */
  modeLabel = '';

  showBanner = false;
  bannerTone: 'info' = 'info';
  bannerMessage = '';

  /** HR-1: METADATA_HISTORY → diff 不適用訊息 */
  showMetadataOnlyNotice = false;

  private hasExplicitStageTab = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private casesService: CasesService,
    private actorContextService: ActorContextService
  ) {}

  ngOnInit(): void {
    this.caseId = this.route.snapshot.paramMap.get('caseId') ?? '';
    const savedTab = this.route.snapshot.queryParamMap.get('stageTab');
    if (savedTab && ['ALL', 'INITIAL_ONLY', 'REREVIEW_ONLY'].includes(savedTab)) {
      this.stageTab = savedTab as RevisionStageTab;
      this.hasExplicitStageTab = true;
    }

    this.casesService.getRevisionHistory(this.caseId).subscribe({
      next: vm => {
        this.vm = vm;
        this.loaded = true;
        this._applyRecommendedStageTab();
        this._resolveMode();
      },
      // D-181 第 1、2 點（UI014-PAGE-07）：只顯示訊息與「返回案件詳情」
      error: (error: unknown) => {
        this.loaded = false;
        this.loadError = classifyCaseLoadError(error);
      }
    });
  }

  private _applyRecommendedStageTab(): void {
    if (this.hasExplicitStageTab || !this.vm) {
      return;
    }

    switch (this.actorContextService.toCanonicalRole(this.vm.actorRole)) {
      case 'REVIEWER':
        this.stageTab = 'INITIAL_ONLY';
        break;
      case 'REREVIEWER':
        this.stageTab = 'REREVIEW_ONLY';
        break;
      default:
        this.stageTab = 'ALL';
        break;
    }
  }

  /** 3-mode resolution */
  private _resolveMode(): void {
    const d = this.vm;
    if (!d) {
      this.mode = 'READONLY_TERMINAL';
      this._applyMode();
      return;
    }

    if (d.projectionType === 'METADATA_ONLY') {
      this.mode = 'METADATA_HISTORY';
    } else if (TERMINAL_STATUSES.includes(d.status)) {
      this.mode = 'READONLY_TERMINAL';
    } else {
      this.mode = 'FULL_HISTORY';
    }

    this._applyMode();
  }

  private _applyMode(): void {
    switch (this.mode) {
      case 'FULL_HISTORY':
        this.modeLabel = '完整歷程';
        this.showMetadataOnlyNotice = false;
        break;

      case 'METADATA_HISTORY':
        this.modeLabel = 'Metadata 歷程';
        // HR-1
        this.showMetadataOnlyNotice = true;
        break;

      case 'READONLY_TERMINAL':
        this.modeLabel = '唯讀歷程（終止狀態）';
        this.showMetadataOnlyNotice = false;
        break;
    }

    // D-176 第 2 點：終止狀態的提示不論是不是 metadata 形狀都顯示
    this.showBanner = this.vm !== null && TERMINAL_STATUSES.includes(this.vm.status);
    this.bannerTone = 'info';
    this.bannerMessage = this.showBanner ? '此案件處於終止狀態，僅可檢視歷程。' : '';
  }

  navigateBackToDetail(): void {
    this.router.navigate(['/cases', this.caseId]);
  }

  onStageTabChange(tab: RevisionStageTab): void {
    this.stageTab = tab;
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { stageTab: tab },
      queryParamsHandling: 'merge'
    });
  }
}
