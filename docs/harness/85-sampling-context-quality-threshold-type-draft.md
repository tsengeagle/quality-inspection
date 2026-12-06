# 草稿 85：抽選執行脈絡的 `qualityThreshold` 改成整數

狀態：**已裁決（D-136，2026-12-06）**。負責人對 G-1～G-9 全部照建議裁決。本文件不是律法。

來源：題目清單「做完的題目留下、還沒有立題的事項」第 15 項（D-134 第 8 點留下）：「抽選執行脈絡的 `qualityThreshold` 在契約裡是 `text`：程式送數字的字串，專案明細的同名欄位是 `int`；要改成數字得改程式與前端。」負責人 2026-12-06 選方向 A（改成整數）。

## 查到的事實（2026-12-06，`main` = `a8667f7`）

範圍（`GetSamplingExecuteContext`）已立法（`law/coverage.txt`：`GetSamplingExecuteContextUseCase.java`、`SamplingExecuteContextView.java`、`SamplingExecuteContextResponse.java` 都登記在 `specs/sampling-batch/`）。程式照契約的 `text` 在做，不是缺陷，不記漏網（`AGENTS.md` §5.0.2）。

| 項目 | 現況 | 怎麼查的 |
|---|---|---|
| 領域 | `ProjectVersion.qualityThreshold` 是 `BigDecimal`，建立與更新時只收 1～10 的整數（RP-CRT-03、D-046）；草稿可以是 null，發布時必須有（RP-PUB-04） | `ReviewProject.java:115`、`specs/review-project/usecases.yaml` |
| 專案的輸入與明細 | `int`（`specs/review-project/usecases.yaml:70,117,303`）；範例斷言 `qualityThreshold: 7` | 同上 |
| 抽選執行脈絡 | `usecases.yaml:220` 是 `text`；`http.yaml:23` 是 `text`（不可為 null） | `specs/sampling-batch/` |
| 程式送什麼 | `toPlainString()`，例如 `"5"`；沒有品質線時送 null | `GetSamplingExecuteContextUseCase.java:52-54` |
| 為什麼 null 沒被契約擋 | 現有的範例與測試用到的專案都帶品質線 5，經過 HTTP 的回應沒有出現過 null | `specs/review-project/examples.yaml:24` 的 `draft_project` |
| 規格範例 | 執行頁的範例都沒有斷言 `qualityThreshold` | `specs/sampling-batch/examples.yaml:271-312` |
| `api-spec.md` §9.1 | 回應範例沒有 `qualityThreshold`，也沒有 `projectStatus`、`versionNo`、`scoreSheetId` | `docs/03-contracts/api-spec.md:766` |
| 前端 | 產生的型別是 `string`；`sampling.service.ts:73` 是 `string \| null`；頁面顯示 `qualityThreshold \|\| '尚未提供'`；單元測試的假資料是 `'85.00'`、`'未設定'`，這兩個值程式都不會送 | `sampling-execute-page.component.ts:105`、兩支 spec |
| `ruleSummary` | 文字裡內嵌「品質門檻／品質線：5」或「未設定」 | `GetSamplingExecuteContextUseCase.java:125` |

### 對照權威文件（D-128）

這題是改輸出的型別，不是照程式立規則。依據：D-046（品質線是 1～10 的整數）、D-019（可以沒有品質線）、UI-006 頁面規格第 168 行（脈絡要顯示品質線）、D-134 第 8 點。

## 建議

| 題號 | 內容 | 建議 |
|---|---|---|
| G-1 | 型別 | **`int`，可為 null**：`usecases.yaml` 的輸出欄位表寫 `int`（輸出欄位表不寫可否為 null，與 `scoreSheetId` 同）；`http.yaml` 寫 `'int?'`，因為草稿專案可以沒有品質線，程式本來就會送 null |
| G-2 | 規則 | 新增 SB-CTX-05：「qualityThreshold 是專案目前版本的品質線（整數）；沒有品質線時是 null」。來源 D-046、D-019 |
| G-3 | 範例 | `context_of_an_active_project_without_batches` 加斷言 `qualityThreshold: 5`；新增一個：草稿專案沒有給品質線時，`absent: [qualityThreshold]`。在現在的程式上會不會紅，起草修法時實跑確認，紅的凍結在 `known-test-failures.txt` |
| G-4 | HTTP 契約的過渡形狀 | 照 D-094 第 10 點走三步：修法 PR 加新形狀（`qualityThreshold: 'int?'`），新舊兩種都標 `transition: D-136`；建構 PR 改程式；收尾的修法 PR 刪舊形狀 |
| G-5 | null 的涵蓋 | 新形狀可為 null，收尾之後契約閘門要求 null 與非 null 都觀察到（`specs/README.md` 第七節第 5 點）。建構 PR 補一個經過 HTTP、草稿專案沒有品質線的測試 |
| G-6 | `ruleSummary` | **不動**：它是給人看的文字，不是這一題 |
| G-7 | `api-spec.md` §9.1 | 修法 PR 一起補上 `projectStatus`、`versionNo`、`scoreSheetId`、`qualityThreshold`（數字），與 `http.yaml` 一致 |
| G-8 | 前端 | 修法 PR 只登記 `contract-lag.txt`（`law-check` P4）；收尾之後的前端建構 PR 重新產生型別，`sampling.service.ts` 改 `number \| null`，頁面在 null 時顯示「尚未提供」（品質線最小是 1，`\|\|` 不會誤判，但改成明確判斷 null），單元測試的假資料改成程式真的會送的值（`5`、`null`） |
| G-9 | 分批 | 修法 PR（裁決、`usecases.yaml`、範例、`http.yaml` 新形狀、`api-spec.md` §9.1、`contract-lag.txt`）→ 後端建構 PR（改型別、補 null 的 HTTP 測試、解凍範例）→ 收尾的修法 PR（刪舊形狀）→ 前端建構 PR |

## 守不到的

- 前端怎麼顯示只有前端單元測試守；E2E 的 standalone 身分是院區管理者，會走到執行頁，但沒有斷言品質線的顯示。
- `ruleSummary` 裡的品質線文字和這個欄位是兩份，沒有檢查兩者一致。
