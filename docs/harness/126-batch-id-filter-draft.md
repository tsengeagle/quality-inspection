# 草稿 126：UI-007「批次代碼」的篩選沒有作用（題目清單「還沒有立題的事項」第 29 項）

狀態：**已裁決**（負責人 2026-12-16：「草稿126照建議裁決」，條文是 D-185）。寫條文與做建構時多決定的事在 D-185 第 6 點。

來源：負責人 2026-12-16：「繼續下一項」。第 29 項來自草稿 113 的 F-5，D-170 第 8 點把它移出 UI-007 的頁面規格，列進題目清單，註記「建議排前面」。

## 一、範圍與做法

- 範圍：UI-007 抽選批次列表的篩選列，只處理「批次代碼」這一個欄位，以及它連帶的篩選標籤、網址參數、服務送出的參數。

  | 層 | 檔案 | 律法狀態（`law/coverage.txt`） |
  |---|---|---|
  | 前端篩選列 | `features/sampling/batch-list/components/batch-filter-bar/batch-filter-bar.component.ts` | `legislated` → `specs-ui/batch-list-page/` |
  | 前端頁面 | `features/sampling/batch-list/sampling-batch-list-page.component.ts` | `legislated` → `specs-ui/batch-list-page/` |
  | 前端服務 | `features/sampling/services/sampling.service.ts` | 不在 `@problem-side` |
  | 後端 controller | `interfaces/rest/SamplingController.java` | `legislated` → `specs/sampling-batch/` |
  | 後端 use case | `application/sampling/ListSamplingBatchesUseCase.java` | `legislated` → `specs/sampling-batch/` |

- 不在這份草稿：篩選列上「專案代碼」要輸入完整的 projectId（F-4）；頁面規格 §5.3 其他還沒有做的篩選欄位（F-5）。這兩件建議列進題目清單，不在這次處理（P-4）。
- 這次做的（2026-12-16，`main` = `218d3a8c`）：
  - 讀了上面五個檔案、`api-spec.md` §9.5、§9.6、UI-007 頁面規格 §5.3 與第 532 行、`specs-ui/batch-list-page/rules.yaml`、`specs/sampling-batch/examples.yaml`、D-170 第 8 點。
  - **後端實測**：在 `SamplingControllerApiTest` 暫時加一個測試。先建一個專案並抽選一次，然後以 `HOSPITAL_MANAGER` 送 `GET /sampling-batches?batchId=NO-SUCH-BATCH`。量完已刪掉，沒有提交。
- **沒有做的**：
  - 沒有開真的瀏覽器接真的後端。
  - 前端那一側是讀程式得到的，另外有既有的單元測試佐證：`sampling-batch-list-page.component.spec.ts` 第 118～125 行檢查 `getBatches` 收到 `batchId`。這次沒有另寫 Karma 探測。

## 二、現況

### F-1 後端不認得 `batchId`（實測）

| 送出 | 回應 |
|---|---|
| `GET /sampling-batches?batchId=NO-SUCH-BATCH`（`HOSPITAL_MANAGER`，本院有 1 個批次） | `200`，`totalElements: 1`，回的是那個批次（`batchId` 是另一個 UUID） |

- 一個不存在的批次代碼，後端照樣回整份清單，沒有錯誤也沒有篩選。
- controller 的 `@RequestParam` 只有 `projectId`、`status`、`executionMode`、`hospitalId`、`page`、`size`。Spring 不認得的參數直接略過。
- 草稿 113 當時只讀了程式，這次是第一次實際送請求，結果與讀程式的推論相同。

### F-2 前端照樣送，並且顯示篩選標籤（讀程式）

一條路徑從輸入到畫面：

1. 篩選列：輸入「批次代碼」→ 按「查詢」→ 送出 `{ projectId, batchId }`，兩個都先去掉前後空白。
2. 頁面 `onFilterChange`：把 `batchId` 寫進網址（`?batchId=…&page=`）。
3. 頁面讀網址 → `filters.batchId` → `getBatches({ batchId })`。
4. 服務：`batchId` 有值時加進查詢參數，然後送出。
5. 畫面：`activeFilterChips` 顯示「批次：…」；清單是後端回的整份清單（F-1）。

使用者看到的是：上面寫「批次：X」，下面列著所有批次，包含不是 X 的。篩選看起來有作用，實際上沒有。這是第 29 項原本的描述，這次確認了。

### F-3 沒有任何頁面用網址帶 `batchId` 進 UI-007

- 導到 `/sampling/batches` 的只有兩處：`sampling-execute-page.component.ts` 第 315 行、`demo-entry-page.component.ts` 第 124 行。兩處都不帶查詢參數。
- 所以網址的 `batchId` 只會由這一頁自己的篩選列寫入。拿掉它不影響別的頁面。
- 不要與「查看案件」混淆：那是導到 `/cases?batchId=`（UI007-PAGE-08），UI-009 的 `ListReviewCases` 認得 `batchId`（RC-LST 的條件）。這次不動它。

### F-4 「專案代碼」要輸入完整的 projectId（讀程式，不在這次範圍）

- 篩選列的「專案代碼」是自由輸入的文字，原樣當作 `projectId` 送出。後端用它做完全相符的比對（`ListSamplingBatchesUseCase` 第 26～31 行）。
- projectId 是 UUID，畫面上的清單沒有顯示它（表格顯示專案名稱）。實際上使用者很難用。
- 頁面規格 §5.3 寫的是 `project | select / autocomplete`。
- 這次沒有實測。

### F-5 頁面規格 §5.3 的其他篩選欄位都沒有做（讀文件與程式）

§5.3 是「建議篩選欄位」，列了八個：

| 欄位 | 後端（§9.5） | 前端 |
|---|---|---|
| project | 有（`projectId`） | 有，但是自由輸入（F-4） |
| hospital | 有（只有 `SYSTEM_ADMIN` 有效，D-047） | 沒有 |
| batch status | 有（單選） | 用頁籤代替（UI007-PAGE-04） |
| execution mode | 有 | 沒有 |
| startedAt 區間 | 沒有（D-086 第 11 點） | 沒有 |
| finishedAt 區間 | 沒有 | 沒有 |
| retryOfBatchId | 沒有 | 沒有 |
| **batchId** | **沒有** | **有（只在畫面上）** |

只有 batchId 是「前端做了、後端沒有」。其他都是兩邊一致：要嘛都有，要嘛都沒有，或者前端少做。

## 三、對照權威文件（D-128）

| 文件（依權威順序） | 寫了什麼 | 與現況 |
|---|---|---|
| `decision-log.md` | 沒有一條裁決要求以 batchId 篩選批次清單。D-170 第 8 點把「篩選有沒有作用」移出 UI-007 的規格，列進題目清單 | — |
| `api-spec.md` §9.5 `GET /sampling-batches` | 查詢參數是 `projectId`、`hospitalId`、`status`、`executionMode`、`page`、`size`。**沒有 `batchId`** | 後端相符；前端多送一個參數 |
| `api-spec.md` §9.6 `GET /sampling-batches/{batchId}` | 以 batchId 取單一批次的詳情 | 存在，但 UI-007 頁面規格第 532 行寫明這一頁不開這條流程 |
| `specs/sampling-batch/examples.yaml`（後端律法） | 列表的規則（SB-LST）沒有以 batchId 篩選的範例 | 後端相符 |
| UI-007 頁面規格 §5.3（`docs/05-ui/`，權威順序第 7） | 「建議篩選欄位」包含 `batchId | text | 精準查詢` | 前端照著做了欄位，但 api-spec（第 5）沒有這個參數 |
| `specs-ui/batch-list-page/rules.yaml`（前端律法） | 第 6 行：「篩選有沒有作用……不在這一份（D-170 第 8 點）」 | 篩選的效果不在律法裡 |

結論：

- 權威較高的 `api-spec.md` 沒有這個參數，後端照它做，是對的。
- 頁面規格 §5.3 只是「建議」，而且權威較低。前端照著做了欄位，卻沒有後端可以接。
- 這是前端多做了一個接不到的功能，不是後端漏做。

## 四、律法狀態與漏網紀錄

- 五個檔案裡四個是 `legislated`。但前端律法明文把「篩選有沒有作用」排除在外（`rules.yaml` 第 6 行，D-170 第 8 點）。後端律法沒有這個參數，而後端也確實沒有。
- 所以這個缺陷落在「已立法的檔案裡、明文不立法的行為」。依 D-128，要記漏網的是「範圍當時已立法」的缺陷；這件事當時被明文排除，也已經列在題目清單。
- **建議不在 `12-escaped-defects.md` 記漏網**（P-5）。

## 五、要決定的事

### P-1 怎麼處理「批次代碼」（建議 A）

| 選項 | 做什麼 | 要改的律法與文件 | 代價 |
|---|---|---|---|
| **A. 前端拿掉** | 篩選列拿掉「批次代碼」欄位。頁面不讀網址的 `batchId`，不顯示「批次：」標籤。服務的 `getBatches` 不再送 `batchId`（介面的欄位一起拿掉） | `specs-ui/batch-list-page/` 加規則與範例；頁面規格 §5.3 那一列註記「不提供」 | 小，只有前端 |
| B. 後端加篩選 | `GET /sampling-batches` 加 `batchId`（完全相符）。controller、use case、repository 查詢都要改 | `api-spec.md` §9.5；`specs/sampling-batch/` 加 SB-LST 的範例；前端規格也要加一列 | 中，前後端都要改；後端律法要改 |
| C. 改用詳情端點 | 輸入批次代碼時改打 `GET /sampling-batches/{batchId}`，把單筆結果當成一列 | 違反頁面規格第 532 行（這一頁不開詳情流程）；查不到時是 404，要另立畫面規則 | 中，而且頁面的形狀變了 |

建議 A，理由：

1. 與權威較高的 `api-spec.md` 一致，不必改後端的律法。
2. batchId 是 UUID，人不會手打。清單的「批次」欄顯示的就是 batchId（`batchName` 暫以 batchId 代替），要找一個批次，在清單上找比打 UUID 實際。
3. 沒有其他頁面以網址帶 `batchId` 進來（F-3），拿掉不影響別的流程。
4. 如果以後真的需要以批次代碼精準查詢，再走 B。那時要先改 `api-spec.md`，屬於後端的新功能，不是修缺陷。

### P-2 律法怎麼寫（建議：改 `specs-ui/batch-list-page/`，一張 `law+build`）

在 `specs-ui/batch-list-page/rules.yaml` 加一條規則，例如：

> UI007-PAGE-11：篩選列只有「專案代碼」一個輸入欄位，沒有「批次代碼」。篩選標籤只列出會送給後端的條件（狀態、專案）。網址的 `batchId` 不讀、不送給後端、不顯示標籤。

配兩、三列範例：

- 篩選列上沒有 `batch-filter-batch-id`；
- 網址帶 `?batchId=X` 時，送給服務的條件沒有 `batchId`，也沒有「批次：X」標籤；
- 按「查詢」送出的事件沒有 `batchId`。

第 6 行的說明改成「篩選『專案代碼』的效果（F-4）……不在這一份」，讓批次代碼這一件由新規則管。

這是修改既有的規格，照 D-184 開一張 `law+build:` PR：規格與程式在同一張，修法紀錄宣告 `carries_build`。

預計的 PR 安排：

| 順序 | PR | 內容 |
|---|---|---|
| ① | `law: D-185 …` | 裁決（decision-log）與題目清單 |
| ② | `law+build: D-185 …` | `rules.yaml` 的新規則與範例、`ui-rules.generated.ts`、執行器的新列、篩選列／頁面／服務的修改、頁面規格 §5.3 的註記 |

`coverage.txt` 不用改，檔案已經是 `legislated`。

### P-3 頁面規格 §5.3 的 batchId 那一列（建議：留著，註記「不提供（D-185）」）

- 不刪，以保留歷史；備註欄改成「不提供：後端沒有這個參數（api-spec §9.5），見 D-185」。
- 其他還沒做的欄位（F-5）不在這次動。

### P-4 F-4（專案代碼要打 UUID）與 F-5（其他建議欄位）（建議：各列一項進題目清單，這次不做）

- F-4 是使用上的缺陷。要做成選單或自動完成，得先有一個「可選的專案清單」，牽涉角色的資料範圍。
- F-5 是頁面規格的建議，要不要做由負責人排。

### P-5 漏網紀錄（建議：不記）

理由見第四節。

## 六、預計的驗證（裁決之後）

- 執行器的新列對上現在的程式要變紅：篩選列有那個欄位、網址的 `batchId` 被送出並顯示標籤。
- 改程式之後：新列變綠；前端單元測試、Playwright 全部通過；後端不動。
- 弄壞實驗，至少三個，要被執行器抓到：
  1. 篩選列加回「批次代碼」欄位；
  2. 頁面重新讀網址的 `batchId` 並交給服務；
  3. 篩選標籤加回「批次：」。
