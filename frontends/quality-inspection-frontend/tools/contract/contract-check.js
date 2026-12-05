'use strict';
// 前端有沒有跟上 HTTP 契約（落後清單），以及假回應的涵蓋（缺口清單）。D-099 第 4、6 點；做法依 D-113。
// 本檔是律法（gate）。入口是 check.js。
const fs = require('fs');
const path = require('path');

class CheckError extends Error {}

function fail(message) {
  throw new CheckError(message);
}

const FIXTURE_FUNCTIONS = ['contractResponse', 'contractData', 'contractVariantResponse', 'contractVariant'];
const VARIANT_FUNCTIONS = new Set(['contractVariantResponse', 'contractVariant']);
const METHODS = 'GET|POST|PUT|PATCH|DELETE';

// ---------- 型別檔切成一段一段 ----------

/**
 * 把型別檔切成「鍵 → 文字」。鍵的寫法就是清單上一行的寫法：
 *   header               檔頭的註解
 *   envelope             回應的外殼（ApiSuccess、ApiError）
 *   enum 名稱            一個列舉
 *   方法 路徑            一個端點（data 的型別或各形狀的聯集，加上端點表的那一行）
 *   方法 路徑 形狀       端點的一種形狀
 * 行尾一律當成 \n（Windows 簽出的 \r\n 不算不同）。
 */
function splitTypeFile(text) {
  const blocks = new Map();
  const add = (key, body) => blocks.set(key, blocks.has(key) ? `${blocks.get(key)}\n${body}` : body);
  const paragraphs = text.replace(/\r\n/g, '\n').split(/\n{2,}/).map(p => p.replace(/\s+$/, '')).filter(p => p !== '');
  paragraphs.forEach((paragraph, index) => {
    const first = paragraph.split('\n')[0];
    let match;
    if ((match = /^export const ([A-Z][A-Z0-9_]*)_VALUES = /.exec(first))) {
      const type = /\nexport type ([A-Za-z][A-Za-z0-9]*) = typeof /.exec(paragraph);
      if (!type) fail(`型別檔的列舉 ${match[1]} 後面沒有型別的宣告`);
      add(`enum ${type[1]}`, paragraph);
    } else if (/^export type Api(Success|Error)\b/.test(first)) {
      add('envelope', paragraph);
    } else if ((match = new RegExp(`^/\\*\\* (${METHODS}) (\\S+?)（[A-Za-z0-9]+(?:，形狀 ([^）\\s]+))?）`).exec(first))) {
      add(match[3] ? `${match[1]} ${match[2]} ${match[3]}` : `${match[1]} ${match[2]}`, paragraph);
    } else if (/\nexport interface HttpContract \{/.test(`\n${paragraph}`)) {
      for (const line of paragraph.split('\n')) {
        const row = new RegExp(`^  "((?:${METHODS}) \\S+)": \\{.*\\};$`).exec(line);
        if (row) add(row[1], line);
        else if (!/^\/\*\*|^export interface HttpContract \{$|^\}$/.test(line)) fail(`型別檔的端點表有看不懂的一行：${line}`);
      }
    } else if (index === 0) {
      add('header', paragraph);
    } else {
      fail(`型別檔有看不懂的段落，開頭是：${first}`);
    }
  });
  return blocks;
}

/** 兩份型別檔不同的鍵（排序過）。 */
function laggingKeys(committedText, freshText) {
  const committed = splitTypeFile(committedText);
  const fresh = splitTypeFile(freshText);
  const keys = new Set([...committed.keys(), ...fresh.keys()]);
  return Array.from(keys).filter(key => committed.get(key) !== fresh.get(key)).sort();
}

// ---------- 清單檔 ----------

/**
 * 讀清單（落後清單、缺口清單）。一行一項；# 開頭與空行不算；項目後面可以接造成它的裁決（D-數字），不影響比對。
 * 檔案不存在當成空的清單。
 */
function readList(file) {
  if (!fs.existsSync(file)) return [];
  const entries = [];
  fs.readFileSync(file, 'utf8').split(/\r?\n/).forEach((raw, index) => {
    const line = raw.trim();
    if (line === '' || line.startsWith('#')) return;
    const tokens = line.split(/\s+/).filter(token => !/^D-\d+$/.test(token));
    const key = tokens.join(' ');
    const ok = key === 'header' || key === 'envelope'
      || /^enum [A-Za-z][A-Za-z0-9]*$/.test(key)
      || new RegExp(`^(${METHODS}) /\\S*( [A-Za-z][A-Za-z0-9_-]*)?$`).test(key);
    if (!ok) fail(`${path.basename(file)} 第 ${index + 1} 行看不懂：${raw}`);
    if (entries.includes(key)) fail(`${path.basename(file)} 第 ${index + 1} 行重複：${key}`);
    entries.push(key);
  });
  return entries.sort();
}

/** 實際的項目與清單要完全相同；回傳問題的說明（沒有問題是空的）。 */
function compareWithList(actual, listed, listName, missingHint, staleHint) {
  const problems = [];
  for (const key of actual) if (!listed.includes(key)) problems.push(`${key}：${missingHint}（${listName} 沒有這一行）`);
  for (const key of listed) if (!actual.includes(key)) problems.push(`${key}：${staleHint}（${listName} 還留著這一行，刪掉它）`);
  return problems;
}

// ---------- 假回應的涵蓋 ----------

/** 型別檔的端點表：路徑 → { types: 這個端點所有 data 型別的名稱, variants: 形狀的名稱（沒有 variants 時是 null）}。 */
function endpointTable(typeFileText) {
  const table = new Map();
  for (const line of typeFileText.replace(/\r\n/g, '\n').split('\n')) {
    const row = new RegExp(`^  "((?:${METHODS}) \\S+)": \\{ usecase: '[A-Za-z0-9]+'; status: \\d+; data: ([A-Za-z0-9]+)(?:; variants: \\{ (.*) \\})? \\};$`).exec(line);
    if (!row) continue;
    const types = [row[2]];
    let variants = null;
    if (row[3] !== undefined) {
      variants = [];
      for (const part of row[3].split('; ')) {
        const pair = /^([A-Za-z][A-Za-z0-9_-]*|"[^"]+"): ([A-Za-z0-9]+)$/.exec(part);
        if (!pair) fail(`型別檔的端點表，${row[1]} 的形狀看不懂：${part}`);
        variants.push(pair[1].replace(/^"|"$/g, ''));
        types.push(pair[2]);
      }
    }
    table.set(row[1], { types, variants });
  }
  if (table.size === 0) fail('型別檔裡找不到端點表（HttpContract）');
  return table;
}

function listFiles(dir, accept) {
  if (!fs.existsSync(dir)) return [];
  const found = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules') found.push(...listFiles(full, accept));
    } else if (accept(full)) {
      found.push(full);
    }
  }
  return found;
}

/** 前端呼叫的端點：正式的程式（不是測試、不是 contract/ 目錄）引用了哪些端點的 data 型別。 */
function calledRoutes(table, sources) {
  const byType = new Map();
  for (const [route, entry] of table) for (const type of entry.types) byType.set(type, route);
  const called = new Set();
  for (const { text } of sources) {
    for (const word of text.match(/[A-Za-z][A-Za-z0-9]*Data\b/g) || []) {
      if (byType.has(word)) called.add(byType.get(word));
    }
  }
  return Array.from(called).sort();
}

/**
 * 測試裡的假回應：找 contractResponse、contractData、contractVariantResponse、contractVariant 的呼叫。
 * 端點（與形狀）要寫成字串字面值才認得；其他寫法列為問題。
 */
function scanFixtures(table, tests) {
  const covered = new Set();
  const problems = [];
  const call = new RegExp(`(?<![A-Za-z0-9_$.])(${FIXTURE_FUNCTIONS.join('|')})\\s*\\(`, 'g');
  const literal = /^\s*(?:'([^'\\\n]*)'|"([^"\\\n]*)")\s*([,)])/;
  for (const { file, text } of tests) {
    let match;
    while ((match = call.exec(text)) !== null) {
      const name = match[1];
      const line = text.slice(0, match.index).split('\n').length;
      const where = `${file}:${line}`;
      const first = literal.exec(text.slice(call.lastIndex));
      if (!first) {
        problems.push(`${where} ${name} 的端點不是字串字面值，檢查看不懂這個呼叫`);
        continue;
      }
      const route = first[1] !== undefined ? first[1] : first[2];
      if (!table.has(route)) {
        problems.push(`${where} ${name} 的端點 ${route} 不在型別檔的端點表`);
        continue;
      }
      const variants = table.get(route).variants;
      if (!VARIANT_FUNCTIONS.has(name)) {
        if (variants === null) covered.add(route);
        continue; // 有多種形狀的端點，沒有指定形狀的呼叫不算涵蓋任何一種
      }
      const second = first[3] === ',' ? literal.exec(text.slice(call.lastIndex + first[0].length)) : null;
      if (!second) {
        problems.push(`${where} ${name} 的形狀不是字串字面值，檢查看不懂這個呼叫`);
        continue;
      }
      const variant = second[1] !== undefined ? second[1] : second[2];
      if (variants === null || !variants.includes(variant)) {
        problems.push(`${where} ${name} 的形狀 ${variant} 不是 ${route} 的形狀`);
        continue;
      }
      covered.add(`${route} ${variant}`);
    }
  }
  return { covered, problems };
}

/** 前端呼叫的端點裡，沒有假回應的形狀（排序過）。 */
function coverageGaps(table, called, covered) {
  const gaps = [];
  for (const route of called) {
    const variants = table.get(route).variants;
    const shapes = variants === null ? [route] : variants.map(variant => `${route} ${variant}`);
    for (const shape of shapes) if (!covered.has(shape)) gaps.push(shape);
  }
  return gaps.sort();
}

// ---------- 整個檢查 ----------

function readSources(root, dir, accept) {
  return listFiles(path.join(root, dir), accept).map(file => ({
    file: path.relative(root, file).split(path.sep).join('/'),
    text: fs.readFileSync(file, 'utf8')
  }));
}

/**
 * 對一個前端目錄做完整的檢查。freshText 是用現行契約重新產生的型別檔。
 * 回傳 { lagging, gaps, called, problems }；problems 是空的才算通過。
 */
function check(frontendRoot, freshText) {
  const typeFile = path.join(frontendRoot, 'src', 'app', 'contract', 'http-contract.generated.ts');
  if (!fs.existsSync(typeFile)) fail(`找不到型別檔 ${path.relative(frontendRoot, typeFile)}`);
  const committedText = fs.readFileSync(typeFile, 'utf8');
  const problems = [];

  const lagging = laggingKeys(committedText, freshText);
  problems.push(...compareWithList(lagging, readList(path.join(frontendRoot, 'contract-lag.txt')), 'contract-lag.txt',
    '型別檔與現行契約不同，卻沒有登記落後。建構 PR：重新產生型別檔（npm run contract:generate）；修法 PR：把它登記進清單',
    '清單說它落後，但型別檔已經與現行契約相同'));

  const table = endpointTable(committedText);
  const isTs = file => file.endsWith('.ts');
  const isTest = file => file.endsWith('.spec.ts');
  const contractDir = `${path.join(frontendRoot, 'src', 'app', 'contract')}${path.sep}`;
  const production = readSources(frontendRoot, path.join('src', 'app'),
    file => isTs(file) && !isTest(file) && !file.startsWith(contractDir));
  const tests = [
    ...readSources(frontendRoot, 'src', file => isTest(file)),
    ...readSources(frontendRoot, path.join('e2e', 'src'), isTs)
  ];
  const called = calledRoutes(table, production);
  const fixtures = scanFixtures(table, tests);
  problems.push(...fixtures.problems);
  const gaps = coverageGaps(table, called, fixtures.covered);
  problems.push(...compareWithList(gaps, readList(path.join(frontendRoot, 'contract-coverage-gaps.txt')), 'contract-coverage-gaps.txt',
    '前端呼叫這個端點，這一種形狀卻沒有任何假回應。補一個經過 contract-fixture 的假回應',
    '清單說它沒有假回應，但已經有了（或前端不再呼叫這個端點）'));

  return { lagging, gaps, called, problems };
}

module.exports = { CheckError, splitTypeFile, laggingKeys, readList, compareWithList, endpointTable, calledRoutes, scanFixtures, coverageGaps, check };
