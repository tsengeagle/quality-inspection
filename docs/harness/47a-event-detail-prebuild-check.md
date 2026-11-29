# 事件的 `detail`：建構前的唯讀查證

狀態：**唯讀查證**（2026-11-28，main = `02811a3`）。**D-098 尚未生效**（修法 PR #201 等簽章；條文以該分支的 `decision-log.md` 為準）。本文件不是律法，沒有修改任何程式、規格或測試。

補的是草稿 `47-event-detail-draft.md` 第七節「起草時沒有確認的」前四件（交接文件第 F 節、J-2 第 5 項）。第五件「基底建構子怎麼換、是否一次改完」是範圍的決定，負責人指示動工前再確定，不在這裡。

## 一、怎麼查的

| 件 | 作法 | 限制 |
|---|---|---|
| 1 事件的分類 | 把 `domain/**/event/` 底下 32 個事件檔（不含基底 `DomainEvent`）的內容全部印出來逐一讀，只略去 import、Javadoc 與單行的 getter | 沒有執行程式 |
| 2 前端 | 列出前端 `src/app` 裡所有的 HTTP 呼叫，並在 `src`、`e2e`、proxy 設定裡找稽核端點的路徑 | 沒有啟動前端 |
| 3 測試的涵蓋 | 找出 `src/test` 裡所有碰到 `getDetail()` 或 `detail` 的檔案（18 個），逐一看每一處斷言比的是哪個事件、是不是整個字串 | 沒有執行測試；只算「斷言」，沒有算「有執行到」 |
| 4 `BigDecimal` | 讀程式確認哪些事件帶 `BigDecimal`、值從哪裡來 | **沒有實測**，見第五節 |

## 二、第 1 件：32 個事件逐一確認

### 結論

**分類與草稿 47 事實 2 完全相同**：`String.format` 17、字串相加 4、Jackson 5、由 use case 傳入 1、沒有 `detail` 5，合計 32；有 `detail` 的是 27 個。每一個事件歸在哪一類也相同。

### 逐一的內容

型別欄：`str` 是包在引號裡的字串；`num` 是不包引號的 `BigDecimal`；`int` 是 `%d` 或 Jackson 輸出的整數；`bool` 是布林。「值是 null 時」只在與一般情況不同時才寫。

| # | 事件類別 | action | 方式 | `detail` 的鍵（依輸出順序）與型別 | 備註 |
|---|---|---|---|---|---|
| 1 | `ReviewProjectActivated` | `ACTIVATED` | 無 | — | |
| 2 | `ReviewProjectCreated` | `CREATED` | 無 | — | |
| 3 | `ReviewProjectDeactivated` | `DEACTIVATED` | 無 | — | |
| 4 | `ReviewProjectDraftUpdated` | `DRAFT_UPDATED` | 無 | — | |
| 5 | `ReviewProjectVersionPublished` | `VERSION_PUBLISHED` | 無 | — | |
| 6 | `ScoreSheetBoundToProject` | `SCORE_SHEET_BOUND` | 相加 | `scoreSheetId` str | |
| 7 | `ScoreSheetDraftCreated` | `DRAFT_CREATED` | 相加 | `projectId` str | |
| 8 | `ScoreSheetDraftUpdated` | `DRAFT_UPDATED` | 相加 | `projectId` str | |
| 9 | `ScoreSheetVersionPublished` | `VERSION_PUBLISHED` | 相加 | `projectId` str | |
| 10 | `CaseClosedWithoutRereview` | `CASE_CLOSED_WITHOUT_REREVIEW` | use case 傳入 | `finalScore` num | 字串在 `CloseWithoutRereviewUseCase` 第 46 行以 `String.format` 組好 |
| 11 | `InitialReviewCompleted` | `INITIAL_REVIEW_COMPLETED` | format | `projectId` str、`submissionId` str、`reviewerId` str、`totalScore` num、`qualityThreshold` num | `qualityThreshold` 是 null 時輸出 `null`（有測試釘住） |
| 12 | `InitialReviewFixed` | `INITIAL_REVIEW_FIXED` | format | `submissionId` str | |
| 13 | `RereviewCompleted` | `REREVIEW_SUBMITTED` | format | `rereviewScore` num、`finalScore` num | 類別名稱與 action 不同 |
| 14 | `RereviewStarted` | `REREVIEW_STARTED` | format | `submissionId` str | `rereviewerId` 是事件的屬性，不在 `detail` |
| 15 | `RereviewerAssigned` | `REREVIEWER_ASSIGNED` | format | `rereviewerId` str；改派時多一個 `reassignment` bool（固定是 `true`） | **鍵的有無看條件**：指派時沒有 `reassignment` 這個鍵，不是 `false`。`dueAt` 是屬性，不在 `detail` |
| 16 | `ReviewCaseAssigned` | `ASSIGNED` | format | `reviewerId` str、`dueAt` str（`Instant.toString()`，UTC） | |
| 17 | `ReviewCaseClosed` | `CASE_CLOSED_AFTER_REREVIEW` | format | `submissionId` str | 類別名稱與 action 不同 |
| 18 | `ReviewCaseEscalatedToRereview` | `CASE_ESCALATED_TO_REREVIEW` | format／常數 | **兩種形狀**：`onFix` 是 `score` num、`threshold` num；`manual` 是常數 `{"trigger":"manual"}` | 鍵名（`score`、`threshold`）與事件屬性的名稱（`initialScore`、`qualityThreshold`）不同 |
| 19 | `ReviewCaseReopened` | `REOPENED` | format | `reviewerId` str、`dueAt` str | |
| 20 | `InitialReviewStarted` | `INITIAL_REVIEW_STARTED` | format | `reviewerId` str、`submissionId` str | |
| 21 | `ReviewDraftSaved` | `DRAFT_SAVED` | format | `caseId` str、`totalScore` num | entityType 是 `ReviewSubmission` |
| 22 | `ReviewSubmissionSubmitted` | `SUBMITTED` | format | `caseId` str、`totalScore` num、`reviewerId` str | `stage` 是屬性，不在 `detail` |
| 23 | `ReviewCasesSelected` | `CASES_SELECTED` | format | `selectedCount` int | |
| 24 | `SamplingBatchCompleted` | `COMPLETED` | format | `projectId` str、`selectedCount` int、`populationCount` int、`eligibleCount` int、`excludedCount` int | 順序由 D-068 第 3 點規定 |
| 25 | `SamplingBatchFailed` | `FAILED` | format | `failureReason` str | **自由文字，沒有跳脫** |
| 26 | `SamplingBatchStarted` | `STARTED` | format | `projectId` str、`executionMode` str | |
| 27 | `SamplingCandidatesPrepared` | `CANDIDATES_PREPARED` | format | `populationCount` int、`eligibleCount` int、`excludedCount` int | |
| 28 | `RereviewRevised` | `REREVIEW_REVISED` | Jackson | `newSubmissionId` str、`oldSubmissionId` str、`rereviewScore` num、`finalScore` num | `LinkedHashMap` |
| 29 | `ReviewCaseCancelled` | `CANCELLED` | Jackson | `reason` str | 自由文字，有跳脫 |
| 30 | `ReviewCaseReassigned` | `REASSIGNED` | Jackson | `previousReviewerId` str、`newReviewerId` str、`dueAt` str | `dueAt` 先轉成字串再放進 Map；是 null 時輸出 JSON 的 `null` |
| 31 | `ReviewCaseReturned` | `RETURNED` | Jackson | `reason` str | 自由文字，有跳脫 |
| 32 | `ReviewSubmissionRevised` | `REVISED` | Jackson | `caseId` str、`oldSubmissionId` str、`stage` str、`revisionNo` int | entityType 是 `ReviewSubmission` |

### 自由文字

| 事件 | 欄位 | 現在的寫法 | 會不會寫出不合法的 JSON |
|---|---|---|---|
| `ReviewCaseCancelled`、`ReviewCaseReturned` | `reason` | Jackson | 不會 |
| `SamplingBatchFailed` | `failureReason` | `String.format`，沒有跳脫 | 會。**`src/main` 裡沒有任何地方建立這個事件**（找不到 `new SamplingBatchFailedEvent`），所以現在走不到。與草稿 47 事實 3、D-098「查到的潛在缺陷」一致 |

其餘沒有跳脫的字串都是 id、角色或列舉類的值（`projectId`、`submissionId`、`reviewerId`、`rereviewerId`、`caseId`、`scoreSheetId`、`executionMode`）。它們會不會含引號或反斜線，取決於 id 的來源；`reviewerId`、`rereviewerId` 是請求帶進來的。**這次沒有查請求端對這些 id 的格式有沒有限制。**

### 逐一讀才看到、草稿 47 沒有寫的

這些都會影響 D-098 第 3 點「輸出逐字相同」怎麼做：

| # | 事實 | 對建構的影響 |
|---|---|---|
| a | **null 的寫法有兩種。** `String.format` 的 `"%s"` 遇到 null 會輸出帶引號的字串 `"null"`；`%s` 不帶引號時輸出 `null`；Jackson 的 Map 輸出 `null` | 改成 Map 之後，字串欄位是 null 時會從 `"null"` 變成 `null`，不是逐字相同。走不走得到：`ReviewCaseAssigned` 的 `reviewerId`、`dueAt` 在 aggregate 裡有 null 的檢查，走不到；其他事件的字串欄位沒有逐一追 |
| b | `RereviewerAssigned` 的 `reassignment` 是「有條件才有的鍵」 | Map 要照條件決定放不放這個鍵，不能固定放 `false` |
| c | `ReviewCaseEscalatedToRereview` 有兩種形狀，其中 `manual` 的 `detail` 沒有分數 | 兩個工廠方法各建各的 Map |
| d | 鍵名與事件屬性的名稱不一定相同（第 18 項） | Map 的鍵要照現在的字串，不能照 getter 的名稱 |
| e | 時間（`dueAt`）現在是以 `Instant.toString()` 的字串放進 `detail` | D-098 第 2 點允許的值沒有時間；照現在的作法，事件自己先轉成字串再放進 Map 即可，不需要讓序列化的設定處理時間 |
| f | 5 個 Jackson 事件各自 `new ObjectMapper()`，沒有任何設定 | 寫入端專屬的 `ObjectMapper`（D-098 第 5 點）用預設設定，才會與這 5 個現在的輸出相同 |
| g | 4 個事件在 Jackson 的例外上包 `IllegalStateException`（另一個 `ReviewSubmissionRevised` 也是，共 5 處） | 建構後這 5 處會消失；`domain` 的 `IllegalStateException` 剩 `ProjectVersion` 一處 |

## 三、第 2 件：前端有沒有解析稽核的 `detail`

### 結論

**沒有，而且前端根本沒有呼叫稽核的端點。**

### 證據

1. 後端的稽核端點是 `GET /audit-trails`（`AuditController`）。
2. 前端 `src`、`e2e`、proxy 設定裡找不到 `audit-trails`、`auditTrail`、`AuditTrail` 任何一種寫法。
3. 前端 `src/app` 的 HTTP 呼叫全部在四個服務裡，共 27 處，沒有一處指向稽核：

   | 服務 | 呼叫數 | 端點 |
   |---|---:|---|
   | `cases.service.ts` | 20 | 案件列表、詳情、分派、歷程、提交明細、初審與複審的命令 |
   | `sampling.service.ts` | 5 | 批次列表、預估、執行、重跑、執行頁的 context |
   | `report-dashboard.service.ts` | 1 | 儀表板摘要 |
   | `report-export.service.ts` | 1 | 匯出 |

4. `src` 裡出現 `audit` 字樣的地方，去掉角色名稱 `AUDITOR` 之後沒有剩下的。
5. 前端出現的 `detail` 變數都是案件詳情或提交明細的回應，不是稽核紀錄。

27 處與 `docs/review/frontend-http-contract-reconciliation-2026-11-27.md` 記載的前端呼叫數相同。

### 後端有沒有其他地方讀 `detail`

`src/main` 裡呼叫事件的 `getDetail()` 的只有 `AuditTrailListener` 第 35 行（主線 session 核對過：另外兩處同名的呼叫是 `AuditTrailQueryAdapter` 讀 entity、`SamplingBatchExportResult` 自己的方法，都不是事件）；`src/main` 裡的事件監聽者也只有它一個。與草稿 47 事實 5、風險 4 一致。

`src/test` 有一處把 `detail` 當 JSON 解析：`PermanentBlindReviewReadApiTest` 用 `readTree(entry.getDetail()).path("rereviewerId")` 讀 `REREVIEWER_ASSIGNED` 的稽核紀錄（兩處）。它依賴的是「`detail` 是合法的 JSON、有 `rereviewerId` 這個鍵」。

## 四、第 3 件：現有的測試涵蓋了 27 個中的幾個

### 結論

| 涵蓋的程度 | 事件數 |
|---|---:|
| 律法以外的測試，整個 `detail` 字串做相等比對 | 19 |
| 只有規格的範例比對整個字串（律法以外的測試沒有） | 3 |
| **完全沒有任何斷言比對 `detail` 的內容** | **5** |
| 合計 | 27 |

**沒有被釘住的 5 個**：`ScoreSheetBoundToProject`、`ScoreSheetDraftCreated`、`ScoreSheetDraftUpdated`、`ScoreSheetVersionPublished`、`SamplingBatchFailed`。前四個剛好是「字串相加」的那四個。

### 逐一

「範例」是 `specs/review-case/examples.yaml` 透過稽核查詢比對的字串（11 處、8 種 action，與草稿 47 事實 7 相同）。

| 事件 | 律法以外的測試（整個字串相等） | 範例 |
|---|---|:-:|
| `SamplingBatchStarted`、`SamplingCandidatesPrepared`、`ReviewCasesSelected`、`SamplingBatchCompleted` | `domain/SliceEventPropertiesTest` | |
| `ReviewCaseAssigned` | 同上 | ✓ |
| `InitialReviewStarted`、`ReviewDraftSaved`、`InitialReviewCompleted` | 同上 | |
| `ReviewSubmissionSubmitted` | 同上 | ✓ |
| `InitialReviewFixed` | `domain/RereviewSliceEventPropertiesTest`、`FixInitialReviewUseCaseTest` | |
| `ReviewCaseEscalatedToRereview` | `RereviewSliceEventPropertiesTest`（兩種形狀各一） | |
| `RereviewerAssigned` | 同上（指派、改派各一） | |
| `RereviewStarted`、`ReviewCaseClosed` | 同上 | |
| `RereviewCompleted` | 同上 | ✓ |
| `ReviewCaseReturned` | `ReturnInitialReviewUseCaseTest`（含引號、反斜線、換行） | ✓ |
| `ReviewCaseCancelled` | `CancelReviewCaseUseCaseTest`（同上） | ✓ |
| `ReviewSubmissionRevised` | `ReviseInitialReviewUseCaseTest` | |
| `RereviewRevised` | `ReviseRereviewUseCaseTest` | |
| `ReviewCaseReopened` | —（`ReopenInitialReviewUseCaseTest` 用到這個事件，沒有比 `detail`） | ✓ |
| `ReviewCaseReassigned` | —（`ReassignReviewCaseUseCaseTest` 同上） | ✓ |
| `CaseClosedWithoutRereview` | —（`CloseWithoutRereviewUseCaseTest` 同上） | ✓ |
| `ScoreSheetBoundToProject`、`ScoreSheetDraftCreated`、`ScoreSheetDraftUpdated`、`ScoreSheetVersionPublished` | —（各自的 use case 測試用到事件，沒有比 `detail`） | |
| `SamplingBatchFailed` | —（沒有任何測試用到這個類別） | |

### 對照 D-098 第 4 點要求的情況

D-098 第 4 點要求特徵測試包含「有小數的分數、整數的分數、`null`、含引號與換行的文字」。現有的測試已經有的：

| 情況 | 現有的斷言 | 還缺的 |
|---|---|---|
| 有小數的分數 | `85.50`（`ReviewDraftSaved`、`ReviewSubmissionSubmitted`、`InitialReviewCompleted`）、`10.00`（`RereviewCompleted`） | `RereviewRevised`、`CaseClosedWithoutRereview`、`ReviewCaseEscalatedToRereview` 沒有帶小數的例子 |
| 整數的分數 | `20`、`5`、`15` | |
| 分數是 `null` | 只有 `InitialReviewCompleted` 的 `qualityThreshold` | 其餘 6 個帶分數的事件都沒有 |
| 字串欄位是 `null` | 沒有 | 全部（第二節的 a） |
| 含引號、反斜線、換行的文字 | `ReviewCaseReturned`、`ReviewCaseCancelled` | `SamplingBatchFailed`（這是第 3 點寫明的例外，預期值在重構前後不同） |

其他碰到 `detail` 但不算特徵測試的：`SamplingUseCaseTest` 三處只用 `contains` 比部分字串；`CloseRereviewUseCaseTest`、`ReviseRereviewUseCaseTest` 各有一處斷言「不得含分數」；`ScoredDetailMaskTest`、`ListAuditTrailsUseCaseTest`、`PermanentBlindReviewReadApiTest` 驗的是遮罩；`DomainEventBaseTest`、`AuditTrailListenerIntegrationTest` 用測試自己定義的事件。

## 五、第 4 件：`BigDecimal` 的輸出

### 結論

**沒有實測。** 依 Jackson 原始碼的記憶推論：預設設定下兩邊相同，包含科學記號的情況。這一點要在特徵測試裡實際確認，不能當成已驗證。

### 為什麼沒有實測

容器的 Gradle 與 Maven 快取裡沒有 Jackson 的 jar（後端這次沒有建置過）。改從 Maven Central 下載 jar 到暫存目錄來跑一支小程式，被 session 的權限機制擋下，沒有繞過。

### 讀程式得到的事實

1. 帶 `BigDecimal` 的事件有 7 個：

   | 事件 | 欄位 | 現在的輸出方式 |
   |---|---|---|
   | `InitialReviewCompleted` | `totalScore`、`qualityThreshold` | `%s`（`toString()`） |
   | `RereviewCompleted` | `rereviewScore`、`finalScore` | `%s` |
   | `ReviewCaseEscalatedToRereview`（`onFix`） | `score`、`threshold` | `%s` |
   | `ReviewDraftSaved` | `totalScore` | `%s` |
   | `ReviewSubmissionSubmitted` | `totalScore` | `%s` |
   | `CaseClosedWithoutRereview` | `finalScore` | `%s`（在 use case 裡） |
   | `RereviewRevised` | `rereviewScore`、`finalScore` | Jackson，沒有設定的 `ObjectMapper` |

2. 整個 `src/main` 沒有設定 `WRITE_BIGDECIMAL_AS_PLAIN`，也沒有在事件裡用 `toPlainString()`。
3. 現有的測試有一個間接的證據：`ReviseRereviewUseCaseTest` 把 `RereviewRevised`（Jackson）的 `detail` 與「字串相加 `BigDecimal`」的結果做相等比對，而字串相加用的就是 `toString()`。這個測試在 CI 上是通過的，表示至少對它用到的值，Jackson 的輸出等於 `toString()`。它用到的值不是科學記號。
4. 分數會不會是科學記號：`BigDecimal.toString()` 只有在 scale 是負的、或數值非常小的時候才用科學記號。
   - `finalScore` 一律 `setScale(2, HALF_UP)`（`ReviewCase` 第 411、454 行），不會。
   - `totalScore` 經過 `ScoreCalculationService.round`：scale 大於 2 才四捨五入，**scale 是負的會原樣通過**。作答的值是 `new BigDecimal(raw.getAnswerValue())`，使用者送 `1E+1` 這種寫法時 scale 是 -1。總分是怎麼加起來的、加總之後 scale 還是不是負的，**沒有追完**。
   - 從資料庫讀回來的值（欄位是 `precision = 10, scale = 2`）scale 是 2，不會。

### 推論（不是事實）

- Jackson 的 `WRITE_BIGDECIMAL_AS_PLAIN` 預設是關的；關的時候輸出 `BigDecimal.toString()`，開的時候才輸出 `toPlainString()`。所以預設設定下，`%s` 與 Jackson 對同一個 `BigDecimal` 的輸出相同，科學記號也相同。這是憑對 jackson-core 原始碼的記憶寫的，這次沒有打開原始碼或文件核對。
- 順帶一提：`1E+1` 是合法的 JSON 數字。即使走得到，寫出來的仍是合法的 JSON，只是寫法不是一般的小數。

## 六、與草稿 47 不一致的地方

| 草稿 47 | 這次查到的 |
|---|---|
| 事實 2：分類的數字與歸屬 | 相同，沒有不一致 |
| 事實 4：「字串型的 id 都直接包在引號裡，沒有跳脫」 | 相同。補充：字串是 null 時會輸出 `"null"`（第二節的 a），草稿沒有提 |
| 事實 6：前端沒有解析 `detail`（只用關鍵字找過） | 確認，而且更強：前端沒有呼叫稽核端點 |
| 事實 11：「16 個檔案用到 `getDetail()` 或 `detail`」「`SliceEventPropertiesTest`、`RereviewSliceEventPropertiesTest` 逐一比對（17 處）」 | 這次找到 18 個檔案（含律法的 `acceptance/Outcome.java`、`ExampleRunner.java`）；兩個測試類別的 `getDetail()` 呼叫是 9 加 8 共 17 處，相同。補上草稿沒有數的：27 個裡 22 個被釘住，5 個沒有 |
| 事實 8：「範例比對到的 action 是 8 種」 | 相同（11 處） |
| E-5 的備註：科學記號兩邊是否一致，沒有試 | 這次也沒有試成（第五節） |

沒有發現需要更正 D-098 條文的地方。第二節的 a（字串欄位是 null 時的寫法）是 D-098 第 3 點「逐字相同」沒有列出的一種情況，動工時要決定：把它當成第二個例外寫明，或在事件裡維持輸出字串 `"null"`。

## 七、給建構 PR 的特徵測試清單（建議）

依第四節，動工前要補的斷言：

1. 沒有被釘住的 5 個事件各一個（`SamplingBatchFailed` 用不含特殊字元的文字釘現在的輸出，另一個含引號與換行的例子標明是第 3 點的例外）。
2. 只有範例釘住的 3 個（`ReviewCaseReopened`、`ReviewCaseReassigned`、`CaseClosedWithoutRereview`）各補一個單元層級的斷言，這樣不必跑驗收測試就看得到差異。
3. 7 個帶 `BigDecimal` 的事件：小數、整數、null 各一；另加一個 scale 是負的值（例如 `new BigDecimal("1E+1")`），把第五節的推論變成事實。
4. 字串欄位是 null 的情況，至少挑一個 `String.format` 的事件釘住現在的 `"null"`，讓這個差異在重構時被看見而不是被忽略。
5. `RereviewerAssigned` 兩種、`ReviewCaseEscalatedToRereview` 兩種，現有的測試已經有，保留。

## 八、沒有確認的

1. `BigDecimal` 的輸出沒有實測（第五節）。
2. 總分在作答值是負的 scale 時，加總之後會不會仍然是科學記號，沒有追完。
3. 字串欄位是 null 的情況，除了 `ReviewCaseAssigned` 之外，其他事件走不走得到沒有逐一追。
4. 請求端對 `reviewerId`、`rereviewerId` 等 id 的格式有沒有限制，沒有查；所以「id 類的值不會含需要跳脫的字元」仍然是推定（草稿 47 第七節第 6 項）。
5. `Map` 經過沒有設定的 `ObjectMapper` 序列化之後，跳脫的寫法與現在 5 個 Jackson 事件是否相同（草稿 47 第七節第 5 項）：它們現在就是這樣做的，推定相同，沒有試。
6. 測試的涵蓋只看斷言，沒有執行測試，也沒有確認這些測試現在都是通過的（交接文件記載 `02811a3` 上後端測試全過）。
7. `docs/02-ddd/domain-events.md` 寫出的 `detail` 內容與這裡的表是否一致，沒有核對。

## 九、負責人的裁決（2026-11-29）

第二節的 a 與第六節最後一段（字串欄位是 null 時的寫法）：負責人 2026-11-29 認為應該以 null 空值或 `""` 來比對，**不維持現在帶引號的 `"null"`**。

- 現在的 `"null"` 是缺陷：讀稽核紀錄的人分不出「值是 null」與「值是四個字母的字串 null」。
- 兩個寫法裡，起草者建議 **JSON 的 `null`**：它是 D-098 第 2 點允許的值、是 Jackson 對 Map 的預設輸出、與現在 5 個 Jackson 事件（例如 `ReviewCaseReassigned` 的 `dueAt`）一致；`""` 會和真的輸入了空字串混在一起，也要在序列化時另外處理。負責人若要 `""`，請在條文寫入前指示。
- 這是 D-098 第 3 點「輸出逐字相同」的**第二個例外**（第一個是不合法的 JSON 改為合法）。特徵測試照第七節第 4 項釘住現在的 `"null"`，並標明重構之後的預期值是 `null`。
- 要寫進 D-098 的條文才生效。D-098 的修法 PR #201 還沒有簽章，可以在簽章前改它的分支（改了要重算雜湊）；或在建構前另立一個裁決。**寫在哪裡待負責人決定。**
