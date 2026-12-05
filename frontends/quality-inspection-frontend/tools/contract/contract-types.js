'use strict';
// 由 HTTP 契約產生前端的型別（D-099 第 1～3、7 點）。本檔是律法（gate），修改要修法紀錄與簽章。
// 契約的格式見 specs/README.md 第七節。這裡只讀契約、產生文字，不比對任何回應（比對器在後端，同一份律法不寫兩個實作）。
const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

const SCALARS = { id: 'string', text: 'string', int: 'number', decimal: 'number', boolean: 'boolean', datetime: 'string' };
const LITERALS = { null: 'null', true: 'true', false: 'false' };
const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

class ContractError extends Error {}

function fail(where, message) {
  throw new ContractError(`${where}：${message}`);
}

function pascal(name) {
  return String(name).split(/[^A-Za-z0-9]+/).filter(Boolean).map(part => part[0].toUpperCase() + part.slice(1)).join('');
}

function constantName(enumName) {
  return enumName.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toUpperCase() + '_VALUES';
}

/** 一個純量的型別。enums 是這個契約可以用的列舉：同目錄的寫名稱，任何目錄的寫「目錄.名稱」；dataType 有值時允許 $data（只有共用層的外殼）。 */
function scalarType(value, where, enums, dataType) {
  if (typeof value !== 'string') {
    fail(where, `形狀的值要是字串、對應表或清單，得到 ${JSON.stringify(value)}（字面值 null、true、false 要加引號）`);
  }
  if (value === '$data') {
    if (!dataType) fail(where, '$data 只能用在共用層的外殼');
    return dataType;
  }
  if (Object.prototype.hasOwnProperty.call(LITERALS, value)) return LITERALS[value];
  const nullable = value.endsWith('?');
  const base = nullable ? value.slice(0, -1) : value;
  let type;
  if (Object.prototype.hasOwnProperty.call(SCALARS, base)) {
    type = SCALARS[base];
  } else if (/^enum (?:[a-z][a-z0-9-]*\.)?[A-Za-z][A-Za-z0-9]*$/.test(base)) {
    // `enum 名稱` 是同目錄的列舉；`enum 目錄.名稱` 是別的目錄的（D-115）。型別一律用列舉的名稱。
    const ref = base.slice(5);
    const dot = ref.indexOf('.');
    const name = dot < 0 ? ref : ref.slice(dot + 1);
    if (!enums.has(ref)) {
      fail(where, dot < 0 ? `列舉 ${name} 不在同目錄的 model.yaml` : `列舉 ${ref}：specs/${ref.slice(0, dot)}/model.yaml 沒有列舉 ${name}`);
    }
    type = name;
  } else {
    fail(where, `不認得的型別 ${JSON.stringify(value)}`);
  }
  return nullable ? `${type} | null` : type;
}

/** 形狀轉成 TypeScript 的型別文字。對應表是封閉物件；只有一個元素的清單是陣列。 */
function shapeType(shape, where, enums, dataType, indent) {
  if (Array.isArray(shape)) {
    if (shape.length !== 1) fail(where, `清單要剛好一個元素（代表陣列的項目），得到 ${shape.length} 個`);
    const item = shapeType(shape[0], `${where}[]`, enums, dataType, indent);
    return /[|]/.test(item) && !item.startsWith('{') ? `(${item})[]` : `${item}[]`;
  }
  if (shape !== null && typeof shape === 'object') {
    const keys = Object.keys(shape);
    if (keys.length === 0) return '{}';
    const inner = indent + '  ';
    const lines = keys.map(rawKey => {
      const nullableKey = rawKey.endsWith('?');
      const key = nullableKey ? rawKey.slice(0, -1) : rawKey;
      const value = shape[rawKey];
      const here = `${where}.${key}`;
      if (key === '') fail(where, '欄位名稱是空的');
      if (nullableKey && Object.prototype.hasOwnProperty.call(shape, key)) fail(here, '同一個欄位寫了兩次（有 ? 與沒有 ?）');
      if (nullableKey && typeof value === 'string' && (value.endsWith('?') || value === '$data' || Object.prototype.hasOwnProperty.call(LITERALS, value))) {
        fail(here, '鍵結尾的 ? 不能與純量的 ?、字面值、$data 一起用');
      }
      let type = shapeType(value, here, enums, dataType, inner);
      if (nullableKey) type = `${type} | null`;
      const name = IDENTIFIER.test(key) ? key : JSON.stringify(key);
      return `${inner}${name}: ${type};`;
    });
    return `{\n${lines.join('\n')}\n${indent}}`;
  }
  return scalarType(shape, where, enums, dataType);
}

function readYaml(file) {
  let doc;
  try {
    doc = yaml.safeLoad(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    fail(file, `讀不進來：${error.message}`);
  }
  if (doc === null || typeof doc !== 'object' || Array.isArray(doc)) fail(file, '內容要是對應表');
  return doc;
}

function readEnums(file) {
  if (!fs.existsSync(file)) return [];
  const doc = readYaml(file);
  const enums = doc.enums === undefined ? [] : doc.enums;
  if (!Array.isArray(enums)) fail(file, 'enums 要是清單');
  return enums.map((entry, index) => {
    const where = `${file} enums[${index}]`;
    if (!entry || typeof entry.name !== 'string' || !/^[A-Za-z][A-Za-z0-9]*$/.test(entry.name)) fail(where, '列舉要有 name');
    if (!Array.isArray(entry.values) || entry.values.length === 0 || entry.values.some(value => typeof value !== 'string')) {
      fail(where, `列舉 ${entry.name} 的 values 要是非空的字串清單`);
    }
    return { name: entry.name, values: entry.values.slice() };
  });
}

/** 讀 specs/：共用層、每個目錄的 model.yaml（列舉）與 http.yaml（端點）。目錄照名稱排序，結果與檔案系統的順序無關。 */
function loadSpecs(specsDir) {
  const commonFile = path.join(specsDir, 'http-common.yaml');
  const common = readYaml(commonFile);
  if (common.kind !== 'http-common') fail(commonFile, 'kind 要是 http-common');
  if (!common.envelope || !common.envelope.success || !common.envelope.error) fail(commonFile, '要有 envelope.success 與 envelope.error');
  const aggregates = fs.readdirSync(specsDir, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name)
    .sort()
    .map(dir => {
      const httpFile = path.join(specsDir, dir, 'http.yaml');
      const enums = readEnums(path.join(specsDir, dir, 'model.yaml'));
      let endpoints = [];
      if (fs.existsSync(httpFile)) {
        const doc = readYaml(httpFile);
        if (doc.kind !== 'http') fail(httpFile, 'kind 要是 http');
        if (!Array.isArray(doc.endpoints)) fail(httpFile, 'endpoints 要是清單');
        endpoints = doc.endpoints;
      }
      return { dir, enums, endpoints };
    });
  return { envelope: common.envelope, aggregates };
}

function endpointShapes(endpoint, where) {
  const success = endpoint.success;
  if (!success || typeof success !== 'object') fail(where, '要有 success');
  if (!Number.isInteger(success.status)) fail(where, 'success.status 要是整數');
  const hasData = Object.prototype.hasOwnProperty.call(success, 'data');
  const hasVariants = Object.prototype.hasOwnProperty.call(success, 'variants');
  if (hasData === hasVariants) fail(where, 'success 要有 data 或 variants 其中一個');
  if (!hasVariants) return { status: success.status, variants: null, data: success.data };
  if (!Array.isArray(success.variants) || success.variants.length < 2) fail(where, 'variants 至少兩項');
  const names = new Set();
  const variants = success.variants.map((variant, index) => {
    const here = `${where} variants[${index}]`;
    if (!variant || typeof variant.name !== 'string' || pascal(variant.name) === '') fail(here, '形狀要有 name');
    if (!Object.prototype.hasOwnProperty.call(variant, 'data')) fail(here, '形狀要有 data');
    if (names.has(variant.name)) fail(here, `形狀的名稱 ${variant.name} 重複`);
    names.add(variant.name);
    return { name: variant.name, data: variant.data };
  });
  return { status: success.status, variants, data: null };
}

/** 產生型別檔的全文。同樣的輸入一定得到同樣的文字。 */
function generate(specs) {
  const out = [];
  const typeNames = new Map();
  const claim = (name, where) => {
    if (typeNames.has(name)) fail(where, `型別名稱 ${name} 與 ${typeNames.get(name)} 重複`);
    typeNames.set(name, where);
  };

  out.push('/* eslint-disable */');
  out.push('// 這個檔案是產生的，不要手改。產生器：tools/contract/（D-099）。');
  out.push('// 來源：specs/http-common.yaml、specs/*/http.yaml、specs/*/model.yaml 的 enums。');
  out.push('// 欄位都是必有的（契約的對應表是封閉物件）；可以是 null 的寫成 `T | null`，不是選填。');
  out.push('');

  // 列舉：同名的列舉在不同目錄出現時，值必須相同。
  const enumsByName = new Map();
  for (const aggregate of specs.aggregates) {
    for (const entry of aggregate.enums) {
      const where = `specs/${aggregate.dir}/model.yaml 的列舉 ${entry.name}`;
      const seen = enumsByName.get(entry.name);
      if (seen) {
        if (JSON.stringify(seen.values) !== JSON.stringify(entry.values)) fail(where, `與 ${seen.where} 同名但值不同`);
        continue;
      }
      enumsByName.set(entry.name, { values: entry.values, where });
    }
  }
  for (const name of Array.from(enumsByName.keys()).sort()) {
    const entry = enumsByName.get(name);
    claim(name, entry.where);
    out.push(`export const ${constantName(name)} = [${entry.values.map(value => JSON.stringify(value)).join(', ')}] as const;`);
    out.push(`export type ${name} = typeof ${constantName(name)}[number];`);
    out.push('');
  }

  // 回應的外殼（共用層）。
  const noEnums = new Set();
  claim('ApiSuccess', 'specs/http-common.yaml');
  claim('ApiError', 'specs/http-common.yaml');
  out.push(`export type ApiSuccess<T> = ${shapeType(specs.envelope.success, 'specs/http-common.yaml envelope.success', noEnums, 'T', '')};`);
  out.push('');
  out.push(`export type ApiError = ${shapeType(specs.envelope.error, 'specs/http-common.yaml envelope.error', noEnums, null, '')};`);
  out.push('');

  // 端點。
  const seenRoutes = new Map();
  const table = [];
  for (const aggregate of specs.aggregates) {
    const enums = new Set(aggregate.enums.map(entry => entry.name));
    for (const other of specs.aggregates) {
      for (const entry of other.enums) enums.add(`${other.dir}.${entry.name}`);
    }
    aggregate.endpoints.forEach((endpoint, index) => {
      const file = `specs/${aggregate.dir}/http.yaml`;
      if (!endpoint || typeof endpoint !== 'object') fail(`${file} endpoints[${index}]`, '端點要是對應表');
      const { usecase, method } = endpoint;
      if (typeof usecase !== 'string' || !/^[A-Z][A-Za-z0-9]*$/.test(usecase)) fail(`${file} endpoints[${index}]`, '端點要有 usecase');
      if (typeof method !== 'string' || !/^[A-Z]+$/.test(method)) fail(`${file} ${usecase}`, 'method 要是大寫的 HTTP 方法');
      if (typeof endpoint.path !== 'string' || !endpoint.path.startsWith('/')) fail(`${file} ${usecase}`, 'path 要以 / 開頭');
      const route = `${method} ${endpoint.path}`;
      const where = `${file} ${route}`;
      const routeKey = `${method} ${endpoint.path.replace(/\{[^}]*\}/g, '{}')}`;
      if (seenRoutes.has(routeKey)) fail(where, `與 ${seenRoutes.get(routeKey)} 是同一個方法與路徑`);
      seenRoutes.set(routeKey, where);

      const shapes = endpointShapes(endpoint, where);
      const dataName = `${usecase}Data`;
      claim(dataName, where);
      if (shapes.variants === null) {
        out.push(`/** ${route}（${usecase}） */`);
        out.push(`export type ${dataName} = ${shapeType(shapes.data, `${where} data`, enums, null, '')};`);
        out.push('');
        table.push(`  ${JSON.stringify(route)}: { usecase: '${usecase}'; status: ${shapes.status}; data: ${dataName} };`);
        return;
      }
      const members = shapes.variants.map(variant => {
        const variantName = `${usecase}${pascal(variant.name)}Data`;
        claim(variantName, `${where}（${variant.name}）`);
        out.push(`/** ${route}（${usecase}，形狀 ${variant.name}） */`);
        out.push(`export type ${variantName} = ${shapeType(variant.data, `${where}（${variant.name}）data`, enums, null, '')};`);
        out.push('');
        return { name: variant.name, type: variantName };
      });
      out.push(`/** ${route}（${usecase}）：每一筆回應剛好是其中一種形狀 */`);
      out.push(`export type ${dataName} = ${members.map(member => member.type).join(' | ')};`);
      out.push('');
      const variantTable = members.map(member => `${IDENTIFIER.test(member.name) ? member.name : JSON.stringify(member.name)}: ${member.type}`).join('; ');
      table.push(`  ${JSON.stringify(route)}: { usecase: '${usecase}'; status: ${shapes.status}; data: ${dataName}; variants: { ${variantTable} } };`);
    });
  }

  claim('HttpContract', '端點表');
  out.push('/** 契約裡的每一個端點：鍵是「方法 路徑」，路徑照契約的寫法（不含 base path）。 */');
  out.push('export interface HttpContract {');
  out.push(...table);
  out.push('}');
  out.push('');
  return out.join('\n');
}

module.exports = { ContractError, loadSpecs, generate, shapeType, pascal, constantName };
