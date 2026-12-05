#!/usr/bin/env node
'use strict';
// 用法（在前端的目錄執行）：
//   node tools/contract/check.js [--specs <specs 目錄>] [--frontend <前端的目錄>]
// 檢查兩件事（D-099 第 4、6 點；做法依 D-113），有問題以 1 結束：
//   1. 提交的型別檔與現行契約不同的地方，要與 contract-lag.txt 完全相同。
//   2. 前端呼叫的端點裡沒有假回應的形狀，要與 contract-coverage-gaps.txt 完全相同。
// 本檔是律法（gate）。
const path = require('path');
const { ContractError, loadSpecs, generate } = require('./contract-types');
const { CheckError, check } = require('./contract-check');

function main(argv) {
  let frontendRoot = path.resolve(__dirname, '..', '..');
  let specsDir = null;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--specs' && i + 1 < argv.length) specsDir = path.resolve(argv[++i]);
    else if (arg === '--frontend' && i + 1 < argv.length) frontendRoot = path.resolve(argv[++i]);
    else {
      console.error(`不認得的參數：${arg}`);
      return 2;
    }
  }
  if (specsDir === null) specsDir = path.resolve(frontendRoot, '..', '..', 'specs');
  let result;
  try {
    result = check(frontendRoot, generate(loadSpecs(specsDir)));
  } catch (error) {
    if (!(error instanceof ContractError) && !(error instanceof CheckError)) throw error;
    console.error(`沒有辦法檢查：${error.message}`);
    return 1;
  }
  console.log(`契約檢查：前端呼叫的端點 ${result.called.length} 個；落後 ${result.lagging.length} 項；沒有假回應的形狀 ${result.gaps.length} 個`);
  for (const key of result.lagging) console.log(`  落後：${key}`);
  for (const key of result.gaps) console.log(`  沒有假回應：${key}`);
  if (result.problems.length === 0) {
    console.log('結果：通過');
    return 0;
  }
  for (const problem of result.problems) console.error(`  [未通過] ${problem}`);
  console.error('結果：未通過');
  return 1;
}

process.exitCode = main(process.argv.slice(2));
