import { CaseScoreSheetItem, CaseScoreSheetSection } from '../../services/cases.service';

/** 作業頁的作答狀態：只放有作答的題目（UI-012 §5.3）。 */
export interface AnswerState {
  itemId: string;
  answerValue: string;
}

const RANGE_PATTERN = /^\d+(\.\d{1,2})?$/;

export function allItems(sections: readonly CaseScoreSheetSection[]): CaseScoreSheetItem[] {
  return sections.reduce<CaseScoreSheetItem[]>((items, section) => items.concat(section.items), []);
}

/** 把一題的作答寫進狀態；value 是 null 或空白時拿掉這一題（沒有作答的題目不送出）。 */
export function withAnswer(answers: readonly AnswerState[], itemId: string, value: string | null): AnswerState[] {
  const rest = answers.filter(answer => answer.itemId !== itemId);
  if (value === null || value.trim() === '') {
    return rest;
  }
  const index = answers.findIndex(answer => answer.itemId === itemId);
  const next = { itemId, answerValue: value.trim() };
  if (index < 0) {
    return [...rest, next];
  }
  return answers.map(answer => (answer.itemId === itemId ? next : answer));
}

/**
 * 與後端的檢查相同（RC-INV-07，D-085）：BOOLEAN 是 true 或 false；
 * RANGE 是 0 到滿分之間的數字，最多兩位小數；FIXED 的內容不檢查。
 */
export function isValidAnswer(item: CaseScoreSheetItem, value: string): boolean {
  switch (item.scoreType) {
    case 'BOOLEAN':
      return value === 'true' || value === 'false';
    case 'RANGE':
      return RANGE_PATTERN.test(value) && Number(value) <= item.maxScore;
    default:
      return true;
  }
}

/** 作答不合法的題目。不在評分表上的作答不算（後端會擋，畫面上也沒有地方可以改）。 */
export function invalidItemIds(sections: readonly CaseScoreSheetSection[], answers: readonly AnswerState[]): string[] {
  const byId = new Map(allItems(sections).map(item => [item.itemId, item] as const));
  return answers
    .filter(answer => {
      const item = byId.get(answer.itemId);
      return !!item && !isValidAnswer(item, answer.answerValue);
    })
    .map(answer => answer.itemId);
}

/** 還沒有作答的必答題（後端只檢查 ALWAYS_REQUIRED，條件必答由醫師自己判斷）。 */
export function missingRequiredItemIds(sections: readonly CaseScoreSheetSection[], answers: readonly AnswerState[]): string[] {
  const answered = new Set(answers.map(answer => answer.itemId));
  return allItems(sections)
    .filter(item => item.requiredRule === 'ALWAYS_REQUIRED' && !answered.has(item.itemId))
    .map(item => item.itemId);
}