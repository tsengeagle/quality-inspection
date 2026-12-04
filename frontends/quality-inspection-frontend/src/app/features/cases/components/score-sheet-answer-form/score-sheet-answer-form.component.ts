import { Component, EventEmitter, Input, Output } from '@angular/core';

import { CaseScoreSheetItem, CaseScoreSheetSection } from '../../services/cases.service';
import { AnswerState, isValidAnswer } from './score-sheet-answers';

export interface ItemAnswerChange {
  itemId: string;
  /** null 表示拿掉這一題的作答。 */
  value: string | null;
}

/**
 * 評分表作答區（UI-012 §5.3、UI-013 §5.4，D-101）。
 * 題目來自 GET /review-cases/{caseId}/score-sheet；本元件只呈現與回報作答，不計分、不存狀態。
 */
@Component({
  selector: 'app-score-sheet-answer-form',
  templateUrl: './score-sheet-answer-form.component.html',
  styleUrls: ['./score-sheet-answer-form.component.scss']
})
export class ScoreSheetAnswerFormComponent {
  @Input() sections: CaseScoreSheetSection[] = [];
  @Input() answers: AnswerState[] = [];
  @Input() disabled = false;
  /** data-testid 的字首，例如 initial-review。 */
  @Input() testIdPrefix = 'review';
  @Output() answerChange = new EventEmitter<ItemAnswerChange>();

  valueOf(item: CaseScoreSheetItem): string {
    return this.answers.find(answer => answer.itemId === item.itemId)?.answerValue ?? '';
  }

  isAnswered(item: CaseScoreSheetItem): boolean {
    return this.valueOf(item) !== '';
  }

  isInvalid(item: CaseScoreSheetItem): boolean {
    const value = this.valueOf(item);
    return value !== '' && !isValidAnswer(item, value);
  }

  isKnownType(item: CaseScoreSheetItem): boolean {
    return ['BOOLEAN', 'RANGE', 'FIXED'].includes(item.scoreType);
  }

  onValue(item: CaseScoreSheetItem, value: string | null): void {
    this.answerChange.emit({ itemId: item.itemId, value });
  }

  /** FIXED：作答就得滿分，內容後端不檢查；勾選時送滿分的數字，取消時不送這一題。 */
  onFixedToggle(item: CaseScoreSheetItem, checked: boolean): void {
    this.onValue(item, checked ? String(item.maxScore) : null);
  }

  testId(item: CaseScoreSheetItem, suffix: string): string {
    return `${this.testIdPrefix}-item-${item.itemId}-${suffix}`;
  }

  trackBySection(_: number, section: CaseScoreSheetSection): string {
    return section.sectionId;
  }

  trackByItem(_: number, item: CaseScoreSheetItem): string {
    return item.itemId;
  }
}