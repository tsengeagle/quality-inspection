# 草稿 81：分頁的四個欄位寫進輸出欄位表

狀態：**已裁決（D-132，2026-12-06）**。負責人對 P-1～P-5 全部照建議裁決。本文件不是律法。

來源：題目清單「做完的題目留下、還沒有立題的事項」第 12 項（D-123 第 6 點留下）：「分頁的四個欄位沒有寫進 `usecases.yaml` 的輸出欄位表（`page`、`size`、`totalElements`、`totalPages`；案件列表、稽核軌跡、抽選批次列表都一樣）。」

## 查到的事實（2026-12-06，`main` = `51fefd8`）

範圍（`ListReviewCases`、`ListAuditTrails`、`ListSamplingBatches`）都已立法。程式的行為與權威文件一致，只是規格的輸出欄位表沒有寫出來。沒有找到缺陷，不記漏網（`AGENTS.md` §5.0.2）。

| 項目 | 現況 | 怎麼查的 |
|---|---|---|
| 輸出欄位表 | 三支查詢的 `output.fields` 都只有 `content`。匯出（`ExportReport`）的表有四個分頁欄位，是唯一寫齊的 | 讀 `specs/review-case/usecases.yaml`、`specs/sampling-batch/usecases.yaml` |
| HTTP 契約 | 三個端點的 `http.yaml` 都有 `page`、`size`、`totalElements`、`totalPages`，型別是 `int` | 讀 `http.yaml` |
| 範例 | 已經在用這四個欄位：`SYSTEM_ADMIN` 的封閉範例（D-123）在 `only` 的 `.` 列了它們，另有範例斷言 `totalElements: 0`。範例引用表裡沒有的欄位，沒有任何檢查擋下 | 讀 `examples.yaml`；`grep totalElements specs` |
| 程式 | 三支都回 `application.common.Page`：`page` 負數當 0；`size` 不是正數時是 20、最大 100；`totalPages = ceil(totalElements / size)` | 讀 `ReviewCaseQueryCriteria`、`AuditTrailQueryCriteria`、`SamplingBatchQueryCriteria`、`Page` |
| 預設值的規則 | `ListSamplingBatches` 有（SB-LST-04）。**`ListReviewCases`、`ListAuditTrails` 沒有**，`ListReviewCases` 的輸入有註解寫「page、size 的預設值與上限沒有規則，也沒有範例」 | 讀 `usecases.yaml` |
| 試改 | 把四個欄位加進三張表：`spec_lint`（照 CI 的參數）通過；後端 `./gradlew cleanTest check` 的結果見最後一節 | 本機試改，沒有提交 |

### 對照權威文件（D-128）

這題是照程式現況補寫規格，所以逐項對照：

| 內容 | 權威文件 | 與程式一致嗎 |
|---|---|---|
| 有分頁的列表的形狀 `{ content, page, size, totalElements, totalPages }`，`page` 從 0 起算 | D-096 第 5 點；`api-spec.md` §3.7 | 一致 |
| 案件列表的預設值：第 0 頁、每頁 20、上限 100 | D-066 第 4 點（建構 PR 的說明） | 一致 |
| 抽選批次：`size` 預設 20、上限 100 | D-086；`api-spec.md` §9.5；SB-LST-04 | 一致 |
| 稽核軌跡的預設值與上限 | **沒有找到**。D-071 第 6 點只列了輸入的名稱；`api-spec.md` §14.2 只寫「有分頁的列表」 | 程式是 0、20、100，與另外兩支相同 |

## 建議

| 題號 | 內容 | 建議 |
|---|---|---|
| P-1 | 輸出欄位表 | 三支查詢的 `output.fields` 在 `content` 之後加 `page`、`size`、`totalElements`、`totalPages`，型別都是 `int`，寫法照 `ExportReport`。`output.source` 加本裁決 |
| P-2 | 兩支沒有預設值規則的查詢 | **A（建議）**：比照 SB-LST-04，`ListReviewCases` 新增 RC-LST-09、`ListAuditTrails` 新增 RC-AUD-05：「`size` 沒有給或不是正數時是 20，最大 100；`page` 從 0 開始，負數當成 0；輸出的 `page`、`size` 是實際使用的值；`totalPages` 是 `totalElements` 除以 `size` 無條件進位」。稽核軌跡沒有權威文件寫出數值，照程式立、與另外兩支一致，在規則的 `source` 註明。刪掉 `ListReviewCases` 輸入上「沒有規則」的註解。**B**：這一題只做 P-1，預設值另外立題 |
| P-3 | 範例（選 P-2 的 A 時） | 每支查詢一個範例：資料 3 筆、`size: 2`、`page: 1`，斷言 `page: 1`、`size: 2`、`totalElements: 3`、`totalPages: 2`、`content` 有 1 筆；再一個 `size: 0`、`page: -1` 的範例斷言 `page: 0`、`size: 20`；`size: 500` 斷言 `size: 100`。抽選批次的 SB-LST-04 現在沒有範例的話一起補 |
| P-4 | 範例引用表裡沒有的欄位卻沒被擋下 | **這一題不處理**，記在「守不到的」。要擋的話是 `spec_lint` 的新檢查，另外立題 |
| P-5 | PR | 一張修法 PR（`usecases.yaml` 兩個目錄、範例、decision-log）。程式現在就符合，不需要建構 PR。不動 `http.yaml`（契約本來就有） |

## 守不到的

- 範例的 `then.output`、`only` 可以引用輸出欄位表沒有的欄位，沒有檢查（P-4）。這一題就是這樣漏掉的：範例早就在用這四個欄位，表卻只有 `content`。
- 其他查詢的輸出欄位表與 HTTP 契約之間有沒有同樣的落差，沒有逐一核對。
- 有分頁的列表以外的查詢（`{ items }` 的列表）不在範圍內。

## 試改的結果

- `spec_lint --design-docs docs/02-ddd --testing-docs docs/04-testing`：試改前後輸出相同，**通過**。
- 後端 `./gradlew cleanTest check`（JDK 17）：**BUILD SUCCESSFUL**，2075 個測試案例，約 3 分鐘。
- 試改沒有提交，已還原。
