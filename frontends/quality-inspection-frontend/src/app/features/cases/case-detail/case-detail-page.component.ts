import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import {
  CasesService,
  CaseDetailViewModel,
  CaseMetadataViewModel,
  CaseScoreSheetSection,
  isCaseMetadata
} from '../services/cases.service';
import {
  ScoreSheetLoadState,
  SubmissionAnswersState
} from './components/submission-answers-region/submission-answers-region.component';

import { ActorContextService } from '@core/actor-context/actor-context.service';
import { CanonicalActorRole } from '@core/actor-context/actor-context.model';
import { formatTaipeiDateTime } from '@shared/time/taipei-time';
import { dueAtText } from '../models/case-due-date';
import { CaseLoadError, caseLoadErrorLabel, classifyCaseLoadError } from '../models/case-load-error';

/** C-03 CaseDetailPage mode 列舉 */
export type CaseDetailMode =
  | 'FULL_CONTROL_CENTER'
  | 'METADATA_CONTROL_CENTER'
  | 'ROLE_LIMITED'
  | 'READONLY_TERMINAL';

/** C-03 — UI-010 CaseDetailPageComponent
 *  A2 control center — 案件生命週期控制中心。
 *  4-mode: FULL_CONTROL_CENTER / METADATA_CONTROL_CENTER / ROLE_LIMITED / READONLY_TERMINAL
 *  Mode 由 container 計算（role + caseState + ownership + projectionType），絕不從 URL 讀取。 */
@Component({
  selector: 'app-case-detail-page',
  templateUrl: './case-detail-page.component.html',
  styleUrls: ['./case-detail-page.component.scss']
})
export class CaseDetailPageComponent implements OnInit {

  caseId = '';
  caseDetail: CaseDetailViewModel | null = null;

  /** SYSTEM_ADMIN 的七欄（UI-010 §5.5）。有值時 caseDetail 是 null。 */
  caseMetadata: CaseMetadataViewModel | null = null;

  readonly displayTime = formatTaipeiDateTime;

  /** 載入失敗的種類（UI-010 §9.2、§9.3）；有值時不顯示任何摘要區 */
  loadError: CaseLoadError | null = null;

  /** 作答內容區（UI-010 §4.5.1）：初審、複審各自目前有效的那一版 */
  initialAnswers: SubmissionAnswersState = { status: 'NONE' };
  rereviewAnswers: SubmissionAnswersState = { status: 'NONE' };
  answerSections: CaseScoreSheetSection[] = [];
  answerScoreSheetState: ScoreSheetLoadState = 'LOADING';

  /** 4-mode resolution 結果 */
  mode: CaseDetailMode = 'READONLY_TERMINAL';

  /** C02 banner */
  bannerTone: 'blocked' | 'exception-amber' | 'info' = 'blocked';
  bannerMessage = '';
  showBanner = false;

  /** C03 modeLabel */
  modeLabel = '';

  /** C04 showProjectionNotice */
  showProjectionNotice = false;

  /** READONLY_TERMINAL — 是否為 terminal 狀態 */
  get isTerminal(): boolean {
    return this.mode === 'READONLY_TERMINAL';
  }

  get actorRole(): string {
    return this.caseDetail?.actorRole ?? '';
  }

  get canonicalActorRole(): CanonicalActorRole | null {
    return this.actorContextService.toCanonicalRole(this.caseDetail?.actorRole);
  }

  get caseTitle(): string {
    return '案件詳情';
  }

  /** 頁首與生命週期用的案件狀態：完整形狀的 status，或 metadata 形狀的 caseStatus。 */
  get caseStatus(): string {
    return this.caseDetail?.status ?? this.caseMetadata?.status ?? '';
  }

  /** 截止日（UI-010，D-111 第 4 點）：metadata 形狀與還沒載入時不顯示這一格。 */
  get dueAtText(): string | null {
    return this.caseDetail ? dueAtText(this.caseDetail.dueAt) : null;
  }

  get stageLabel(): string {
    return this.loadError ? caseLoadErrorLabel(this.loadError) : this.caseStatus;
  }

  get initialSummary(): string | undefined {
    const initialSubmission = this.caseDetail?.submissions.find(item => item.stage === 'INITIAL');

    if (!initialSubmission) {
      return undefined;
    }

    return `第 ${initialSubmission.revisionNo} 版 / ${initialSubmission.status}`;
  }

  get rereviewSummary(): string | undefined {
    const latestRereview = this.caseDetail?.submissions.find(item => item.submissionId === this.caseDetail?.latestRereviewSubmissionId)
      ?? this.caseDetail?.submissions.find(item => item.stage === 'REREVIEW');

    if (!latestRereview) {
      if (this.caseDetail?.finalScore != null) {
        return `FINAL / ${this.caseDetail.finalScore}`;
      }
      return undefined;
    }

    return `第 ${latestRereview.revisionNo} 版 / ${latestRereview.status}`;
  }

  get showInitialSummary(): boolean {
    if (this.mode === 'METADATA_CONTROL_CENTER') {
      return false;
    }

    if (this.mode === 'ROLE_LIMITED') {
      return this.canonicalActorRole === 'REVIEWER' || this.canonicalActorRole === 'REREVIEWER';
    }

    return true;
  }

  get showRereviewSummary(): boolean {
    // UI-010 §5.5：七欄沒有任何提交的資訊，metadata 模式不顯示摘要區
    if (this.mode === 'METADATA_CONTROL_CENTER') {
      return false;
    }

    if (this.mode === 'ROLE_LIMITED') {
      return this.canonicalActorRole === 'REREVIEWER';
    }

    return true;
  }

  /**
   * 作答內容區只給管理者與稽核（UI-010 §4.5.1），以後端回的 actorRole 判斷。
   * 醫師在作業頁看自己的內容；複審醫師不能看初審的內容（D-033）；metadata 形狀沒有 caseDetail。
   */
  get showSubmissionAnswers(): boolean {
    const role = this.canonicalActorRole;
    return !!this.caseDetail && (role === 'HOSPITAL_MANAGER' || role === 'AUDITOR');
  }

  get showLifecycleProgress(): boolean {
    return true;
  }

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private casesService: CasesService,
    private actorContextService: ActorContextService
  ) {}

  ngOnInit(): void {
    this.caseId = this.route.snapshot.paramMap.get('caseId') ?? '';
    this.casesService.getCaseDetailOrMetadata(this.caseId).subscribe({
      next: detail => {
        this.loadError = null;
        if (isCaseMetadata(detail)) {
          this.caseDetail = null;
          this.caseMetadata = detail;
          this.mode = 'METADATA_CONTROL_CENTER';
          this._applyMode();
          return;
        }
        this.caseMetadata = null;
        this.caseDetail = detail;
        this._resolveMode();
        this._loadSubmissionAnswers(detail);
      },
      error: (error: unknown) => this._applyLoadError(classifyCaseLoadError(error))
    });
  }

  /** 載入失敗：只顯示提示與返回列表的按鈕，不顯示摘要、生命週期與導頁入口。 */
  private _applyLoadError(loadError: CaseLoadError): void {
    this.loadError = loadError;
    this.caseDetail = null;
    this.caseMetadata = null;
    this.modeLabel = '';
    this.showProjectionNotice = false;
    this.showBanner = true;
    this.bannerTone = 'blocked';
    switch (loadError) {
      case 'FORBIDDEN':
        this.bannerMessage = '無權限查看此案件。';
        break;
      case 'NOT_FOUND':
        this.bannerMessage = '案件不存在。';
        break;
      default:
        this.bannerMessage = '案件載入失敗，請重新整理頁面。';
    }
  }

  backToCaseList(): void {
    this.router.navigate(['/cases']);
  }

  /** 讀兩個階段目前有效的提交與題目；沒有任何有效的提交時什麼都不讀。 */
  private _loadSubmissionAnswers(detail: CaseDetailViewModel): void {
    if (!this.showSubmissionAnswers) {
      return;
    }

    const effectiveId = (stage: 'INITIAL' | 'REREVIEW'): string | undefined =>
      detail.submissions.find(item => item.stage === stage && item.isCurrentEffective)?.submissionId;
    const initialId = effectiveId('INITIAL');
    const rereviewId = effectiveId('REREVIEW');

    if (!initialId && !rereviewId) {
      return;
    }

    this.casesService.getCaseScoreSheet(detail.caseId).subscribe({
      next: sheet => {
        this.answerSections = sheet.sections;
        this.answerScoreSheetState = 'LOADED';
      },
      error: () => {
        this.answerSections = [];
        this.answerScoreSheetState = 'FAILED';
      }
    });

    this._loadSubmission(initialId, state => this.initialAnswers = state);
    this._loadSubmission(rereviewId, state => this.rereviewAnswers = state);
  }

  private _loadSubmission(submissionId: string | undefined, apply: (state: SubmissionAnswersState) => void): void {
    if (!submissionId) {
      return;
    }

    apply({ status: 'LOADING' });
    this.casesService.getSubmissionDetail(submissionId).subscribe({
      next: detail => apply({ status: 'LOADED', detail }),
      error: () => apply({ status: 'FAILED' })
    });
  }

  /** 4-mode resolution: role + caseState + ownership + projectionType */
  private _resolveMode(): void {
    const d = this.caseDetail;
    if (!d) {
      this.mode = 'READONLY_TERMINAL';
      this._applyMode();
      return;
    }

    const isTerminalState = ['CLOSED', 'CANCELLED'].includes(d.status);

    // metadata 模式由回應的形狀決定（ngOnInit），不在這裡判斷：完整形狀的 projectionType 一律是 FULL
    if (isTerminalState) {
      this.mode = 'READONLY_TERMINAL';
    } else if (this.actorContextService.isManagementRole(d.actorRole)) {
      this.mode = 'FULL_CONTROL_CENTER';
    } else if (d.isOwner || this.canonicalActorRole === 'AUDITOR') {
      this.mode = 'ROLE_LIMITED';
    } else {
      this.mode = 'READONLY_TERMINAL';
    }

    this._applyMode();
  }

  private _applyMode(): void {
    switch (this.mode) {
      case 'FULL_CONTROL_CENTER':
        this.modeLabel = '控制中心';
        this.showBanner = false;
        this.showProjectionNotice = false;
        break;
      case 'METADATA_CONTROL_CENTER':
        this.modeLabel = '控制中心（Metadata）';
        this.showBanner = false;
        this.showProjectionNotice = true;
        break;
      case 'ROLE_LIMITED':
        this.modeLabel = '受限檢視';
        this.showBanner = false;
        this.showProjectionNotice = false;
        break;
      case 'READONLY_TERMINAL':
        this.modeLabel = '唯讀（已結案/取消）';
        this.showBanner = true;
        this.bannerTone = 'blocked';
        this.bannerMessage = '此案件已進入終止狀態，無法執行命令。';
        this.showProjectionNotice = false;
        break;
    }
  }

  /** C08 navigate action */
  navigateTo(subPath: string): void {
    this.router.navigate(['/cases', this.caseId, subPath]);
  }
}

