'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { UiRulesError, parseRules } = require('./ui-rules');

const GOOD = `spec_version: 1
kind: ui-rules
page: UI-009
component: x
sources: []
rules:
  - { id: R-01, text: t }
examples:
  columns: [a, b]
  rows:
    - [1, null]
`;

test('parses rules and turns rows into objects', () => {
  const parsed = parseRules(GOOD, 'f');
  assert.deepStrictEqual(parsed.rows, [{ a: 1, b: null }]);
  assert.deepStrictEqual(parsed.rules, [{ id: 'R-01', text: 't' }]);
});

for (const [name, text, message] of [
  ['unknown top-level field', GOOD + 'extra: 1\n', '不認得的欄位 extra'],
  ['wrong kind', GOOD.replace('kind: ui-rules', 'kind: rules'), 'kind 必須是 ui-rules'],
  ['row of the wrong length', GOOD.replace('- [1, null]', '- [1]'), 'rows[0] 的長度與 columns 不同'],
  ['duplicate rule', GOOD.replace('  - { id: R-01, text: t }', '  - { id: R-01, text: t }\n  - { id: R-01, text: u }'), '規則 R-01 重複'],
  ['missing examples', GOOD.replace(/examples:[\s\S]*/, ''), '缺少欄位 examples']
]) {
  test(`rejects ${name}`, () => {
    assert.throws(() => parseRules(text, 'f'), err => err instanceof UiRulesError && err.message.includes(message));
  });
}
