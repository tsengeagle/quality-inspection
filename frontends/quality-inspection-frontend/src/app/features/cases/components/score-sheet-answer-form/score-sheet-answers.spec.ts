import { CaseScoreSheetItem, CaseScoreSheetSection } from '../../services/cases.service';
import { invalidItemIds, isValidAnswer, missingRequiredItemIds, withAnswer } from './score-sheet-answers';

function item(itemId: string, overrides: Partial<CaseScoreSheetItem> = {}): CaseScoreSheetItem {
  return {
    itemId, code: itemId, title: itemId, scoreType: 'RANGE', maxScore: 20, weight: 1,
    requiredRule: 'OPTIONAL', conditionExpression: null, ...overrides
  };
}

function sections(...items: CaseScoreSheetItem[]): CaseScoreSheetSection[] {
  return [{ sectionId: 'S1', title: 'S1', items }];
}

describe('score sheet answers', () => {
  describe('withAnswer', () => {
    it('adds an answer for an unanswered item', () => {
      expect(withAnswer([], 'I1', '5')).toEqual([{ itemId: 'I1', answerValue: '5' }]);
    });

    it('replaces an existing answer in place', () => {
      const answers = [{ itemId: 'I1', answerValue: '5' }, { itemId: 'I2', answerValue: '7' }];
      expect(withAnswer(answers, 'I1', '9')).toEqual([{ itemId: 'I1', answerValue: '9' }, { itemId: 'I2', answerValue: '7' }]);
    });

    it('removes the answer when the value is null or blank', () => {
      const answers = [{ itemId: 'I1', answerValue: '5' }];
      expect(withAnswer(answers, 'I1', null)).toEqual([]);
      expect(withAnswer(answers, 'I1', '  ')).toEqual([]);
    });
  });

  // 與後端的 RC-INV-07 相同
  describe('isValidAnswer', () => {
    it('accepts only true or false for BOOLEAN', () => {
      const bool = item('I1', { scoreType: 'BOOLEAN' });
      expect(isValidAnswer(bool, 'true')).toBeTrue();
      expect(isValidAnswer(bool, 'false')).toBeTrue();
      expect(isValidAnswer(bool, 'Y')).toBeFalse();
    });

    it('accepts 0 to maxScore with at most two decimals for RANGE', () => {
      const range = item('I1', { maxScore: 20 });
      expect(isValidAnswer(range, '0')).toBeTrue();
      expect(isValidAnswer(range, '20')).toBeTrue();
      expect(isValidAnswer(range, '12.25')).toBeTrue();
      expect(isValidAnswer(range, '20.01')).toBeFalse();
      expect(isValidAnswer(range, '-1')).toBeFalse();
      expect(isValidAnswer(range, '1.234')).toBeFalse();
      expect(isValidAnswer(range, 'abc')).toBeFalse();
    });

    it('does not check the content of a FIXED answer', () => {
      expect(isValidAnswer(item('I1', { scoreType: 'FIXED' }), 'anything')).toBeTrue();
    });
  });

  it('lists the items with an invalid answer and ignores answers that are not on the sheet', () => {
    const sheet = sections(item('I1'), item('I2'));
    const answers = [{ itemId: 'I1', answerValue: '99' }, { itemId: 'I2', answerValue: '3' }, { itemId: 'GONE', answerValue: 'x' }];
    expect(invalidItemIds(sheet, answers)).toEqual(['I1']);
  });

  it('lists only the unanswered ALWAYS_REQUIRED items as missing', () => {
    const sheet = sections(
      item('I1', { requiredRule: 'ALWAYS_REQUIRED' }),
      item('I2', { requiredRule: 'ALWAYS_REQUIRED' }),
      item('I3', { requiredRule: 'CONDITIONAL', conditionExpression: 'inpatient' }),
      item('I4')
    );
    expect(missingRequiredItemIds(sheet, [{ itemId: 'I2', answerValue: '1' }])).toEqual(['I1']);
  });
});