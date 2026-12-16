import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize, Observable } from 'rxjs';
import { formatTaipeiDateTime, fromTaipeiDateTimeLocalInput, toTaipeiDateTimeLocalInput } from '@shared/time/taipei-time';

import { CaseLoadError, caseLoadErrorLabel, classifyCaseLoadError } from '../models/case-load-error';
import {
  AssignmentCandidateViewModel,
  AssignmentContextViewModel,
  AssignRereviewerPayload,
  AssignReviewerPayload,
  CasesService,
  CommandResultViewModel
} from '../services/cases.service';
import {
  AssignmentAction,
  AssignmentBlockedReason,
  AssignmentCandidateBlockedReason
} from '../../../contract/http-contract.generated';

export type CaseAssignmentMode =
  | 'ASSIGN_INITIAL'
  | 'REASSIGN_INITIAL'
  | 'MIXED_ASSIGNMENT'
  | 'READONLY_BLOCKED';

/**
 * 不可分派原因的訊息（D-118 第 7 點）。用契約的列舉當鍵：契約多一個值而這裡沒有補，編譯就失敗。
 */
const ASSIGNMENT_BLOCKED_MESSAGES: Record<AssignmentBlockedReason, string> = {
  CASE_ALREADY_CLOSED: '此案件已結案，不能進行分派或改派。',
  CASE_ALREADY_CANCELLED: '此案件已取消，不能進行分派或改派。',
  CASE_NOT_ASSIGNABLE_IN_CURRENT_STATUS: '此案件目前狀態不允許分派或改派。',
  REVIEWER_ASSIGNMENT_MISSING: '此案件的初審指派資料不完整，請聯絡系統管理員。'
};

/** 候選人不可選的原因的訊息（D-118 第 7 點），同樣用契約的列舉當鍵。 */
const CANDIDATE_BLOCKED_MESSAGES: Record<AssignmentCandidateBlockedReason, string> = {
  CANDIDATE_INACTIVE: '此候選人目前未啟用，不能指派。',
  INITIAL_ASSIGNMENT_NOT_ALLOWED: '此案件目前不能指派或改派初審醫師。',
  REREVIEW_ASSIGNMENT_NOT_ALLOWED: '此案件目前不能指派或改派複審醫師。',
  REREVIEWER_SAME_AS_REVIEWER: '複審醫師不可與目前初審醫師相同。',
  REREVIEWER_HAS_READ_INITIAL: '此候選人已讀過此案件的初審內容，不能擔任複審醫師。'
};

export interface CaseAssignmentContext {
  caseId: string;
  caseTitle: string;
  projectName?: string;
  status: string;
  stageLabel: string;
  sourceCaseKey?: string;
  allowedActions: AssignmentAction[];
  /** 後端說的不可分派原因。載入失敗不放在這裡，看 loadError（D-118 第 6 點）。 */
  blockedReason: AssignmentBlockedReason | null;
  blocked: boolean;
  reviewerName?: string;
  rereviewerName?: string;
  reviewerAssignedAt?: string;
  rereviewerAssignedAt?: string;
  reviewerDueAt?: string;
  rereviewerDueAt?: string;
  effectiveDueAt?: string;
}


@Component({
  selector: 'app-case-assignment-page',
  templateUrl: './case-assignment-page.component.html',
  styleUrls: ['./case-assignment-page.component.scss']
})
export class CaseAssignmentPageComponent implements OnInit {
  caseId = '';
  context: CaseAssignmentContext = this.createDefaultContext('');
  mode: CaseAssignmentMode = 'ASSIGN_INITIAL';
  modeLabel = '待初審指派';
  bannerMessage = '';
  /** 進頁面時分派資料載入失敗的種類；有值時只顯示提示與返回的按鈕 */
  loadError: CaseLoadError | null = null;
  /** 分派脈絡回來了（成功或失敗）。回來之前只顯示頁首與「返回案件詳情」（D-179 第 2 點）。 */
  loaded = false;
  /** 候選人清單讀取成功過。「沒有候選人」只在讀取成功而且零筆時顯示（D-179 第 5 點）。 */
  reviewerCandidatesLoaded = false;
  rereviewerCandidatesLoaded = false;
  /** 候選人讀取失敗（D-181 第 6 點，UI011-PAGE-10）。和「沒有候選人」是兩回事。 */
  reviewerCandidatesFailed = false;
  rereviewerCandidatesFailed = false;
  commandPending = false;
  loading = false;
  reviewerLoading = false;
  rereviewerLoading = false;
  commandFeedbackMessage = '';
  commandFeedbackTone: 'info' | 'blocked' = 'info';
  reviewerKeyword = '';
  rereviewerKeyword = '';
  reviewerCandidates: AssignmentCandidateViewModel[] = [];
  rereviewerCandidates: AssignmentCandidateViewModel[] = [];
  selectedReviewerId: string | null = null;
  selectedRereviewerId: string | null = null;
  /** 畫面上的時間固定以 Asia/Taipei 顯示（D-075 第 5 點）。 */
  readonly displayTime = formatTaipeiDateTime;

  reviewerDueAtInput = '';
  rereviewerDueAtInput = '';
  private assignmentContext?: AssignmentContextViewModel;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly casesService: CasesService
  ) {}

  ngOnInit(): void {
    this.caseId = this.route.snapshot.paramMap.get('caseId') ?? 'CASE-WAVE5';
    this.loadAssignmentPage();
  }

  applyContext(context: CaseAssignmentContext, assignmentContext?: AssignmentContextViewModel): void {
    this.context = context;
    this.caseId = context.caseId;
    this.assignmentContext = assignmentContext;
    this.resolveMode(context, assignmentContext);
  }

  resolveMode(context: CaseAssignmentContext, assignmentContext?: AssignmentContextViewModel): void {
    const backendMode = assignmentContext?.pageMode;

    if (this.loadError) {
      this.mode = 'READONLY_BLOCKED';
      this.modeLabel = '不可指派';
      this.bannerMessage = this.resolveLoadErrorMessage(this.loadError);
      return;
    }

    if (backendMode === 'READONLY_BLOCKED' || context.blocked || ['CLOSED', 'CANCELLED'].includes(context.status)) {
      this.mode = 'READONLY_BLOCKED';
      this.modeLabel = '不可指派';
      this.bannerMessage = this.resolveBlockedBannerMessage(context.blockedReason);
      return;
    }

    if (backendMode === 'MIXED_ASSIGNMENT') {
      this.mode = 'MIXED_ASSIGNMENT';
      this.modeLabel = '複審指派';
      this.bannerMessage = '';
      return;
    }

    if (backendMode === 'REASSIGN_INITIAL') {
      this.mode = 'REASSIGN_INITIAL';
      this.modeLabel = '初審改派';
      this.bannerMessage = '';
      return;
    }

    this.mode = 'ASSIGN_INITIAL';
    this.modeLabel = '待初審指派';
    this.bannerMessage = '';
  }

  get showBlockedBanner(): boolean {
    return this.loaded && this.mode === 'READONLY_BLOCKED';
  }

  get showCommandFeedback(): boolean {
    return this.commandFeedbackMessage.length > 0;
  }

  /** 模式列、標題與摘要：讀到分派脈絡才顯示；載入中、載入失敗都不顯示（D-179 第 2、3 點）。 */
  get showModeArea(): boolean {
    return this.loaded && !this.loadError;
  }

  get showReviewerSection(): boolean {
    return this.loaded && !this.loadError;
  }

  get showRereviewerSection(): boolean {
    return this.loaded && !this.loadError;
  }

  get showSubmitZone(): boolean {
    return this.loaded && this.mode !== 'READONLY_BLOCKED';
  }

  get showReviewerInputs(): boolean {
    return this.mode !== 'READONLY_BLOCKED' && this.mode !== 'MIXED_ASSIGNMENT' && this.isReviewerActionEnabled;
  }

  get showRereviewerInputs(): boolean {
    return this.mode !== 'READONLY_BLOCKED' && this.mode === 'MIXED_ASSIGNMENT' && this.isRereviewerActionEnabled;
  }

  get statusDisplayLabel(): string {
    // 載入失敗不是案件的狀態，頁首不顯示任何狀態
    return this.loadError || !this.loaded ? '' : this.resolveStatusLabel(this.context.status);
  }

  /** 分派脈絡回來之前頁首不顯示案件的階段（D-179 第 2 點）。 */
  get headerStageLabel(): string {
    return this.loaded ? this.context.stageLabel : '';
  }

  get modeBannerTitle(): string {
    switch (this.mode) {
      case 'REASSIGN_INITIAL':
        return '初審改派';
      case 'MIXED_ASSIGNMENT':
        return '複審指派';
      case 'READONLY_BLOCKED':
        return '指派已封鎖';
      default:
        return '初審指派';
    }
  }

  get modeBannerCopy(): string {
    switch (this.mode) {
      case 'REASSIGN_INITIAL':
        return '此案件已有初審醫師，可重新指定新的初審責任人與截止日。';
      case 'MIXED_ASSIGNMENT':
        return '初審責任人已固定，當前任務是完成複審醫師指派與截止日設定。';
      case 'READONLY_BLOCKED':
        return '此案件目前不可做任何指派或改派，頁面只保留摘要與返回動作。';
      default:
        return '請先完成初審醫師與截止日設定，再讓案件進入待初審流程。';
    }
  }

  get summaryItems(): Array<{ label: string; value: string }> {
    return [
      { label: '專案名稱', value: this.assignmentContext?.projectName ?? '尚未提供' },
      { label: '批次編號', value: this.assignmentContext?.batchId ?? '尚未提供' },
      { label: '來源案件', value: this.assignmentContext?.sourceCaseKey ?? '尚未提供' },
      { label: '院區 / 病歷類型', value: `${this.assignmentContext?.hospitalId ?? '未提供'} / ${this.assignmentContext?.medicalRecordType ?? '未提供'}` },
      { label: '目前狀態', value: this.statusDisplayLabel },
      { label: '目前截止日', value: formatTaipeiDateTime(this.context.effectiveDueAt, '尚未設定') }
    ];
  }

  get reviewerReadonlyHint(): string {
    if (this.mode === 'READONLY_BLOCKED') {
      return '此案件目前只提供初審資訊摘要，不開放指派或改派。';
    }

    if (this.mode === 'MIXED_ASSIGNMENT') {
      return '初審醫師已固定，本頁此階段不再調整初審責任人。';
    }

    return '目前沒有可執行的初審指派動作。';
  }

  get rereviewerReadonlyHint(): string {
    if (this.mode === 'READONLY_BLOCKED') {
      return '此案件目前只提供複審資訊摘要，不開放指派或改派。';
    }

    if (this.mode !== 'MIXED_ASSIGNMENT') {
      return '案件尚未進入複審指派階段，先完成初審流程後再處理。';
    }

    return '目前沒有可執行的複審指派動作。';
  }

  get currentDueDateLabel(): string {
    if (this.context.effectiveDueAt) {
      return `目前截止日：${formatTaipeiDateTime(this.context.effectiveDueAt)}`;
    }

    if (this.mode === 'MIXED_ASSIGNMENT') {
      return '目前未設定複審截止日。';
    }

    return '目前未設定初審截止日。';
  }

  get dueDateInputLabel(): string {
    return this.mode === 'MIXED_ASSIGNMENT' ? '複審截止日' : '初審截止日';
  }

  get activeDueAtInput(): string {
    return this.mode === 'MIXED_ASSIGNMENT' ? this.rereviewerDueAtInput : this.reviewerDueAtInput;
  }

  get reviewerSearchDisabled(): boolean {
    return this.commandPending || this.reviewerLoading || !this.isReviewerActionEnabled;
  }

  get rereviewerSearchDisabled(): boolean {
    return this.commandPending || this.rereviewerLoading || !this.isRereviewerActionEnabled;
  }

  get isReviewerActionEnabled(): boolean {
    return this.hasAllowedAction('ASSIGN_REVIEWER') || this.hasAllowedAction('REASSIGN_REVIEWER');
  }

  get isRereviewerActionEnabled(): boolean {
    return this.hasAllowedAction('ASSIGN_REREVIEWER') || this.hasAllowedAction('REASSIGN_REREVIEWER');
  }

  get primaryActionDisabled(): boolean {
    if (this.commandPending || this.showBlockedBanner) {
      return true;
    }

    if (this.mode === 'MIXED_ASSIGNMENT') {
      return !this.isRereviewerActionEnabled || !this.selectedRereviewerId || !this.hasValidDueAtInput(this.rereviewerDueAtInput);
    }

    return !this.isReviewerActionEnabled || !this.selectedReviewerId || !this.hasValidDueAtInput(this.reviewerDueAtInput);
  }

  get primaryActionLabel(): string {
    if (this.mode === 'MIXED_ASSIGNMENT') {
      return this.hasAllowedAction('REASSIGN_REREVIEWER') ? '提交複審改派' : '提交複審指派';
    }

    return this.hasAllowedAction('REASSIGN_REVIEWER') ? '提交初審改派' : '提交初審指派';
  }

  trackCandidate(_: number, candidate: AssignmentCandidateViewModel): string {
    return `${candidate.role}:${candidate.userId}`;
  }

  selectReviewerCandidate(candidate: AssignmentCandidateViewModel): void {
    if (!candidate.selectable || !this.isReviewerActionEnabled) {
      return;
    }

    this.selectedReviewerId = candidate.userId;
    this.commandFeedbackMessage = '';
  }

  selectRereviewerCandidate(candidate: AssignmentCandidateViewModel): void {
    if (!candidate.selectable || !this.isRereviewerActionEnabled) {
      return;
    }

    this.selectedRereviewerId = candidate.userId;
    this.commandFeedbackMessage = '';
  }

  onSearchReviewerCandidates(): void {
    this.loadReviewerCandidates();
  }

  onSearchRereviewerCandidates(): void {
    this.loadRereviewerCandidates();
  }

  onDueAtInputChange(value: string): void {
    if (this.mode === 'MIXED_ASSIGNMENT') {
      this.rereviewerDueAtInput = value;
      return;
    }

    this.reviewerDueAtInput = value;
  }

  onPrimaryAction(): void {
    if (this.primaryActionDisabled) {
      return;
    }

    if (this.mode === 'MIXED_ASSIGNMENT') {
      const rereviewerId = this.selectedRereviewerId;
      if (!rereviewerId) {
        this.setCommandFeedback('請先選擇複審醫師。', 'blocked');
        return;
      }

      const dueAt = this.normalizeDueAtInput(this.rereviewerDueAtInput);
      if (!dueAt) {
        this.setCommandFeedback('請先設定複審截止日。', 'blocked');
        return;
      }

      const payload: AssignRereviewerPayload = {
        rereviewerId,
        dueAt
      };
      this.executeCommand(
        this.hasAllowedAction('REASSIGN_REREVIEWER')
          ? this.casesService.reassignRereviewer(this.caseId, payload)
          : this.casesService.assignRereviewer(this.caseId, payload),
        () => this.hasAllowedAction('REASSIGN_REREVIEWER') ? '複審改派已送出。' : '複審指派已送出。'
      );
      return;
    }

    const reviewerId = this.selectedReviewerId;
    if (!reviewerId) {
      this.setCommandFeedback('請先選擇初審醫師。', 'blocked');
      return;
    }

    const dueAt = this.normalizeDueAtInput(this.reviewerDueAtInput);
    if (!dueAt) {
      this.setCommandFeedback('請先設定初審截止日。', 'blocked');
      return;
    }

    const payload: AssignReviewerPayload = {
      reviewerId,
      dueAt
    };
    this.executeCommand(
      this.hasAllowedAction('REASSIGN_REVIEWER')
        ? this.casesService.reassignReviewer(this.caseId, payload)
        : this.casesService.assignReviewer(this.caseId, payload),
      () => this.hasAllowedAction('REASSIGN_REVIEWER') ? '初審改派已送出。' : '初審指派已送出。'
    );
  }

  onBackToCaseDetail(): void {
    this.router.navigate(['/cases', this.caseId]);
  }

  private createDefaultContext(caseId: string): CaseAssignmentContext {
    return {
      caseId,
      caseTitle: '案件分派頁',
      status: 'SELECTED_PENDING_ASSIGNMENT',
      stageLabel: '待分派',
      allowedActions: [],
      blockedReason: null,
      blocked: false
    };
  }

  private loadAssignmentPage(): void {
    this.loading = true;
    this.casesService.getAssignmentContext(this.caseId)
      .pipe(finalize(() => {
        this.loading = false;
      }))
      .subscribe({
        next: context => {
          this.loaded = true;
          this.applyAssignmentContext(context);
          this.loadReviewerCandidates();
          this.loadRereviewerCandidates();
        },
        error: (error: unknown) => {
          this.loaded = true;
          this.loadError = classifyCaseLoadError(error);
          this.applyContext({
            ...this.createDefaultContext(this.caseId),
            status: '',
            stageLabel: caseLoadErrorLabel(this.loadError),
            blocked: true
          });
        }
      });
  }

  private applyAssignmentContext(context: AssignmentContextViewModel): void {
    this.applyContext({
      caseId: context.caseId,
      caseTitle: context.projectName || '案件分派頁',
      projectName: context.projectName,
      status: context.status,
      stageLabel: this.resolveStageLabel(context.status),
      sourceCaseKey: context.sourceCaseKey,
      allowedActions: context.allowedActions,
      blockedReason: context.blockedReason ?? null,
      blocked: context.blocked,
      reviewerName: context.currentReviewer?.displayName,
      rereviewerName: context.currentRereviewer?.displayName,
      reviewerAssignedAt: context.currentReviewer?.assignedAt,
      rereviewerAssignedAt: context.currentRereviewer?.assignedAt,
      reviewerDueAt: context.reviewerDueAt,
      rereviewerDueAt: context.rereviewerDueAt,
      effectiveDueAt: context.effectiveDueAt
    }, context);

    this.reviewerDueAtInput = this.toDateTimeLocalInput(context.reviewerDueAt ?? context.effectiveDueAt);
    this.rereviewerDueAtInput = this.toDateTimeLocalInput(context.rereviewerDueAt ?? context.effectiveDueAt);
  }

  private loadReviewerCandidates(): void {
    this.reviewerLoading = true;
    this.casesService.getAssignmentCandidates(this.caseId, 'REVIEWER', this.reviewerKeyword)
      .pipe(finalize(() => {
        this.reviewerLoading = false;
      }))
      .subscribe({
        next: candidates => {
          this.reviewerCandidates = candidates;
          this.reviewerCandidatesLoaded = true;
          this.reviewerCandidatesFailed = false;
          // 不替使用者選人；原本選的人不在新清單或變成不可選時清掉（D-179 第 4 點）
          if (!candidates.some(item => item.userId === this.selectedReviewerId && item.selectable)) {
            this.selectedReviewerId = null;
          }
        },
        error: () => {
          this.reviewerCandidates = [];
          this.reviewerCandidatesLoaded = false;
          this.reviewerCandidatesFailed = true;
          this.selectedReviewerId = null;
        }
      });
  }

  private loadRereviewerCandidates(): void {
    this.rereviewerLoading = true;
    this.casesService.getAssignmentCandidates(this.caseId, 'REREVIEWER', this.rereviewerKeyword)
      .pipe(finalize(() => {
        this.rereviewerLoading = false;
      }))
      .subscribe({
        next: candidates => {
          this.rereviewerCandidates = candidates;
          this.rereviewerCandidatesLoaded = true;
          this.rereviewerCandidatesFailed = false;
          // 不替使用者選人；原本選的人不在新清單或變成不可選時清掉（D-179 第 4 點）
          if (!candidates.some(item => item.userId === this.selectedRereviewerId && item.selectable)) {
            this.selectedRereviewerId = null;
          }
        },
        error: () => {
          this.rereviewerCandidates = [];
          this.rereviewerCandidatesLoaded = false;
          this.rereviewerCandidatesFailed = true;
          this.selectedRereviewerId = null;
        }
      });
  }

  private resolveStageLabel(status: string): string {
    switch (status) {
      case 'PENDING_INITIAL_REVIEW':
        return '待初審';
      case 'INITIAL_REVIEW_IN_PROGRESS':
        return '初審進行中';
      case 'INITIAL_REVIEW_COMPLETED':
        return '初審完成';
      case 'PENDING_REREVIEW':
        return '待複審';
      case 'REREVIEW_IN_PROGRESS':
        return '複審進行中';
      case 'CLOSED':
        return '已結案';
      case 'CANCELLED':
        return '已取消';
      default:
        return '待分派';
    }
  }

  private resolveStatusLabel(status: string): string {
    switch (status) {
      case 'SELECTED_PENDING_ASSIGNMENT':
        return '待分派';
      case 'PENDING_INITIAL_REVIEW':
        return '待初審';
      case 'INITIAL_REVIEW_IN_PROGRESS':
        return '初審進行中';
      case 'INITIAL_REVIEW_COMPLETED':
        return '初審完成';
      case 'PENDING_REREVIEW':
        return '待複審';
      case 'REREVIEW_IN_PROGRESS':
        return '複審進行中';
      case 'CLOSED':
        return '已結案';
      case 'CANCELLED':
        return '已取消';
      default:
        return '狀態待確認';
    }
  }

  private resolveLoadErrorMessage(loadError: CaseLoadError): string {
    switch (loadError) {
      case 'FORBIDDEN':
        return '無權限分派此案件。';
      case 'NOT_FOUND':
        return '案件不存在。';
      default:
        return '案件分派資料載入失敗，請稍後重試或返回案件詳情。';
    }
  }

  private resolveBlockedBannerMessage(blockedReason: AssignmentBlockedReason | null): string {
    // 後端標了不可分派卻沒有給原因（例如只靠案件狀態判斷），或執行時送了契約以外的值，用通用的訊息
    return (blockedReason && ASSIGNMENT_BLOCKED_MESSAGES[blockedReason]) || '此案件目前不可進行分派或改派。';
  }

  formatCandidateBlockedReason(blockedReason: AssignmentCandidateBlockedReason | null | undefined): string {
    if (!blockedReason) {
      return '';
    }
    // 執行時送了契約以外的值：給一句話，不把英文代碼顯示在畫面上
    return CANDIDATE_BLOCKED_MESSAGES[blockedReason] ?? '此候選人目前不能指派。';
  }

  private hasAllowedAction(action: AssignmentAction): boolean {
    return this.assignmentContext?.allowedActions.includes(action) ?? false;
  }

  private executeCommand(command$: Observable<CommandResultViewModel>, successMessageFactory: (result: CommandResultViewModel) => string): void {
    this.commandPending = true;
    command$
      .pipe(finalize(() => {
        this.commandPending = false;
      }))
      .subscribe({
        next: result => {
          this.setCommandFeedback(successMessageFactory(result), 'info');
          this.loadAssignmentPage();
        },
        error: () => {
          this.setCommandFeedback('案件分派執行失敗，請確認指派資訊後再試。', 'blocked');
        }
      });
  }

  private setCommandFeedback(message: string, tone: 'info' | 'blocked'): void {
    this.commandFeedbackMessage = message;
    this.commandFeedbackTone = tone;
  }

  private hasValidDueAtInput(value: string): boolean {
    return this.normalizeDueAtInput(value) !== null;
  }

  // D-073 第 4 點、D-075 第 5 點：輸入框是台北時間，送出時加上 +08:00；換算都在 taipei-time。
  private normalizeDueAtInput(value: string): string | null {
    return fromTaipeiDateTimeLocalInput(value);
  }

  private toDateTimeLocalInput(value?: string): string {
    return toTaipeiDateTimeLocalInput(value);
  }
}
