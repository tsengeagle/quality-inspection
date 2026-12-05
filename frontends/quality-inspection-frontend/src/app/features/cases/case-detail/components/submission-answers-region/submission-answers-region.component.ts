import { Component, Input } from '@angular/core';

import { formatTaipeiDateTime } from '@shared/time/taipei-time';
import { AnswerState } from '../../../components/score-sheet-answer-form/score-sheet-answers';
import { CaseScoreSheetSection, SubmissionDetailViewModel } from '../../../services/cases.service';

/** 一個階段目前有效的提交的載入狀態。NONE：這個階段沒有有效的提交。 */
export type SubmissionAnswersState =
  | { status: 'NONE' }
  | { status: 'LOADING' }
  | { status: 'FAILED' }
  | { status: 'LOADED'; detail: SubmissionDetailViewModel };

export type ScoreSheetLoadState = 'LOADING' | 'LOADED' | 'FAILED';

/**
 * 作答內容區（UI-010 §4.5.1）：管理者與稽核在案件詳情頁看一個階段目前有效的提交。
 * 只呈現；要不要顯示、讀哪一筆由頁面決定。
 */
@Component({
  selector: 'app-submission-answers-region',
  template: `
    <section class="submission-answers" [attr.data-testid]="testIdPrefix" [attr.aria-label]="title">
      <h3 class="section-title">{{ title }}</h3>

      <span *ngIf="state.status === 'NONE'" class="empty-hint" [attr.data-testid]="testIdPrefix + '-none'">尚未提交。</span>
      <span *ngIf="state.status === 'LOADING'" class="empty-hint" [attr.data-testid]="testIdPrefix + '-loading'">載入中…</span>
      <span *ngIf="state.status === 'FAILED'" class="load-failed" [attr.data-testid]="testIdPrefix + '-failed'">
        作答內容載入失敗，請重新整理頁面。
      </span>

      <ng-container *ngIf="state.status === 'LOADED'">
        <dl class="submission-facts">
          <dt>版次</dt>
          <dd [attr.data-testid]="testIdPrefix + '-revision'">第 {{ state.detail.revisionNo }} 版</dd>
          <dt>提交者</dt>
          <dd [attr.data-testid]="testIdPrefix + '-reviewer'">{{ state.detail.reviewerId }}</dd>
          <dt>提交時間（台北時間）</dt>
          <dd [attr.data-testid]="testIdPrefix + '-submitted-at'">{{ displayTime(state.detail.submittedAt, '—') }}</dd>
          <dt>總分</dt>
          <dd [attr.data-testid]="testIdPrefix + '-total-score'">{{ state.detail.totalScore ?? '—' }}</dd>
          <dt>評語</dt>
          <dd class="submission-comment" [attr.data-testid]="testIdPrefix + '-comment'">{{ state.detail.comment || '—' }}</dd>
        </dl>

        <span *ngIf="scoreSheetState === 'LOADING'" class="empty-hint">題目載入中…</span>
        <span *ngIf="scoreSheetState === 'FAILED'" class="load-failed" [attr.data-testid]="testIdPrefix + '-score-sheet-failed'">
          題目載入失敗，無法顯示逐題作答。
        </span>
        <app-score-sheet-answer-form
          *ngIf="scoreSheetState === 'LOADED'"
          [testIdPrefix]="testIdPrefix"
          [sections]="sections"
          [answers]="answersOf(state.detail)"
          [itemScores]="state.detail.answers"
          [disabled]="true">
        </app-score-sheet-answer-form>
      </ng-container>
    </section>
  `,
  styles: [`
    .submission-answers { padding: 16px; border-bottom: 1px solid #e0e0e0; }
    .section-title { font-size: 14px; font-weight: 600; margin: 0 0 8px; }
    .empty-hint { font-size: 13px; color: #999; }
    .load-failed { font-size: 13px; color: #b3261e; }
    .submission-facts { display: grid; grid-template-columns: max-content 1fr; gap: 4px 16px; margin: 0 0 12px; font-size: 14px; }
    .submission-facts dt { color: #666; }
    .submission-facts dd { margin: 0; color: #333; }
    .submission-comment { white-space: pre-wrap; }
  `]
})
export class SubmissionAnswersRegionComponent {
  @Input() title = '';
  /** data-testid 的字首，例如 case-detail-initial-answers。 */
  @Input() testIdPrefix = 'submission-answers';
  @Input() state: SubmissionAnswersState = { status: 'NONE' };
  @Input() sections: CaseScoreSheetSection[] = [];
  @Input() scoreSheetState: ScoreSheetLoadState = 'LOADING';

  readonly displayTime = formatTaipeiDateTime;

  answersOf(detail: SubmissionDetailViewModel): AnswerState[] {
    return detail.answers.map(answer => ({ itemId: answer.itemId, answerValue: answer.answerValue }));
  }
}
