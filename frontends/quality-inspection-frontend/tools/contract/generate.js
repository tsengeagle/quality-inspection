#!/usr/bin/env node
'use strict';
// 用法（在前端的目錄執行）：
//   node tools/contract/generate.js            產生型別檔，寫到 src/app/contract/http-contract.generated.ts
//   node tools/contract/generate.js --stdout   只印出來，不寫檔
//   node tools/contract/generate.js --out <檔案> [--specs <specs 目錄>]
// 本檔是律法（gate，D-099 第 2、9 點）。
const fs = require('fs');
const path = require('path');
const { ContractError, loadSpecs, generate } = require('./contract-types');

const FRONTEND_ROOT = path.resolve(__dirname, '..', '..');
const DEFAULT_SPECS = path.resolve(FRONTEND_ROOT, '..', '..', 'specs');
const DEFAULT_OUT = path.join(FRONTEND_ROOT, 'src', 'app', 'contract', 'http-contract.generated.ts');

function main(argv) {
  let specsDir = DEFAULT_SPECS;
  let outFile = DEFAULT_OUT;
  let stdout = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--stdout') stdout = true;
    else if (arg === '--specs' && i + 1 < argv.length) specsDir = path.resolve(argv[++i]);
    else if (arg === '--out' && i + 1 < argv.length) outFile = path.resolve(argv[++i]);
    else {
      console.error(`不認得的參數：${arg}`);
      return 2;
    }
  }
  let text;
  try {
    text = generate(loadSpecs(specsDir));
  } catch (error) {
    if (!(error instanceof ContractError)) throw error;
    console.error(`契約有問題，沒有產生型別：${error.message}`);
    return 1;
  }
  if (stdout) {
    process.stdout.write(text);
    return 0;
  }
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, text, 'utf8');
  console.log(`已產生 ${path.relative(process.cwd(), outFile)}`);
  return 0;
}

process.exitCode = main(process.argv.slice(2));
