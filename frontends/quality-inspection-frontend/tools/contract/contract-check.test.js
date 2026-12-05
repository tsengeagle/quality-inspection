'use strict';
// 契約檢查（落後清單、假回應的涵蓋）的測試（D-099 第 4、6 點；D-113）。執行：npm run test:contract
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { generate } = require('./contract-types');
const {
  CheckError, splitTypeFile, laggingKeys, readList, endpointTable, calledRoutes, scanFixtures, coverageGaps, check
} = require('./contract-check');

const ENVELOPE = {
  success: { success: 'true', data: '$data', meta: 'null', error: 'null' },
  error: { success: 'false', data: 'null', meta: 'null', error: { code: 'text', message: 'text' } }
};
const THING = { usecase: 'GetThing', method: 'GET', path: '/things/{id}', success: { status: 200, data: { id: 'id', status: 'enum ThingStatus' } } };
const LIST = {
  usecase: 'ListThings', method: 'GET', path: '/things',
  success: { status: 200, variants: [{ name: 'full', data: { items: [{ id: 'id', name: 'text' }] } }, { name: 'metadata', data: { items: [{ id: 'id' }] } }] }
};
const MAKE = { usecase: 'MakeThing', method: 'POST', path: '/things', success: { status: 200, data: 'null' } };
const STATUS = { name: 'ThingStatus', values: ['OPEN', 'CLOSED'] };

function specs(endpoints = [THING, LIST, MAKE], enums = [STATUS]) {
  return { envelope: ENVELOPE, aggregates: [{ dir: 'thing', enums, endpoints }] };
}
const clone = value => JSON.parse(JSON.stringify(value));
const BASE = generate(specs());

/** 建一個暫時的前端目錄。files 是「相對路徑 → 內容」。 */
function frontend(files, typeFile = BASE) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'contract-check-'));
  const all = { 'src/app/contract/http-contract.generated.ts': typeFile, ...files };
  for (const [name, text] of Object.entries(all)) {
    const file = path.join(root, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text, 'utf8');
  }
  return root;
}

const SERVICE = "import { GetThingData, ListThingsData } from '../contract/http-contract.generated';\nexport const x = 1;\n";
const SPEC_ALL = [
  "contractResponse('GET /things/{id}', { id: 'a', status: 'OPEN' });",
  "contractVariantResponse('GET /things', 'full', { items: [] });",
  "contractVariant(\"GET /things\", \"metadata\", { items: [] });"
].join('\n');

function rejects(fn, pattern) {
  assert.throws(fn, error => error instanceof CheckError && pattern.test(error.message), `預期被拒絕：${pattern}`);
}

// ---------- 型別檔切段 ----------

test('型別檔切成檔頭、外殼、列舉、端點、形狀', () => {
  const keys = Array.from(splitTypeFile(BASE).keys()).sort();
  assert.deepEqual(keys, ['GET /things', 'GET /things full', 'GET /things metadata', 'GET /things/{id}', 'POST /things', 'enum ThingStatus', 'envelope', 'header']);
});

test('端點的鍵包含它在端點表的那一行', () => {
  const block = splitTypeFile(BASE).get('GET /things/{id}');
  assert.match(block, /export type GetThingData = /);
  assert.match(block, /"GET \/things\/\{id\}": \{ usecase: 'GetThing'/);
});

test('看不懂的段落不放過', () => {
  rejects(() => splitTypeFile(`${BASE}\nexport const somethingElse = 1;\n`), /看不懂的段落/);
});

// ---------- 落後 ----------

test('型別檔與現行契約相同時沒有落後', () => {
  assert.deepEqual(laggingKeys(BASE, BASE), []);
});

test('行尾是 CRLF 不算不同', () => {
  assert.deepEqual(laggingKeys(BASE.replace(/\n/g, '\r\n'), BASE), []);
});

test('端點多一個欄位：只有那個端點落後', () => {
  const changed = clone(THING);
  changed.success.data.name = 'text';
  assert.deepEqual(laggingKeys(BASE, generate(specs([changed, LIST, MAKE]))), ['GET /things/{id}']);
});

test('一種形狀改了：只有那一種形狀落後', () => {
  const changed = clone(LIST);
  changed.success.variants[1].data.items[0].hospitalId = 'id';
  assert.deepEqual(laggingKeys(BASE, generate(specs([THING, changed, MAKE]))), ['GET /things metadata']);
});

test('多一種形狀：新的形狀與端點本身（聯集、端點表）都落後', () => {
  const changed = clone(LIST);
  changed.success.variants.push({ name: 'masked', data: { items: [{ id: 'id', maskedFields: ['text'] }] } });
  assert.deepEqual(laggingKeys(BASE, generate(specs([THING, changed, MAKE]))), ['GET /things', 'GET /things masked']);
});

test('列舉的值改了：列舉自己一行，用到它的端點不算', () => {
  const fresh = generate(specs([THING, LIST, MAKE], [{ name: 'ThingStatus', values: ['OPEN', 'CLOSED', 'CANCELLED'] }]));
  assert.deepEqual(laggingKeys(BASE, fresh), ['enum ThingStatus']);
});

test('契約多一個端點、少一個端點都算落後', () => {
  const extra = { usecase: 'DropThing', method: 'DELETE', path: '/things/{id}', success: { status: 200, data: 'null' } };
  assert.deepEqual(laggingKeys(BASE, generate(specs([THING, LIST, MAKE, extra]))), ['DELETE /things/{id}']);
  assert.deepEqual(laggingKeys(BASE, generate(specs([THING, LIST]))), ['POST /things']);
});

test('成功的狀態碼改了：端點落後（端點表那一行不同）', () => {
  const changed = clone(MAKE);
  changed.success.status = 201;
  assert.deepEqual(laggingKeys(BASE, generate(specs([THING, LIST, changed]))), ['POST /things']);
});

test('外殼改了：envelope 落後', () => {
  const changed = specs();
  changed.envelope = clone(ENVELOPE);
  changed.envelope.error.error.detail = 'text?';
  assert.deepEqual(laggingKeys(BASE, generate(changed)), ['envelope']);
});

// ---------- 清單檔 ----------

function listFile(text) {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'contract-list-')), 'contract-lag.txt');
  fs.writeFileSync(file, text, 'utf8');
  return file;
}

test('清單：註解與空行不算，裁決編號不影響比對，結果排序', () => {
  const file = listFile('# 說明\n\nPOST /things D-200\nGET /things metadata  D-100 D-101\nenum ThingStatus\nenvelope\n');
  assert.deepEqual(readList(file), ['GET /things metadata', 'POST /things', 'enum ThingStatus', 'envelope']);
});

test('清單：檔案不存在當成空的', () => {
  assert.deepEqual(readList(path.join(os.tmpdir(), 'no-such-contract-list.txt')), []);
});

test('清單：看不懂的行與重複的行都不放過', () => {
  rejects(() => readList(listFile('things\n')), /第 1 行看不懂/);
  rejects(() => readList(listFile('GET /things full extra\n')), /看不懂/);
  rejects(() => readList(listFile('GET /things\nGET /things D-100\n')), /第 2 行重複/);
});

// ---------- 涵蓋 ----------

test('端點表：讀出每個端點的型別名稱與形狀', () => {
  const table = endpointTable(BASE);
  assert.deepEqual(table.get('GET /things/{id}'), { types: ['GetThingData'], variants: null });
  assert.deepEqual(table.get('GET /things'), { types: ['ListThingsData', 'ListThingsFullData', 'ListThingsMetadataData'], variants: ['full', 'metadata'] });
});

test('前端呼叫的端點：正式的程式引用了端點的型別（含形狀的型別）才算', () => {
  const table = endpointTable(BASE);
  assert.deepEqual(calledRoutes(table, [{ file: 'a.ts', text: 'type X = GetThingData;' }]), ['GET /things/{id}']);
  assert.deepEqual(calledRoutes(table, [{ file: 'a.ts', text: 'type X = ListThingsFullData["items"];' }]), ['GET /things']);
  assert.deepEqual(calledRoutes(table, [{ file: 'a.ts', text: 'type X = MyGetThingDataX; const GetThingDataset = 1;' }]), []);
});

test('假回應：沒有形狀的端點用 contractResponse 或 contractData 都算', () => {
  const table = endpointTable(BASE);
  for (const fn of ['contractResponse', 'contractData']) {
    const { covered, problems } = scanFixtures(table, [{ file: 'a.spec.ts', text: `${fn}('GET /things/{id}', x)` }]);
    assert.deepEqual([Array.from(covered), problems], [['GET /things/{id}'], []]);
  }
});

test('假回應：有多種形狀的端點，沒有指定形狀的呼叫不算涵蓋', () => {
  const table = endpointTable(BASE);
  const { covered, problems } = scanFixtures(table, [{ file: 'a.spec.ts', text: "contractResponse('GET /things', { items: [] })" }]);
  assert.deepEqual([Array.from(covered), problems], [[], []]);
});

test('假回應：指定形狀的呼叫只涵蓋那一種', () => {
  const table = endpointTable(BASE);
  const { covered } = scanFixtures(table, [{ file: 'a.spec.ts', text: "contractVariantResponse(\n  'GET /things',\n  'full', x)" }]);
  assert.deepEqual(Array.from(covered), ['GET /things full']);
});

test('假回應：端點或形狀不是字面值、不存在，都列為問題並指出位置', () => {
  const table = endpointTable(BASE);
  const text = [
    'contractResponse(route, x);',
    "contractVariantResponse('GET /things', variant, x);",
    "contractResponse('GET /nothing', x);",
    "contractVariant('GET /things', 'masked', x);",
    "contractVariant('GET /things/{id}', 'full', x);"
  ].join('\n');
  const { covered, problems } = scanFixtures(table, [{ file: 'a.spec.ts', text }]);
  assert.equal(covered.size, 0);
  assert.equal(problems.length, 5);
  assert.match(problems[0], /^a\.spec\.ts:1 contractResponse 的端點不是字串字面值/);
  assert.match(problems[1], /^a\.spec\.ts:2 contractVariantResponse 的形狀不是字串字面值/);
  assert.match(problems[2], /GET \/nothing 不在型別檔的端點表/);
  assert.match(problems[3], /形狀 masked 不是 GET \/things 的形狀/);
  assert.match(problems[4], /形狀 full 不是 GET \/things\/\{id\} 的形狀/);
});

test('假回應：名稱只是別的識別字的一部分、或是別人的方法時不算呼叫', () => {
  const table = endpointTable(BASE);
  const text = "myContractResponse(x); helper.contractResponse(y); import { contractResponse } from './f';";
  assert.deepEqual(scanFixtures(table, [{ file: 'a.spec.ts', text }]).problems, []);
});

test('缺口：前端呼叫的端點，每一種形狀都要有假回應', () => {
  const table = endpointTable(BASE);
  const gaps = coverageGaps(table, ['GET /things', 'GET /things/{id}'], new Set(['GET /things full']));
  assert.deepEqual(gaps, ['GET /things metadata', 'GET /things/{id}']);
});

// ---------- 整個檢查 ----------

test('整個檢查：跟上契約、每一種形狀都有假回應時通過', () => {
  const root = frontend({ 'src/app/things.service.ts': SERVICE, 'src/app/things.service.spec.ts': SPEC_ALL });
  const result = check(root, BASE);
  assert.deepEqual(result.problems, []);
  assert.deepEqual(result.called, ['GET /things', 'GET /things/{id}']);
});

test('整個檢查：E2E 目錄裡的假回應也算', () => {
  const root = frontend({ 'src/app/things.service.ts': SERVICE, 'e2e/src/things.e2e.spec.ts': SPEC_ALL });
  assert.deepEqual(check(root, BASE).problems, []);
});

test('整個檢查：前端沒有呼叫的端點不要求假回應', () => {
  const root = frontend({ 'src/app/things.service.ts': 'export const x = 1;\n' });
  const result = check(root, BASE);
  assert.deepEqual([result.called, result.gaps, result.problems], [[], [], []]);
});

test('整個檢查：測試檔與 contract/ 目錄引用型別不算「前端呼叫」', () => {
  const root = frontend({
    'src/app/things.service.spec.ts': 'const x: GetThingData = y;',
    'src/app/contract/contract-samples.ts': 'export type S = GetThingData;'
  });
  assert.deepEqual(check(root, BASE).called, []);
});

test('整個檢查：落後沒有登記不通過；登記了就通過', () => {
  const changed = clone(THING);
  changed.success.data.name = 'text';
  const fresh = generate(specs([changed, LIST, MAKE]));
  const files = { 'src/app/things.service.ts': SERVICE, 'src/app/things.service.spec.ts': SPEC_ALL };
  const unlisted = check(frontend(files), fresh);
  assert.equal(unlisted.problems.length, 1);
  assert.match(unlisted.problems[0], /^GET \/things\/\{id\}：型別檔與現行契約不同，卻沒有登記落後/);
  const listed = check(frontend({ ...files, 'contract-lag.txt': '# 說明\nGET /things/{id} D-200\n' }), fresh);
  assert.deepEqual(listed.problems, []);
});

test('整個檢查：已經跟上卻沒有刪掉清單那一行，不通過', () => {
  const root = frontend({ 'src/app/things.service.ts': SERVICE, 'src/app/things.service.spec.ts': SPEC_ALL, 'contract-lag.txt': 'GET /things/{id}\n' });
  const result = check(root, BASE);
  assert.equal(result.problems.length, 1);
  assert.match(result.problems[0], /清單說它落後，但型別檔已經與現行契約相同/);
});

test('整個檢查：少一種形狀的假回應不通過；登記在缺口清單就通過；補上之後沒有刪掉那一行又不通過', () => {
  const service = { 'src/app/things.service.ts': SERVICE };
  const partial = "contractResponse('GET /things/{id}', x);\ncontractVariantResponse('GET /things', 'full', x);";
  const missing = check(frontend({ ...service, 'src/app/a.spec.ts': partial }), BASE);
  assert.deepEqual(missing.gaps, ['GET /things metadata']);
  assert.equal(missing.problems.length, 1);
  assert.match(missing.problems[0], /^GET \/things metadata：前端呼叫這個端點，這一種形狀卻沒有任何假回應/);
  const listed = check(frontend({ ...service, 'src/app/a.spec.ts': partial, 'contract-coverage-gaps.txt': 'GET /things metadata D-300\n' }), BASE);
  assert.deepEqual(listed.problems, []);
  const stale = check(frontend({ ...service, 'src/app/a.spec.ts': SPEC_ALL, 'contract-coverage-gaps.txt': 'GET /things metadata\n' }), BASE);
  assert.equal(stale.problems.length, 1);
  assert.match(stale.problems[0], /清單說它沒有假回應，但已經有了/);
});

test('整個檢查：涵蓋看的是提交的型別檔（前端跟上的版本），不是現行契約', () => {
  // 契約多了一種形狀、前端還沒跟上：登記落後就好，不會同時被要求假回應
  const changed = clone(LIST);
  changed.success.variants.push({ name: 'masked', data: { items: [{ id: 'id' }] } });
  const fresh = generate(specs([THING, changed, MAKE]));
  const root = frontend({
    'src/app/things.service.ts': SERVICE, 'src/app/things.service.spec.ts': SPEC_ALL,
    'contract-lag.txt': 'GET /things\nGET /things masked\n'
  });
  assert.deepEqual(check(root, fresh).problems, []);
});

test('整個檢查：沒有型別檔時說明原因', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'contract-check-'));
  rejects(() => check(root, BASE), /找不到型別檔/);
});

// ---------- 命令列 ----------

const CLI = path.join(__dirname, 'check.js');
const REAL_FRONTEND = path.resolve(__dirname, '..', '..');
const REAL_SPECS = path.resolve(REAL_FRONTEND, '..', '..', 'specs');

test('命令列：對這個 repo 的前端與契約，檢查通過', () => {
  const run = spawnSync(process.execPath, [CLI], { cwd: REAL_FRONTEND, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stdout, /結果：通過/);
});

test('命令列：有問題時以 1 結束並列出每一個問題', () => {
  const root = frontend({ 'src/app/things.service.ts': SERVICE });
  const run = spawnSync(process.execPath, [CLI, '--frontend', root, '--specs', REAL_SPECS], { cwd: REAL_FRONTEND, encoding: 'utf8' });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /\[未通過\]/);
  assert.match(run.stderr, /結果：未通過/);
});

test('命令列：不認得的參數以 2 結束', () => {
  const run = spawnSync(process.execPath, [CLI, '--nope'], { cwd: REAL_FRONTEND, encoding: 'utf8' });
  assert.equal(run.status, 2);
});
