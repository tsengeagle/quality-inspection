# 建構指示：D-190 品質線改成百分制

> 給：沒有參與立法的建構者（全新的 session）。
> 律法已經寫好，在分支 `claude/topic31-quality-line-scale` 的提交 `law+build: D-190 品質線改成百分制（律法）`。**負責人還沒有簽章**；你的程式加在同一條分支上，最後與律法一起簽一次（D-184 的 `law+build`）。
> 權威來源依序是：`docs/01-requirements/decision-log.md` 的 D-190、`specs/`、本文件。本文件與它們衝突時，以它們為準，並且告訴負責人。

## 一、要做什麼

讀 D-190（`decision-log.md` 最後一則），以及這些規則：

- `specs/review-project/usecases.yaml`：RP-CRT-03、RP-UPD-04
- `specs/review-case/usecases.yaml`：RC-FIX-S1、S2、S5、S8，RC-SND-S2
- `specs/review-case/model.yaml`：RC-T-04、RC-T-05

簡單說：
1. 品質線的範圍從 1～10 改成 1～100 的整數。
2. 固定初審時，把被固定那份提交的分數換算成百分制再與品質線比：分數 ÷ 案件所用評分表的滿分 × 100，四捨五入到兩位小數。滿分的定義和評分分布相同（RC-SCD-07）。大於才進複審；滿分是 0 時不進。
3. 自動進複審時，事件與稽核紀錄多帶百分制的分數。

## 二、不能改的

- **律法路徑**都不能改。清單在 `law/manifest.txt`，包括：
  - `specs/`、`specs-ui/`、`decision-log.md`
  - 律法清冊裡的測試。這次的 `EventDetailCharacterizationTest`、`RereviewSliceEventPropertiesTest` 已經照 D-190 改好了：**事件的建立方式（`onFix` 的參數順序）與 `getInitialPercentScore()` 由這兩支測試定下**，請照它們寫。
- 律法看起來錯了、說不清楚，或者做不到時：**先停下來問負責人**，不要自行決定，也不要改律法來配合程式。
- 不要動與 D-190 無關的程式。

## 三、提交與回報

- **提交標題**：`law+build: D-190 品質線改成百分制（建構）`。`law-check` 會檢查標題要以 `law+build:` 開頭並寫出 D-190。
- **提交前**：用 `git branch --show-current` 確認在 `claude/topic31-quality-line-scale`。
- **共用的 git stash**：不要用沒有加參數的 `git stash`。
- 動到後端問題側的程式之前，先查 `law/coverage.txt`（D-060）。這次會改的檔案都是 `legislated`。
- 開 PR 或在 PR 說明裡回報，要寫：
  - 每一輪跑測試時紅了幾個、是哪些。
  - 律法沒有寫、你自己決定的事，一條一條列出來，例如示範資料的品質線改成多少。
  - 你讀了 `patterns/backend/` 的哪些文件、有沒有幫助、缺了什麼。

## 四、現況（立法時量到的）

- 只有律法時：
  - `AcceptanceExamplesTest` 紅 84 個。大多是因為現行程式不接受品質線 25、24 這些值，範例的準備步驟就失敗了。
  - 兩支律法清冊的測試編譯不過，因為 `onFix` 的參數不一樣。
- 律法清冊以外，會釘住舊行為、需要跟著改的單元測試或 API 測試，大約有這些：
  - `FixInitialReviewUseCaseTest`
  - `ReviewProjectScoringInputTest`
  - `RereviewApiTest`
  - `ReviewProjectApiTest`

  這些不是律法，你可以改，但要在回報裡說明改了什麼、為什麼。
- 示範資料 `LocalStandaloneDemoDataSeed` 的品質線是 8，是照舊量尺寫的。

## 五、完成的條件

- `cd services/quality-inspection-service && ./gradlew check` 全部通過。
- `python3 -I harness-core/spec_lint.py --design-docs docs/02-ddd --testing-docs docs/04-testing --report-only spec-draft` 通過。
- `python3 -I harness-core/law_check.py --base origin/main --head HEAD` 除了「核准簽章」以外都通過。
- 推送到同一條分支。PR 由負責人或立法的 session 開，或者你在 PR 說明的第一段寫明「這張是律法加建構」，並把律法的修改與建構的修改分開列。
- **不要合併**，也不要簽章。
