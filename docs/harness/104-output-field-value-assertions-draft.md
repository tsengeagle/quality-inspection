# 草稿 104：輸出欄位的值有沒有範例斷言過（M-7 的盤點）

狀態：**已裁決**（負責人 2026-12-13：V-1～V-6「全部照建議」）。條文是 D-160；修法帶入的內容與本草稿不同的地方見第六節。本文件不是律法。

來源：草稿 102 的 M-7。變異測試看到 135 個資料類別的存活變異裡，107 個是驗收範例有讀到那個欄位、但沒有任何範例斷言它的值。M-7 的建議是「先盤點」。負責人 2026-12-12 同意做這份盤點。

這份盤點不用變異測試的數字，直接從規格算：輸出欄位表列了哪些欄位、範例斷言過哪些。

## 一、現在的閘門管到哪裡

| 檢查 | 管什麼 | 管不到什麼 |
|---|---|---|
| D-103 | 每條規則要有範例 | 輸出欄位不是規則 |
| D-123、D-137 | `SYSTEM_ADMIN` 讀得到的查詢要有封閉的範例（`only`：只能有這些欄位） | 只管欄位在不在，不管值 |
| D-133、D-148 | 範例斷言的欄位要在輸出欄位表裡；use case 的輸出與 HTTP 契約一致 | 反方向不管：欄位表列了、沒有範例斷言 |
| HTTP 契約（`http.yaml`） | 回應的形狀與型別 | 值 |

所以一個欄位可以在規格的欄位表裡、在 HTTP 契約裡、程式也有回傳，卻沒有任何範例說它應該是什麼值。把它的值改掉，沒有任何律法會變紅。

## 二、查到的事實（2026-12-12，`main` = `575f0b86`）

### 2.1 做法

用程式讀四個目錄的規格（借用 `spec_lint` 的解析，沒有改它）：

1. 每支 use case 的輸出欄位表（`output.fields`），把物件與清單照 `output_types` 展開到最底層的欄位（下稱「葉欄位」）。
2. 每個範例的 `when` 與 `observe` 裡，結果是成功的執行，取它 `output` 斷言到的欄位路徑。用 `[欄位=值]` 挑清單元素也算斷言了那個欄位。
3. 一個葉欄位只要有任何一個成功的範例斷言過它（或它底下的欄位），就算有。

沒有執行任何測試。

### 2.2 數字

| | use case | 葉欄位 | 有範例斷言過值 | 沒有 |
|---|---|---|---|---|
| 查詢 | 23 | 282 | 189 | 93 |
| 命令 | 15 | 46 | 33 | 13 |
| 合計 | 38 | 328 | 222（68%） | **106** |

另外 15 支 use case 沒有輸出欄位表（多半是沒有回傳內容的命令），不在表內。14 支 use case 的葉欄位全部有範例斷言過。

### 2.3 沒有斷言的 106 個，依性質分

| 性質 | 個數 | 說明 |
|---|---|---|
| 識別碼 | 28 | 例如 `batchId`、`projectId`、`newSubmissionId`。其中由系統產生的，範例通常用 `save` 存起來給後面的步驟用；值錯了後面的步驟會失敗，算是間接驗到。這份盤點沒有把 `save` 算成斷言，所以這一類高估 |
| 時間 | 16 | 例如 `assignedAt`、`closedAt`、`startedAt`。範例有固定的時鐘，寫得出斷言 |
| 延後或固定值 | 14 | 規格的延後清單裡的欄位：`previewReady`、`executing`、`failureReason`、`retryOfBatchId`、`samplingPolicy`、`attachmentRefsJson` 等。目前是固定值或永遠沒有值 |
| 顯示用的名稱 | 11 | `displayName`、`displayLabel`、`actorUserName`、`projectName` |
| 其他的值 | 37 | 見下。這一類最需要看 |

「其他的值」裡我認為比較重要的（判斷，不是查證）：

| 欄位 | 為什麼重要 |
|---|---|
| `ExportReport` 的 `summary.overdueCases`、`rereviewRate`、`overdueRate` | 報表的統計數字。同一組數字在 `GetDashboardSummary` 有斷言，匯出這一條沒有 |
| `GetReviewCaseDetail` 的 `initialReviewContext`／`rereviewContext` 的 `blocked`、`initialTotalScore`、`finalScore`、`basedOnVersion`，以及 `owner` | 作業頁用來決定能不能操作、顯示什麼分數。草稿 102 點名的 `RereviewBootstrapView` 就是這一塊 |
| `SaveRereviewDraft` 的 `totalScore`、`SubmitInitialReview` 的 `status` | 命令回傳的結果 |
| `ExportSamplingBatchResult` 的 15 個 | 整支匯出只有 1 個成功的範例，19 個葉欄位只斷言了 4 個。規格說它「內容與詳情相同」，但沒有範例確認 |
| `ListSamplingBatches` 的 `eligibleCount`、`excludedCount`、版本 | 列表上的計數 |

### 2.4 逐支 use case 的清單

| use case | 種類 | 成功的範例 | 有斷言／葉欄位 | 沒有範例斷言過值的欄位 |
|---|---|---|---|---|
| `ExportReport` | 查詢 | 23 | 19／23 | `rows.closedAt`、`summary.overdueCases`、`summary.rereviewRate`、`summary.overdueRate` |
| `GetCaseAssignmentContext` | 查詢 | 11 | 9／23 | `projectId`、`projectName`、`batchId`、`hospitalId`、`sourceCaseKey`、`medicalRecordType`、`currentReviewer.displayName`、`currentReviewer.displayLabel`、`currentReviewer.assignedAt`、`currentRereviewer.displayName`、`currentRereviewer.displayLabel`、`currentRereviewer.assignedAt`、`reviewerDueAt`、`rereviewerDueAt` |
| `GetCaseLifecycle` | 查詢 | 14 | 4／9 | `entries.id`、`entries.entityType`、`entries.entityId`、`entries.actorUserName`、`entries.hospitalId` |
| `GetReviewCaseDetail` | 查詢 | 31 | 28／49 | `projectId`、`batchId`、`medicalRecordType`、`sourceCaseKey`、`assignedAt`、`closedAt`、`cancelledAt`、`latestInitialSubmissionId`、`latestRereviewSubmissionId`、`scoreSheetVersionRef`、`submissions.submittedAt`、`initialReviewContext.blocked`、`initialReviewContext.basedOnVersion`、`initialReviewContext.initialReviewerId`、`initialReviewContext.initialTotalScore`、`initialReviewContext.finalScore`、`rereviewContext.blocked`、`rereviewContext.basedOnVersion`、`rereviewContext.initialTotalScore`、`rereviewContext.finalScore`、`owner` |
| `GetRevisionHistory` | 查詢 | 26 | 8／10 | `caseId`、`entries.supersededBySubmissionId` |
| `GetSubmissionDetail` | 查詢 | 24 | 11／13 | `attachmentRefsJson`、`createdAt` |
| `ListAuditTrails` | 查詢 | 29 | 9／13 | `content.id`、`content.entityType`、`content.actorUserName`、`content.hospitalId` |
| `ListCaseAssignmentCandidates` | 查詢 | 6 | 4／7 | `candidates.displayName`、`candidates.displayLabel`、`candidates.role` |
| `ReviseInitialReview` | 命令 | 5 | 6／7 | `newSubmissionId` |
| `ReviseRereview` | 命令 | 3 | 6／7 | `newSubmissionId` |
| `SaveInitialReviewDraft` | 命令 | 9 | 3／4 | `stage` |
| `SaveRereviewDraft` | 命令 | 4 | 2／4 | `stage`、`totalScore` |
| `StartRereview` | 命令 | 2 | 0／1 | `submissionId` |
| `SubmitInitialReview` | 命令 | 5 | 3／5 | `caseId`、`status` |
| `CreateReviewProject` | 命令 | 4 | 1／2 | `projectId` |
| `GetReviewProjectDetail` | 查詢 | 27 | 11／12 | `scoreSheetVersionRef` |
| `ExecuteSampling` | 命令 | 5 | 0／1 | `batchId` |
| `ExportSamplingBatchResult` | 查詢 | 1 | 4／19 | `detail.projectId`、`detail.executionMode`、`detail.populationCount`、`detail.eligibleCount`、`detail.excludedCount`、`detail.retryOfBatchId`、`detail.failureReason`、`detail.startedAt`、`detail.finishedAt`、`detail.ruleSnapshot.projectVersionId`、`detail.ruleSnapshot.projectVersionNumber`、`detail.ruleSnapshot.scoreSheetVersionId`、`detail.ruleSnapshot.samplingPolicy`、`detail.selectedCases.hospitalId`、`detail.selectedCases.medicalRecordType` |
| `GetSamplingBatchDetail` | 查詢 | 4 | 13／19 | `retryOfBatchId`、`failureReason`、`startedAt`、`finishedAt`、`ruleSnapshot.projectVersionId`、`ruleSnapshot.samplingPolicy` |
| `GetSamplingExecuteContext` | 查詢 | 8 | 7／15 | `projectName`、`versionNo`、`ruleSummary`、`previewReady`、`executing`、`executeFailed`、`previewStats`、`postExecuteSummary` |
| `ListSamplingBatches` | 查詢 | 12 | 10／18 | `content.projectName`、`content.eligibleCount`、`content.excludedCount`、`content.projectVersionId`、`content.projectVersionNumber`、`content.retryOfBatchId`、`content.startedAt`、`content.finishedAt` |
| `RetrySamplingBatch` | 命令 | 0 | 0／1 | `batchId` |
| `CreateScoreSheetDraft` | 命令 | 4 | 0／1 | `scoreSheetId` |
| `PublishScoreSheetVersion` | 命令 | 2 | 0／1 | `scoreSheetVersionId` |

### 2.5 順帶發現：七個型別在欄位表裡沒有展開

欄位表引用了、但 `output_types` 沒有宣告的物件型別：

| 目錄 | 型別 |
|---|---|
| `review-case` | `AnswerDetail`、`SubmissionRef` |
| `review-project` | `ReviewProjectSummary` |
| `sampling-batch` | `PostExecuteSummary`、`PreviewStats` |
| `score-sheet` | `ScoreSheetSummary`、`Section` |

有的用 `note` 寫「每一項的欄位與某某輸出相同」。後果是這些型別底下有哪些欄位，機器讀不到：D-133 的檢查只到第一層，這份盤點也只能把它們當成一個欄位算（底下有任何斷言就算有）。所以 2.2 的數字在這七個型別上是低估的。

### 2.6 完整變異測試的佐證（2026-12-12 補）

2.1～2.4 是只讀規格算出來的。負責人跑完完整的變異測試之後（草稿 102 第七節），「都殺不掉」的變異裡有一批正好落在這份盤點指的地方：把輸出的值改掉，兩輪測試都沒有發現。

| 位置 | 沒有被斷言的值 | 筆數 |
|---|---|---|
| 抽選執行頁（`GetSamplingExecuteContext`） | 是否執行中、規則摘要的內容、失敗時的說明 | 10 |
| 抽選批次 | `finishedAt`、`excludedCount`、規則快照的摘要、重讀後的已選案件 | 4 |
| 案件的分派頁、案件詳情 | 兩個「為什麼不能操作」的代碼 | 2 |
| 匯出 | 結案時間 | 2 |
| 提交 | `attachmentRefsJson` | 2 |
| 其他 | 候選人排序的次序、列表的「等我處理」旗標、執行頁回應的兩個時間欄位 | 4 |

另外「只有其他測試殺得掉」的資料類別有 216 筆（範例沒有斷言、靠不是律法的測試），集中在案件詳情與作業頁（`RereviewBootstrapView`、`ReviewCaseDetailView`、`GetReviewCaseDetailUseCase`）。沒有逐筆對回 2.4 的欄位清單。

**只寫不讀的欄位**：提交自己的 `updated_at`。領域物件會更新、保存時寫進資料表，但沒有任何查詢輸出它。負責人 2026-12-12 裁決留著當資料庫層的維運資訊；它不是輸出欄位，不在這份草稿要處理的範圍，記在這裡是因為判讀時一起查到。

### 2.7 重算（2026-12-13，`main` = `fcf8a98`）

2.2～2.4 量在 `575f0b86`，之後 D-156、D-158、D-159 補了範例。這次把算法寫成腳本留下來（原本的沒有留），在兩個版本各跑一次。

- 腳本：`docs/review/tools-2026-12-13/output_field_assertions.py`（借用 `spec_lint` 的解析，沒有改它）。逐欄位的結果：同目錄的 `output-field-assertions-fcf8a98.tsv`。
- 沒有執行任何測試。

| | use case | 葉欄位 | 有範例斷言過值 | 沒有 |
|---|---|---|---|---|
| 2.2 的數字（`575f0b86`） | 38 | 328 | 222 | 106 |
| 腳本，`575f0b86` | 38 | 331 | 224 | 107 |
| 腳本，`fcf8a98` | 38 | 331 | 224（68%） | **107** |

1. **腳本與 2.2 差 3 個葉欄位，來源查到了**：`GetReviewCaseDetail` 的 `variants.metadata`（`SYSTEM_ADMIN` 拿到的形狀）多出 `caseStatus`、`projectName`、`updatedAt`，2.2 沒有算 variants。前兩個有斷言、`projectName` 沒有，所以是 331／224／107。其餘 23 支 use case 的清單與 2.4 逐支相同。
2. **三次修法沒有改變這份盤點**：兩個版本的葉欄位、有沒有斷言逐欄位相同，只有成功範例的個數變多（六支 use case 各多 1～2 個）。D-156、D-158、D-159 補的多半是被拒絕的範例，或成功但沒有多斷言輸出欄位的範例。所以 2.3、2.4 仍然是現況，只要在 `GetReviewCaseDetail` 加一個 `projectName`。
3. **`save` 能補回的很少（V-2 的量）**：把 `examples.yaml` 裡所有 `run` 步驟的 `save`（含 fixture 與 `given`）算進去，107 個裡只有 7 個有被存下來：`StartRereview.submissionId`、`ReviseInitialReview.newSubmissionId`、`ReviseRereview.newSubmissionId`、`CreateReviewProject.projectId`、`ExecuteSampling.batchId`、`CreateScoreSheetDraft.scoreSheetId`、`PublishScoreSheetVersion.scoreSheetVersionId`。2.3 說識別碼那 28 個「高估」，實際上只有這 7 個；其餘的識別碼是查詢輸出裡的 `projectId`、`batchId` 這一類，沒有被存下來，也沒有被斷言。V-2 選 A 之後還剩 100 個。
4. 這次的限制：`save` 沒有檢查存下的變數後面有沒有用到；走 HTTP 的步驟的 `save` 沒有算；「只斷言到上層」（例如 `content: []`）不算斷言了底下的欄位。

## 三、要裁決的題目

題號只在本文件有效。

| 題號 | 內容 | 選項 | 建議 |
|---|---|---|---|
| V-1 | 要不要加偵測器：每個葉欄位至少有一個成功的範例斷言它的值，否則要登記理由 | A 加，擋下。B 加，只列出不擋。C 不加，靠定期的變異測試看 | **B 起步，補完之後改 A**。一次擋下要先處理 106 個，量大；先列出可以馬上看到數字，也擋得住新增的欄位變多 |
| V-2 | `save` 算不算斷言 | A 算（存起來而且後面的步驟有用到）。B 不算 | **A**。系統產生的識別碼寫不出固定的值，後面的步驟用得到就是驗到了 |
| V-3 | 延後或固定值的 14 個怎麼處理 | A 登記為不要求（與 `deferred_behaviors` 對應）。B 照現在的固定值寫斷言 | **A**。B 等於把還沒決定的行為立法 |
| V-4 | 先補哪些 | A 2.3 節「比較重要的」那幾組先補，其餘跟著 V-1 的清單慢慢補。B 106 個一次補完 | **A** |
| V-5 | 七個沒有展開的型別 | A 在 `output_types` 補上宣告。B 不動 | **A**。不補的話 V-1 的檢查在這些型別上是瞎的 |
| V-6 | 「至少一個範例」夠不夠 | A 夠。B 要求每個角色、每種狀態各一個 | **A**。B 的量無法收斂；角色的差異已經由 `visible_to` 與封閉的範例管 |

補範例多半不用新增範例：在既有成功範例的 `output` 多寫幾個欄位就可以。如果補的時候發現程式回的值與權威文件不同，那是缺陷，要記漏網（D-128）。

## 四、這樣做守不到的

- 「有一個範例斷言過」不等於「每種情形都對」。欄位在別的狀態、別的角色下的值仍然沒有人看。
- 斷言的值寫得對不對靠人審。照程式現況寫斷言時要對照權威文件（D-128）。
- 沒有輸出欄位表的 15 支 use case 不在範圍。
- 事件的內容、稽核紀錄的 `detail` 不在這份盤點（另有 D-144、D-145）。

## 五、限制

- 沒有執行測試，也沒有重跑變異測試。草稿 102 的 107 個與這裡的 106 個單位不同（一個是變異，一個是欄位），數字接近是巧合，不能互相驗證。
- `save` 沒有算成斷言，識別碼那 28 個高估；高估多少沒有算。
- 2.3 的分類是我依欄位名稱與型別分的，「延後或固定值」只對了名稱，沒有逐一對照 `deferred_behaviors` 的條文。
- 走 HTTP 的範例斷言的是回應本文的欄位名稱；與輸出欄位表同名時我算進去了，不同名的沒有。
- 我沒有逐一確認這 106 個欄位在程式裡的值是對的。

## 六、裁決與修法帶入的內容（2026-12-13）

負責人對 V-1～V-6 的裁決是「全部照建議」。條文是 D-160。

| 題號 | 裁決 | 修法怎麼做 |
|---|---|---|
| V-1 | B 起步，補完之後改 A | `spec-profile.yaml` 寫 `output_values: list`；`spec_lint` 兩種模式都做了，改成擋下只要把值改成 `required`（另一次修法） |
| V-2 | A | `save` 存下、而且變數在同一個範例裡有用到才算 |
| V-3 | A | 欄位上寫 `unasserted: <理由>`。登記了 15 個，不是本草稿估的 14 個：逐一對照 `deferred_behaviors` 之後多一個 |
| V-4 | A | 先補 20 個，只補「現有的規則說得出它應該是什麼值」的欄位 |
| V-5 | A | 宣告六個型別（另加 `SectionItem`）。`PreviewStats` 沒有宣告：契約寫的是 `'null'`，沒有任何來源說它有哪些欄位 |
| V-6 | A | 一個成功的範例就夠 |

與本草稿不同、或起草時才知道的：

1. **宣告型別之後，沒有斷言的欄位變多**（2.5 說的低估）：登記 15 個、`save` 算 7 個之後是 85 個；宣告型別之後是 110 個（多出 `GetReviewCaseDetail` 的三種提交參照、`ListReviewProjects` 與 `ListScoreSheetSummaries` 每一項的欄位、`GetSubmissionDetail` 的 `answers.derivedScore`）。補了 20 個之後剩 **90 個**，由 `spec_lint` 逐支列出。
2. **2.3「比較重要的」裡有幾組這次沒有補**，因為沒有規則說它的值，照程式寫斷言等於把還沒決定的行為立法：`initialReviewContext`／`rereviewContext` 的 `blocked`、`owner`（D-088 照程式登記的）、批次的 `startedAt`、`finishedAt`。這幾個要先立規則，另立題目清單第 28 題（負責人 2026-12-13：「甲類另外立題」）。作業頁的 `initialTotalScore`、`finalScore`、`basedOnVersion` 有規則，但這次沒有補。
3. 新補的 20 個斷言做了弄壞實驗：六處各改成一個錯的值，對應的六個範例變紅，還原後 750 個全綠。

