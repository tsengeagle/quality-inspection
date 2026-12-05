import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CaseScoreSheetItem } from '../../services/cases.service';
import { ItemAnswerChange, ScoreSheetAnswerFormComponent } from './score-sheet-answer-form.component';

function item(itemId: string, overrides: Partial<CaseScoreSheetItem> = {}): CaseScoreSheetItem {
  return {
    itemId, code: `code-${itemId}`, title: `題目 ${itemId}`, scoreType: 'RANGE', maxScore: 20, weight: 0.5,
    requiredRule: 'OPTIONAL', conditionExpression: null, ...overrides
  };
}

// UI-012 §5.3、UI-013 §5.4（D-101）
describe('ScoreSheetAnswerFormComponent', () => {
  let fixture: ComponentFixture<ScoreSheetAnswerFormComponent>;
  let component: ScoreSheetAnswerFormComponent;
  let changes: ItemAnswerChange[];

  beforeEach(async () => {
    await TestBed.configureTestingModule({ declarations: [ScoreSheetAnswerFormComponent] }).compileComponents();
    fixture = TestBed.createComponent(ScoreSheetAnswerFormComponent);
    component = fixture.componentInstance;
    component.testIdPrefix = 'review';
    changes = [];
    component.answerChange.subscribe(change => changes.push(change));
  });

  function render(items: CaseScoreSheetItem[], answers: { itemId: string; answerValue: string }[] = []): void {
    component.sections = [{ sectionId: 'S1', title: '病歷品質', items }];
    component.answers = answers;
    fixture.detectChanges();
  }

  function el<T extends HTMLElement>(testId: string): T | null {
    return (fixture.nativeElement as HTMLElement).querySelector(`[data-testid="${testId}"]`);
  }

  it('shows the section title and each item with its title, code, max score and weight', () => {
    render([item('I1')]);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('病歷品質');
    expect(text).toContain('題目 I1');
    expect(text).toContain('code-I1');
    expect(text).toContain('滿分 20');
    expect(text).toContain('權重 0.5');
  });

  it('marks ALWAYS_REQUIRED items and shows the condition of CONDITIONAL items', () => {
    render([
      item('I1', { requiredRule: 'ALWAYS_REQUIRED' }),
      item('I2', { requiredRule: 'CONDITIONAL', conditionExpression: 'inpatient' }),
      item('I3')
    ]);

    expect(el('review-item-I1-required')).not.toBeNull();
    expect(el('review-item-I2-condition')?.textContent).toContain('inpatient');
    expect(el('review-item-I3-required')).toBeNull();
    expect(el('review-item-I3-condition')).toBeNull();
  });

  it('emits true, false and null for a BOOLEAN item', () => {
    render([item('I1', { scoreType: 'BOOLEAN' })], [{ itemId: 'I1', answerValue: 'true' }]);

    expect(el<HTMLInputElement>('review-item-I1-true')?.checked).toBeTrue();
    el<HTMLInputElement>('review-item-I1-false')?.dispatchEvent(new Event('change'));
    el<HTMLButtonElement>('review-item-I1-clear')?.click();

    expect(changes).toEqual([{ itemId: 'I1', value: 'false' }, { itemId: 'I1', value: null }]);
  });

  it('emits the typed number for a RANGE item and shows the saved value', () => {
    render([item('I1')], [{ itemId: 'I1', answerValue: '12.5' }]);

    const input = el<HTMLInputElement>('review-item-I1-input') as HTMLInputElement;
    expect(input.value).toBe('12.5');
    input.value = '15';
    input.dispatchEvent(new Event('input'));

    expect(changes).toEqual([{ itemId: 'I1', value: '15' }]);
  });

  it('flags a RANGE answer above the max score', () => {
    render([item('I1')], [{ itemId: 'I1', answerValue: '21' }]);

    expect(el('review-item-I1-error')).not.toBeNull();
  });

  it('answers a FIXED item with its max score when ticked and removes the answer when unticked', () => {
    render([item('I1', { scoreType: 'FIXED' })]);

    const box = el<HTMLInputElement>('review-item-I1-input') as HTMLInputElement;
    expect(box.checked).toBeFalse();
    box.checked = true;
    box.dispatchEvent(new Event('change'));
    box.checked = false;
    box.dispatchEvent(new Event('change'));

    expect(changes).toEqual([{ itemId: 'I1', value: '20' }, { itemId: 'I1', value: null }]);
  });

  it('shows a FIXED item as ticked whatever the saved content is', () => {
    render([item('I1', { scoreType: 'FIXED' })], [{ itemId: 'I1', answerValue: 'Y' }]);

    expect(el<HTMLInputElement>('review-item-I1-input')?.checked).toBeTrue();
  });

  it('disables every control when disabled', () => {
    component.disabled = true;
    render([item('I1', { scoreType: 'BOOLEAN' }), item('I2'), item('I3', { scoreType: 'FIXED' })]);

    const controls = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('input, button')) as (HTMLInputElement | HTMLButtonElement)[];
    expect(controls.length).toBe(5);
    expect(controls.every(control => control.disabled)).toBeTrue();
  });

  // UI-010 §4.5.1：案件詳情頁的作答內容區顯示每一題的得分；作業頁不給 itemScores，不顯示。
  it('shows the derived score of each answered item when item scores are given', () => {
    component.itemScores = [{ itemId: 'I1', derivedScore: 12.5 }, { itemId: 'I2', derivedScore: 0 }, { itemId: 'I3', derivedScore: null }];
    render([item('I1'), item('I2'), item('I3'), item('I4')]);

    expect(el('review-item-I1-score')?.textContent?.trim()).toBe('得分 12.5');
    expect(el('review-item-I2-score')?.textContent?.trim()).toBe('得分 0');
    expect(el('review-item-I3-score')).toBeNull();
    expect(el('review-item-I4-score')).toBeNull();
  });

  it('shows no derived score when item scores are not given', () => {
    render([item('I1')], [{ itemId: 'I1', answerValue: '10' }]);

    expect(el('review-item-I1-score')).toBeNull();
  });

  it('says so when the score type is not supported', () => {
    render([item('I1', { scoreType: 'OBJECT' })]);

    expect(el('review-item-I1-unsupported')?.textContent).toContain('OBJECT');
  });
});