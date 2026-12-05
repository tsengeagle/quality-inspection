# 草稿 70：抽選批次的 `finishedAt`、執行脈絡的 `projectStatus`

狀態：**已裁決**（2026-12-05，負責人指示 J-1～J-6 全部照建議）。條文是 D-121（修法 PR #281）。

**進度（2026-12-05）**：建構已做——後端補了進行中批次的測試（三個狀態各讀列表、明細、匯出，`finishedAt` 都是 null，沒有別的欄位是 null）；前端重新產生型別、「專案狀態」顯示中文（草稿、啟用中、已停用）。把三個過渡標記暫時拿掉跑全量後端測試：`enforced-problems: 0`（收尾的修法 PR 會是綠的）。原文：2026-12-05 起草，題目清單第 20 題。本文件不是律法；題號只在本文件使用（J-1～J-6）。

## 一、問題

兩件事，都在 `specs/sampling-batch/http.yaml`：

1. **`finishedAt` 寫必有，進行中的批次是 null。** D-120 的閘門上線時，`SamplingBatchStatus` 的 `STARTED`、`COLLECTING_CANDIDATES`、`SAMPLING` 三個值觀察不到，登記在 `specs/enum-values-unobserved.txt`。當時試過補測試：把批次存成進行中的狀態再讀明細，契約比對判不符（`$.data.finishedAt` 不可為 null）。
2. **`execute-context` 的 `projectStatus` 寫 `text`。** 實際只有 `ProjectStatus` 的三個值。D-115、D-118 都沒有處理到。

## 二、現況（讀程式查過的）

### 2.1 進行中的批次，現在沒有任何行為會留下來

| 查的地方 | 結果 |
|---|---|
| `ExecuteSamplingUseCase`、`RetrySamplingBatchUseCase` | 整個 use case 一個交易：`SamplingBatch.start` → 收集 → 選案 → `complete` → `save`。存進去的時候已經是 `COMPLETED` |
| `SamplingBatch.start` 的呼叫點 | 只有上面兩個 |
| `SamplingBatch.fail` 的呼叫點 | 沒有（`model.yaml` 的 `deferred_behaviors` 已經寫明：`FAILED` 沒有任何行為寫入，D-086 第 1 點） |
| 排程抽選（`SCHEDULED`） | 沒有任何行為使用（D-086 第 7 點） |

所以**題目清單第 20 題說「契約缺陷」說得太重**：以現在走得到的行為來說，批次的 `finishedAt` 一定有值，契約寫 `text` 沒有錯。不符只發生在測試直接把資料存成進行中的狀態時。

### 2.2 但是程式與資料表都當它們會出現

| 查的地方 | 結果 |
|---|---|
| 資料表 `finished_at` | 可為 null |
| `SamplingBatch.reconstitute` | 接受任何狀態與 null 的 `finishedAt` |
| `GetSamplingExecuteContextUseCase.isExecuting` | 最新的批次是這三個狀態時，回 `executing: true` |
| 前端執行頁 | 有 `EXECUTING` 模式與「抽選執行中」的提示；`executing` 是 true 時進入 |
| 前端批次列表、執行結果區 | `finishedAt` 是 null 時顯示 `-` 或不顯示（畫面模型本來就是 `string \| null`） |

也就是：模型、資料表、讀取端、前端都為「進行中的批次」留了位置，只有寫入端還沒有做（等母體來源的介接與排程）。

### 2.3 同類的值現在怎麼被觀察到

`FAILED`、`SCHEDULED` 也是沒有行為會產生的值，現在是靠測試直接存資料觀察到的（`SamplingControllerApiTest`）。所以「用存進去的資料觀察到不了的狀態」在這個目錄已經有前例。

### 2.4 `finishedAt` 出現的四個位置

| 位置 | 進行中的批次會不會出現 | 要不要改 |
|---|---|---|
| 批次列表 `items[].finishedAt` | 會 | 看 J-1 |
| 批次明細 `finishedAt` | 會 | 看 J-1 |
| 匯出 `batch.finishedAt` | 會 | 看 J-1 |
| 執行脈絡 `postExecuteSummary.finishedAt` | **不會**：只有 `COMPLETED`、`FAILED` 才有 `postExecuteSummary`，這兩個狀態都有完成時間 | 不改 |

題目清單寫「四處」，實際受影響的是三處。

### 2.5 `projectStatus`

- 後端：`project.getStatus().name()`，值就是 `review-project` 的 `ProjectStatus`（`DRAFT`、`ACTIVE`、`DEACTIVATED`）。
- 前端：執行頁的摘要直接把這個字串顯示在「專案狀態」（`sampling-execute-page.component.ts`），畫面上看到的是英文代碼。這與 E-12 是同一類的現象。讀程式得到的，沒有在畫面上實測。
- 契約可以寫 `enum review-project.ProjectStatus`（D-115 的跨目錄寫法）。三個值現在都已經被觀察到（#277 補的測試），不會多出觀察不到的值。

## 三、要裁決的

| 題號 | 題目 | 選項 | 建議 |
|---|---|---|---|
| J-1 | 批次的 `finishedAt`（列表、明細、匯出三處） | A：改成可為 null（`'text?'`）。B：維持必有，三個狀態留在觀察不到的清單，等排程或非同步抽選立法時再處理 | **A**。模型、資料表、讀取端、前端都已經當它可為 null，只有契約說必有；改了之後契約才擋得住「進行中的批次讀出來壞掉」。代價見 J-2 |
| J-2 | 改成可為 null 之後，null 怎麼被觀察到 | A：測試直接存進行中的批次再讀（比照 `FAILED`、`SCHEDULED` 的前例）。三處都要各觀察到一次 null。B：不補，登記例外 | **A**。涵蓋檢查要求 null 與非 null 都出現過；不補的話閘門直接擋。三個狀態順便被觀察到，清單的 3 行可以刪掉 |
| J-3 | `postExecuteSummary.finishedAt` | A：不改（只有完成或失敗才有摘要）。B：一起改成可為 null | **A**。改了反而要造一個觀察不到的 null |
| J-4 | `projectStatus` | A：改成 `enum review-project.ProjectStatus`。B：維持 `text` | **A**。與 D-115、D-118 一致；值都已經觀察到 |
| J-5 | 前端「專案狀態」顯示英文代碼 | A：前端建構時補中文對照（用列舉當鍵，少一個值編譯失敗，比照 D-118 第 7 點）。B：不處理，另外立題 | **A**。文字我會先擬，請負責人審 |
| J-6 | 分批 | 一：修法 PR——契約三處 `finishedAt` 改可為 null、`projectStatus` 改列舉、前端落後清單登記受影響的端點、裁決與修法紀錄。**同一個 PR 要不要帶測試**見下面的說明。二：建構 PR——後端補三個進行中批次的測試、清單刪 3 行；前端重新產生型別、補對照、清落後清單 | 照左列 |

### J-6 的順序問題（要先知道）

契約一改成可為 null，涵蓋檢查就要求觀察到 null；但補測試的檔案（`SamplingControllerApiTest`）不是律法，不能放進修法 PR。兩個 PR 之間閘門會是紅的。既有的解法有兩個：

| 做法 | 說明 |
|---|---|
| 過渡標記（D-101） | 修法 PR 把三個端點標 `transition: D-nnn`（不檢查涵蓋），建構 PR 補測試，再一個收尾的修法 PR 拿掉標記。三個 PR，與 D-119 相同 |
| 先建構、後修法 | 不可行：測試先加的話，契約還是必有，比對直接判不符 |

所以實際是**三個 PR**：修法（帶過渡標記）→ 建構 → 收尾修法，與 D-119 相同。

**清單的 3 行要在第一個修法 PR 就刪掉**（查過）：`SamplingBatchStatus` 只被列表、明細、匯出這三個端點用到，三個都標過渡之後，這個列舉在過渡期間不在 D-120 的檢查範圍，清單留著會被判為「可以刪掉」。收尾的修法 PR 拿掉標記時，建構 PR 的測試已經讓三個值都被觀察到，不需要再登記。

| PR | 內容 |
|---|---|
| 1. 修法 | 契約三處 `finishedAt` 改 `'text?'` 並標過渡；`projectStatus` 改列舉；清單刪 3 行；前端落後清單登記；裁決與修法紀錄 |
| 2. 建構 | 後端：三個端點各補進行中批次的測試。前端：重新產生型別、「專案狀態」的中文對照、清落後清單 |
| 3. 收尾修法 | 拿掉三個過渡標記 |

## 四、沒有驗證的

- 沒有在畫面上實測「專案狀態」顯示的是英文代碼，是讀程式得到的。
- 匯出與列表在進行中的批次會不會有別的欄位也是 null（先前的實驗只讀了明細，3 個問題都是 `finishedAt`）。起草修法時要對三個端點各跑一次。

## 五、看到但不在本題範圍的

同樣的搜尋還看到幾個寫 `text` 的欄位：`medicalRecordType`、`entityType`、`reportType`、`samplingPolicy`、`failureReason`。它們是不是該立成列舉、之前的裁決有沒有處理過，沒有查，本題不處理。
