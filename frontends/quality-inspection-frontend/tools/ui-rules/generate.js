#!/usr/bin/env node
'use strict';
// 用法（在前端的目錄執行）：
//   node tools/ui-rules/generate.js           產生 src/app/contract/ui-rules.generated.ts
//   node tools/ui-rules/generate.js --check   只比對，產生的結果與檔案不同時以 1 結束
const fs = require('fs');
const path = require('path');
const { UiRulesError, loadAll, generate } = require('./ui-rules');

const FRONTEND_ROOT = path.resolve(__dirname, '..', '..');
const SPECS_UI = path.resolve(FRONTEND_ROOT, '..', '..', 'specs-ui');
const OUT = path.join(FRONTEND_ROOT, 'src', 'app', 'contract', 'ui-rules.generated.ts');

function main(argv) {
  let text;
  try {
    text = generate(loadAll(SPECS_UI));
  } catch (error) {
    if (!(error instanceof UiRulesError)) throw error;
    console.error(`頁面行為的規則有問題：${error.message}`);
    return 1;
  }
  if (argv.includes('--check')) {
    const current = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
    if (current !== text) {
      console.error(`${path.relative(FRONTEND_ROOT, OUT)} 與 specs-ui/ 不同步：執行 node tools/ui-rules/generate.js`);
      return 1;
    }
    console.log('頁面行為的規則：已同步');
    return 0;
  }
  fs.writeFileSync(OUT, text);
  console.log(`已產生 ${path.relative(FRONTEND_ROOT, OUT)}`);
  return 0;
}

process.exitCode = main(process.argv.slice(2));
