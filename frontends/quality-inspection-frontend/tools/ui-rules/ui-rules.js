'use strict';
// 頁面行為的規則（specs-ui/，D-141）：讀 rules.yaml、檢查格式、產生前端測試用的 TypeScript。
const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

class UiRulesError extends Error {}

const TOP_KEYS = ['spec_version', 'kind', 'page', 'component', 'sources', 'rules', 'examples'];

/** 讀一份 rules.yaml 並檢查格式；不合格丟 UiRulesError。 */
function parseRules(text, where) {
  const doc = yaml.safeLoad(text);
  const fail = message => { throw new UiRulesError(`${where}：${message}`); };
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) fail('最上層必須是對應表');
  for (const key of Object.keys(doc)) if (!TOP_KEYS.includes(key)) fail(`不認得的欄位 ${key}`);
  for (const key of TOP_KEYS) if (!(key in doc)) fail(`缺少欄位 ${key}`);
  if (doc.spec_version !== 1) fail('spec_version 必須是 1');
  if (doc.kind !== 'ui-rules') fail('kind 必須是 ui-rules');
  if (!Array.isArray(doc.rules) || doc.rules.length === 0) fail('rules 必須是非空的清單');
  const ids = new Set();
  for (const rule of doc.rules) {
    if (!rule || typeof rule.id !== 'string' || typeof rule.text !== 'string') fail('每條規則要有 id 與 text');
    for (const key of Object.keys(rule)) if (!['id', 'text', 'source'].includes(key)) fail(`規則 ${rule.id} 有不認得的欄位 ${key}`);
    if (ids.has(rule.id)) fail(`規則 ${rule.id} 重複`);
    ids.add(rule.id);
  }
  const ex = doc.examples;
  if (!ex || !Array.isArray(ex.columns) || !Array.isArray(ex.rows) || ex.rows.length === 0) fail('examples 要有 columns 與非空的 rows');
  for (const key of Object.keys(ex)) if (!['columns', 'rows'].includes(key)) fail(`examples 有不認得的欄位 ${key}`);
  ex.rows.forEach((row, i) => {
    if (!Array.isArray(row) || row.length !== ex.columns.length) fail(`rows[${i}] 的長度與 columns 不同`);
  });
  return {
    page: doc.page,
    component: doc.component,
    rules: doc.rules.map(r => ({ id: r.id, text: r.text })),
    rows: ex.rows.map(row => Object.fromEntries(ex.columns.map((c, j) => [c, row[j] === undefined ? null : row[j]])))
  };
}

/** specs-ui/ 底下每一頁的規則，依目錄名稱排序。 */
function loadAll(specsUiDir) {
  if (!fs.existsSync(specsUiDir)) return {};
  const out = {};
  for (const name of fs.readdirSync(specsUiDir).sort()) {
    const file = path.join(specsUiDir, name, 'rules.yaml');
    if (fs.existsSync(file)) out[name] = parseRules(fs.readFileSync(file, 'utf8'), path.relative(process.cwd(), file));
  }
  return out;
}

function generate(all) {
  return '// 由 tools/ui-rules/generate.js 從 specs-ui/ 產生（D-141）。不要手改；改規則請改 specs-ui/ 再重新產生。\n'
    + '/* eslint-disable */\n'
    + `export const UI_RULES = ${JSON.stringify(all, null, 2)} as const;\n`;
}

module.exports = { UiRulesError, parseRules, loadAll, generate };
