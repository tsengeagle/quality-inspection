'use strict';
// 產生器的測試（D-099 第 2 點）。執行：npm run test:contract
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { ContractError, loadSpecs, generate, shapeType } = require('./contract-types');

const ENVELOPE = {
  success: { success: 'true', data: '$data', meta: 'null', error: 'null' },
  error: { success: 'false', data: 'null', meta: 'null', error: { code: 'text', message: 'text' } }
};

function endpoint(overrides = {}) {
  return { usecase: 'GetThing', method: 'GET', path: '/things/{id}', success: { status: 200, data: { id: 'id' } }, ...overrides };
}

function specs(endpoints, enums = [], more = []) {
  return { envelope: ENVELOPE, aggregates: [{ dir: 'thing', enums, endpoints }, ...more] };
}

function type(shape, enums = []) {
  return shapeType(shape, 'here', new Set(enums), null, '');
}

function rejects(fn, pattern) {
  assert.throws(fn, error => error instanceof ContractError && pattern.test(error.message), `預期被拒絕：${pattern}`);
}

test('純量：id、text 是 string，int、decimal 是 number，boolean 是 boolean', () => {
  assert.equal(type('id'), 'string');
  assert.equal(type('text'), 'string');
  assert.equal(type('int'), 'number');
  assert.equal(type('decimal'), 'number');
  assert.equal(type('boolean'), 'boolean');
});

test('結尾的 ? 是可以為 null，不是選填', () => {
  assert.equal(type('text?'), 'string | null');
  // D-124：時間在 JSON 裡是字串
  assert.equal(type('datetime'), 'string');
  assert.equal(type('datetime?'), 'string | null');
  assert.equal(type({ 'doneAt?': 'datetime' }), '{\n  doneAt: string | null;\n}');
  assert.equal(type({ score: 'decimal?' }), '{\n  score: number | null;\n}');
});

test('字面值 null、true、false', () => {
  assert.equal(type({ a: 'null', b: 'true', c: 'false' }), '{\n  a: null;\n  b: true;\n  c: false;\n}');
});

test('列舉用名稱；不在同目錄 model.yaml 的列舉被拒絕', () => {
  assert.equal(type('enum CaseStatus', ['CaseStatus']), 'CaseStatus');
  assert.equal(type('enum CaseStatus?', ['CaseStatus']), 'CaseStatus | null');
  rejects(() => type('enum Missing', ['CaseStatus']), /列舉 Missing 不在/);
});

test('對應表是封閉物件：每個欄位都是必有的，巢狀照樣展開', () => {
  assert.equal(type({ a: 'id', inner: { b: 'int' } }), '{\n  a: string;\n  inner: {\n    b: number;\n  };\n}');
});

test('只有一個元素的清單是陣列；元素是聯集時加括號', () => {
  assert.equal(type(['text']), 'string[]');
  assert.equal(type(['text?']), '(string | null)[]');
  assert.equal(type([{ id: 'id' }]), '{\n  id: string;\n}[]');
  rejects(() => type([]), /剛好一個元素/);
  rejects(() => type(['id', 'text']), /剛好一個元素/);
});

test('鍵結尾的 ?：欄位名稱不含 ?，值可以是 null', () => {
  assert.equal(type({ 'reviewer?': { userId: 'id' } }), '{\n  reviewer: {\n    userId: string;\n  } | null;\n}');
  assert.equal(type({ 'tags?': ['text'] }), '{\n  tags: string[] | null;\n}');
  assert.equal(type({ 'name?': 'text' }), '{\n  name: string | null;\n}');
});

test('鍵結尾的 ? 不能與純量的 ?、字面值、$data 一起用', () => {
  rejects(() => type({ 'a?': 'text?' }), /不能與/);
  rejects(() => type({ 'a?': 'null' }), /不能與/);
  rejects(() => type({ 'a?': '$data' }), /不能與/);
  rejects(() => type({ 'a?': 'id', a: 'id' }), /寫了兩次/);
});

test('不認得的型別、沒有加引號的字面值被拒絕', () => {
  rejects(() => type('string'), /不認得的型別/);
  rejects(() => type({ a: null }), /要加引號/);
  rejects(() => type({ a: true }), /要加引號/);
  rejects(() => type({ a: 3 }), /要加引號/);
});

test('$data 只能用在共用層的外殼', () => {
  rejects(() => type({ data: '$data' }), /\$data 只能用在共用層/);
  const text = generate(specs([endpoint()]));
  assert.match(text, /export type ApiSuccess<T> = \{\n  success: true;\n  data: T;\n  meta: null;\n  error: null;\n\};/);
  assert.match(text, /export type ApiError = \{\n  success: false;\n  data: null;\n  meta: null;\n  error: \{\n    code: string;\n    message: string;\n  \};\n\};/);
});

test('不是識別字的欄位名稱加引號', () => {
  assert.equal(type({ 'content-type': 'text' }), '{\n  "content-type": string;\n}');
});

test('每個端點一個型別，名稱是 use case 加 Data，並列進端點表', () => {
  const text = generate(specs([endpoint()]));
  assert.match(text, /\/\*\* GET \/things\/\{id\}（GetThing） \*\/\nexport type GetThingData = \{\n  id: string;\n\};/);
  assert.match(text, /"GET \/things\/\{id\}": \{ usecase: 'GetThing'; status: 200; data: GetThingData \};/);
});

test('data 是字面值 null 的端點', () => {
  const text = generate(specs([endpoint({ success: { status: 200, data: 'null' } })]));
  assert.match(text, /export type GetThingData = null;/);
});

test('variants：每一種形狀有自己的名稱，端點的型別是聯集', () => {
  const text = generate(specs([endpoint({ success: { status: 200, variants: [
    { name: 'full', data: { id: 'id', score: 'decimal' } },
    { name: 'metadata-only', data: { id: 'id' }, transition: 'D-001' }
  ] } })]));
  assert.match(text, /export type GetThingFullData = \{\n  id: string;\n  score: number;\n\};/);
  assert.match(text, /export type GetThingMetadataOnlyData = \{\n  id: string;\n\};/);
  assert.match(text, /export type GetThingData = GetThingFullData \| GetThingMetadataOnlyData;/);
  assert.match(text, /variants: \{ full: GetThingFullData; "metadata-only": GetThingMetadataOnlyData \} \};/);
});

test('variants 少於兩項、名稱重複、同時有 data 與 variants 都被拒絕', () => {
  rejects(() => generate(specs([endpoint({ success: { status: 200, variants: [{ name: 'a', data: 'null' }] } })])), /至少兩項/);
  rejects(() => generate(specs([endpoint({ success: { status: 200, variants: [{ name: 'a', data: 'null' }, { name: 'a', data: { id: 'id' } }] } })])), /名稱 a 重複/);
  rejects(() => generate(specs([endpoint({ success: { status: 200, data: 'null', variants: [] } })])), /data 或 variants 其中一個/);
  rejects(() => generate(specs([endpoint({ success: { status: 200 } })])), /data 或 variants 其中一個/);
});

test('transition 不影響型別：過渡中的端點與形狀照常產生', () => {
  const text = generate(specs([endpoint({ success: { status: 200, transition: 'D-101', data: { id: 'id' } } })]));
  assert.match(text, /export type GetThingData = \{\n  id: string;\n\};/);
});

test('列舉產生值的清單與型別；同名而值不同被拒絕，值相同只產生一次', () => {
  const status = { name: 'ThingStatus', values: ['OPEN', 'CLOSED'] };
  const text = generate(specs([endpoint({ success: { status: 200, data: { status: 'enum ThingStatus' } } })], [status],
    [{ dir: 'zzz', enums: [status], endpoints: [] }]));
  assert.equal(text.split('export const THING_STATUS_VALUES = ["OPEN", "CLOSED"] as const;').length, 2);
  assert.match(text, /export type ThingStatus = typeof THING_STATUS_VALUES\[number\];/);
  rejects(() => generate(specs([], [status], [{ dir: 'zzz', enums: [{ name: 'ThingStatus', values: ['OPEN'] }], endpoints: [] }])), /同名但值不同/);
});

test('列舉只認同目錄的 model.yaml', () => {
  rejects(() => generate(specs([endpoint({ success: { status: 200, data: { status: 'enum Other' } } })], [],
    [{ dir: 'zzz', enums: [{ name: 'Other', values: ['A'] }], endpoints: [] }])), /列舉 Other 不在同目錄/);
});

test('別的目錄的列舉寫成「目錄.名稱」（D-115）：型別用列舉的名稱，值的清單只產生一次', () => {
  const other = { name: 'Other', values: ['A', 'B'] };
  const text = generate(specs([endpoint({ success: { status: 200, data: { kind: 'enum zzz.Other', maybe: 'enum zzz.Other?', list: ['enum zzz.Other'] } } })], [],
    [{ dir: 'zzz', enums: [other], endpoints: [] }]));
  assert.match(text, /kind: Other;\n  maybe: Other \| null;\n  list: Other\[\];/);
  assert.equal(text.split('export const OTHER_VALUES = ["A", "B"] as const;').length, 2);
});

test('「目錄.名稱」的目錄或列舉不存在被拒絕；同目錄的列舉也可以寫出目錄', () => {
  const other = { name: 'Other', values: ['A'] };
  const more = [{ dir: 'zzz', enums: [other], endpoints: [] }];
  const withData = data => specs([endpoint({ success: { status: 200, data } })], [{ name: 'Mine', values: ['X'] }], more);
  rejects(() => generate(withData({ kind: 'enum nope.Other' })), /列舉 nope\.Other：specs\/nope\/model\.yaml 沒有列舉 Other/);
  rejects(() => generate(withData({ kind: 'enum zzz.Missing' })), /列舉 zzz\.Missing：specs\/zzz\/model\.yaml 沒有列舉 Missing/);
  rejects(() => generate(withData({ kind: 'enum zzz.other.Other' })), /不認得的型別/);
  rejects(() => generate(withData({ kind: 'enum .Other' })), /不認得的型別/);
  assert.match(generate(withData({ kind: 'enum thing.Mine' })), /kind: Mine;/);
});

test('同一個方法與路徑（路徑參數視為相同）只能出現一次；型別名稱不能重複', () => {
  rejects(() => generate(specs([endpoint(), endpoint({ usecase: 'GetOther', path: '/things/{thingId}' })])), /同一個方法與路徑/);
  rejects(() => generate(specs([endpoint(), endpoint({ path: '/others' })])), /型別名稱 GetThingData/);
  rejects(() => generate(specs([endpoint({ usecase: 'ApiSuccess'.replace('Success', '') }), endpoint({ usecase: 'Api', path: '/x' })])), /重複/);
});

test('端點缺 usecase、method、path、status 被拒絕', () => {
  rejects(() => generate(specs([endpoint({ usecase: undefined })])), /要有 usecase/);
  rejects(() => generate(specs([endpoint({ method: 'get' })])), /method/);
  rejects(() => generate(specs([endpoint({ path: 'things' })])), /path/);
  rejects(() => generate(specs([endpoint({ success: { data: 'null' } })])), /status/);
});

// ---------- 讀檔 ----------

function writeSpecs(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'contract-specs-'));
  for (const [name, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), content, 'utf8');
  }
  return dir;
}

const COMMON = [
  'spec_version: 1', 'kind: http-common', 'envelope:',
  "  success: { success: 'true', data: $data, meta: 'null', error: 'null' }",
  "  error: { success: 'false', data: 'null', meta: 'null', error: { code: text, message: text } }", ''
].join('\n');

test('loadSpecs：讀共用層、列舉與端點；目錄照名稱排序；沒有 http.yaml 的目錄只貢獻列舉', () => {
  const dir = writeSpecs({
    'http-common.yaml': COMMON,
    'b-thing/model.yaml': 'enums:\n  - { name: ThingStatus, values: [OPEN, CLOSED] }\n',
    'b-thing/http.yaml': "kind: http\nendpoints:\n  - usecase: GetThing\n    method: GET\n    path: /things/{id}\n    success:\n      status: 200\n      data: { id: id, status: enum ThingStatus, 'note?': text }\n",
    'a-other/model.yaml': 'enums:\n  - { name: OtherKind, values: [X] }\n',
    'README.md': 'ignored'
  });
  const loaded = loadSpecs(dir);
  assert.deepEqual(loaded.aggregates.map(aggregate => aggregate.dir), ['a-other', 'b-thing']);
  const text = generate(loaded);
  assert.match(text, /export type GetThingData = \{\n  id: string;\n  status: ThingStatus;\n  note: string \| null;\n\};/);
  assert.match(text, /export type OtherKind/);
  assert.equal(generate(loadSpecs(dir)), text, '同樣的輸入要得到同樣的文字');
});

test('loadSpecs：共用層不對、YAML 壞掉、kind 不對被拒絕', () => {
  rejects(() => loadSpecs(writeSpecs({ 'http-common.yaml': 'kind: http\n' })), /kind 要是 http-common/);
  rejects(() => loadSpecs(writeSpecs({ 'http-common.yaml': 'kind: http-common\n' })), /envelope/);
  rejects(() => loadSpecs(writeSpecs({ 'http-common.yaml': COMMON, 'a/http.yaml': 'kind: http\nendpoints: [\n' })), /讀不進來/);
  rejects(() => loadSpecs(writeSpecs({ 'http-common.yaml': COMMON, 'a/http.yaml': 'kind: aggregate\nendpoints: []\n' })), /kind 要是 http/);
  rejects(() => loadSpecs(writeSpecs({ 'http-common.yaml': COMMON, 'a/model.yaml': 'enums:\n  - { name: E, values: [] }\n' })), /非空的字串清單/);
});

// ---------- 對 repo 現行的契約 ----------

const REPO_SPECS = path.resolve(__dirname, '..', '..', '..', '..', 'specs');
const TSC = path.resolve(__dirname, '..', '..', 'node_modules', 'typescript', 'bin', 'tsc');

function compile(source) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'contract-tsc-'));
  fs.writeFileSync(path.join(dir, 'http-contract.generated.ts'), generate(loadSpecs(REPO_SPECS)), 'utf8');
  fs.writeFileSync(path.join(dir, 'use.ts'), source, 'utf8');
  // types 留空：只檢查這兩個檔案，不把 node_modules/@types 的環境型別拉進來。
  fs.writeFileSync(path.join(dir, 'tsconfig.json'), JSON.stringify({ compilerOptions: { strict: true, noEmit: true, target: 'es2020', module: 'commonjs', types: [] }, files: ['use.ts'] }), 'utf8');
  const result = spawnSync(process.execPath, [TSC, '-p', dir], { encoding: 'utf8' });
  return { ok: result.status === 0, output: `${result.stdout}${result.stderr}` };
}

test('現行的契約：每個端點都產生型別，數目與 http.yaml 一致', () => {
  const loaded = loadSpecs(REPO_SPECS);
  const count = loaded.aggregates.reduce((sum, aggregate) => sum + aggregate.endpoints.length, 0);
  assert.ok(count > 0);
  const text = generate(loaded);
  const table = text.slice(text.indexOf('export interface HttpContract {'));
  assert.equal(table.split('\n').filter(line => /^  "[A-Z]+ \//.test(line)).length, count);
});

test('現行的契約：產生的型別檔通過 tsc --strict；符合契約的假回應編譯得過', () => {
  const result = compile([
    "import { ApiSuccess, HttpContract, ListReviewCasesMetadataData } from './http-contract.generated';",
    "const row: ListReviewCasesMetadataData['content'][number] = { caseId: 'C1', batchId: 'B1', hospitalId: 'H001', status: 'CLOSED', reviewerId: null, rereviewerId: null, dueAt: null, projectionType: 'METADATA_ONLY' };",
    "const body: ApiSuccess<HttpContract['GET /review-cases']['variants']['metadata']> = { success: true, data: { content: [row], page: 0, size: 20, totalElements: 1, totalPages: 1 }, meta: null, error: null };",
    'export { body };', ''
  ].join('\n'));
  assert.ok(result.ok, result.output);
});

for (const [title, row, expected] of [
  ['多一個欄位', "{ caseId: 'C1', batchId: 'B1', hospitalId: 'H001', status: 'CLOSED', reviewerId: null, rereviewerId: null, dueAt: null, projectionType: 'METADATA_ONLY', projectId: 'P1' }", /projectId/],
  ['少一個欄位', "{ caseId: 'C1', batchId: 'B1', hospitalId: 'H001', status: 'CLOSED', reviewerId: null, rereviewerId: null, projectionType: 'METADATA_ONLY' }", /dueAt/],
  ['列舉以外的值', "{ caseId: 'C1', batchId: 'B1', hospitalId: 'H001', status: 'DONE', reviewerId: null, rereviewerId: null, dueAt: null, projectionType: 'METADATA_ONLY' }", /"DONE"|'DONE'/],
  ['不可為 null 的欄位給 null', "{ caseId: null, batchId: 'B1', hospitalId: 'H001', status: 'CLOSED', reviewerId: null, rereviewerId: null, dueAt: null, projectionType: 'METADATA_ONLY' }", /null/]
]) {
  test(`現行的契約：假回應${title}時編譯失敗`, () => {
    const result = compile([
      "import { ListReviewCasesMetadataData } from './http-contract.generated';",
      `export const row: ListReviewCasesMetadataData['content'][number] = ${row};`, ''
    ].join('\n'));
    assert.equal(result.ok, false, '預期編譯失敗');
    assert.match(result.output, expected);
  });
}
