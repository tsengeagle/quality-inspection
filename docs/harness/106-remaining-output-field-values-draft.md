# 草稿 106：其餘 81 個沒有範例斷言過值的輸出欄位（未立題事項第 27 項）

狀態：**已裁決**（負責人 2026-12-14：W-1～W-7 都照建議）。本文件不是律法；各批的修法紀錄見第四節。

來源：D-160 第 1 點（偵測器先列出，補完後改成 `required`）、第 4 點（有規則依據的先補）；D-161 處理完題目清單第 28 題的 9 個之後，`spec_lint` 列出的剩 81 個（2026-12-14，`main` = `3ecb8958`）。

這份只做**盤點與分類**：每個欄位的值由哪條規則決定、還是沒有規則。沒有執行測試；各批修法時才實測值並做弄壞實驗（D-160、D-161 的作法）。

## 一、分類

依「值由什麼決定」分七類。分類是讀規格（`usecases.yaml`、`model.yaml`）判斷的；同一個欄位名稱在不同 use case 可能分在不同類。

| 類 | 意思 | 個數 | 要不要先裁決 |
|---|---|---|---|
| 甲 | 已經有規則寫得出它的值，只是沒有範例斷言 | 9 | 不用，直接補 |
| 乙 | 照抄別處的值（同一筆資料在另一支查詢、或建立它的命令已經有規則） | 33 | 要一句「與…相同」的規則 |
| 丙 | 時間：某個動作發生的那一刻，或指派時輸入的期限 | 10 | 要（比照 D-161 的 SB-EXE-S11） |
| 丁 | 作業頁脈絡的提交參照與分數、案件最新的提交 | 17 | 要，而且是實質的規則 |
| 戊 | 稽核紀錄的識別碼、類型、操作者名稱 | 8 | 要；識別碼可能登記為不要求 |
| 己 | 分派候選人的顯示名稱與角色 | 3 | 要（比照 RC-ACX-06） |
| 庚 | 作答的 `derivedScore` | 1 | 要先查計分的規則 |
| | 合計 | **81** | |

### 甲：已經有規則（9 個）

| use case | 欄位 | 規則 |
|---|---|---|
| `GetCaseAssignmentContext` | `currentReviewer`、`currentRereviewer` 的 `displayName`、`displayLabel`、`assignedAt`（6） | RC-ACX-06：目前的醫師；人員目錄找不到時用 userId |
| `GetRevisionHistory` | `entries.supersededBySubmissionId` | `review-submission/model.yaml`：SUPERSEDED 的提交指向取代它的提交 |
| `ListAuditTrails` | `content.hospitalId` | RC-AUD-06、RC-AUD-07：只列操作者院區（或 `SYSTEM_ADMIN` 指定的院區）的紀錄 |
| `GetReviewProjectDetail` | `scoreSheetVersionRef` | RP-BND-S1：綁定時輸入的評分表版本 |

### 乙：照抄別處的值（33 個）

| 組 | 欄位 | 值從哪裡來（建議的規則） |
|---|---|---|
| 專案列表 | `ListReviewProjects` 的 `items.` `name`、`description`、`status`、`medicalRecordTypes`、`qualityThreshold`、`initialReviewWeight`、`rereviewWeight`、`versionNo`、`versionPublished`、`scoreSheetVersionRef`（10） | 與同一個專案的 `GetReviewProjectDetail` 相同（比照 SB-EXP-01 的寫法） |
| 評分表列表 | `ListScoreSheetSummaries` 的 `items.` `status`、`versionNo`（2）；`sectionCount`、`itemCount`（2） | 前兩個與評分表詳情相同；後兩個是章節數、題目數（計數，沒有規則） |
| 案件的來源 | `GetReviewCaseDetail` 的 `projectId`、`batchId`、`medicalRecordType`、`sourceCaseKey`、`scoreSheetVersionRef`（5）；`GetCaseAssignmentContext` 的 `projectId`、`batchId`、`hospitalId`、`medicalRecordType`、`sourceCaseKey`（5） | 建立案件的批次與那一筆病歷（SB-EXE-S2 寫了院區與病歷類型；專案、批次、病歷代碼、評分表版本沒有寫） |
| 專案名稱 | `GetCaseAssignmentContext`、`ListSamplingBatches`（`content.`）、`GetSamplingExecuteContext` 的 `projectName`（3）；`GetReviewCaseDetail` 的 `projectName`（`SYSTEM_ADMIN` 的形狀，RC-DTV-04 只列了欄位）（1） | 專案的名稱。**要裁決**：專案改名之後，批次列表顯示的是現在的名稱還是執行時的名稱（見 W-2） |
| 專案版本 | `GetSamplingBatchDetail`、`ExportSamplingBatchResult`（`detail.`）的 `ruleSnapshot.projectVersionId`、`ListSamplingBatches` 的 `content.projectVersionId`（3） | 執行時專案目前版本的識別碼（SB-EXE-S9 只寫了版本號與評分表版本） |
| 其他 | `GetSamplingExecuteContext` 的 `versionNo`（1） | 專案目前版本的版本號 |
| | `GetRevisionHistory` 的 `caseId`（1） | 輸入的 `caseId` |

### 丙：時間（10 個）

| use case | 欄位 | 值（建議） |
|---|---|---|
| `GetReviewCaseDetail` | `assignedAt` | 指派初審醫師那一刻（改派之後？見 W-3） |
| | `closedAt`、`cancelledAt` | 結案、取消那一刻 |
| | `submissions.submittedAt` | 那一份提交送出那一刻（草稿是 null） |
| | `initialReviewContext.basedOnVersion.submittedAt`、`rereviewContext.basedOnVersion.submittedAt` | 同上（那一份提交的） |
| `GetSubmissionDetail` | `createdAt` | 開始作答（建立草稿）那一刻 |
| `ExportReport` | `rows.closedAt` | 結案那一刻 |
| `GetCaseAssignmentContext` | `reviewerDueAt`、`rereviewerDueAt` | 指派或改派時輸入的期限（`effectiveDueAt` 已有規則 RC-ACX-06） |

D-161 的作法：規則寫在決定時間的命令上，查詢的範例補斷言。範例的時鐘是固定的，斷言寫得出確切的值。

### 丁：作業頁脈絡的提交參照與分數（17 個）

| 欄位 | 現在的規則 |
|---|---|
| `initialReviewContext` 的 `basedOnVersion.submissionId`、`.revisionNo`、`.status`、`currentSubmission.revisionNo`、`editableSubmission.revisionNo`、`initialReviewerId`、`initialTotalScore`、`finalScore`（8） | 只有 RC-DTV-03 說盲審時沒有分數；**值沒有規則** |
| `rereviewContext` 的同類欄位（`initialReviewerId` 已有斷言）（7） | 同上 |
| `GetReviewCaseDetail` 的 `latestInitialSubmissionId`、`latestRereviewSubmissionId`（2） | api-spec §10.2「最新複審 submission ID，無複審時為 null」；use case 沒有規則 |

這些是作業頁決定「改哪一份、根據哪一版」的依據，與 D-161 的 `blocked` 不同，不是另一個欄位的改寫。程式（`GetReviewCaseDetailUseCase`，讀程式，沒有實測）：`currentSubmission` 是操作者自己的草稿，沒有草稿時是自己最新的已提交；`editableSubmission` 是自己的草稿；`basedOnVersion` 是自己最新的已提交；複審脈絡的 `initialTotalScore` 是最新已提交的初審的分數，找不到時用案件的 `initialReviewScore`。

草稿 104 第 2.3 節說「`initialTotalScore`、`finalScore`、`basedOnVersion` 有規則」：起草本文件時查過，`usecases.yaml` 只有盲審時「沒有」的規則，沒有值的規則。**更正為沒有規則。**

### 戊：稽核紀錄（8 個）

| use case | 欄位 |
|---|---|
| `GetCaseLifecycle` | `entries.id`、`entityId`、`entityType`、`hospitalId`、`actorUserName`（5） |
| `ListAuditTrails` | `content.id`、`entityType`、`actorUserName`（3） |

- `id`：系統產生的紀錄識別碼，對外沒有意義，也沒有後續步驟用得到，`save` 用不上（D-160 第 2 點）。
- `entityId`、`entityType`：紀錄所屬的案件或提交（D-134 立了 `entityType` 的列舉，沒有寫哪一筆是哪一種）。
- `hospitalId`（生命週期）：案件的院區。
- `actorUserName`：操作者的名稱（D-144 只寫了欄位存在）。

### 己：分派候選人（3 個）

`ListCaseAssignmentCandidates` 的 `candidates.displayName`、`displayLabel`、`role`。RC-ACX-06 對「目前的醫師」寫了人員目錄的名稱與找不到時的替代，候選人沒有寫；`role` 沒有規則（推測是輸入的 `role`）。

### 庚：計分（1 個）

`GetSubmissionDetail` 的 `answers.derivedScore`。api-spec 的範例有值，`usecases.yaml` 沒有說它怎麼算。要先查評分表的計分規則（`score-sheet`、RC-SCR 一類）能不能直接引用，引用得到就移到甲。

## 二、要裁決的

| 題號 | 題目 | 選項 | 建議 |
|---|---|---|---|
| W-1 | 分批的順序 | 依上面的類，一批一張修法 PR | **甲 → 乙、丙、己、庚（可以一張）→ 丁 → 戊**。甲不用裁決先做；丁是實質的規則，單獨一批 |
| W-2 | 專案改名之後，批次列表、執行頁、分派頁的 `projectName` | **A** 一律是專案現在的名稱（推測是程式現況，要實測）。**B** 批次記下執行時的名稱（要改程式） | **A**，實測後確認。需求書與頁面規格沒有說要保留執行時的名稱 |
| W-3 | 案件詳情的 `assignedAt` 在改派之後 | 是最後一次指派初審醫師的時間，還是第一次（要實測程式） | 先實測再提 |
| W-4 | 乙類的寫法 | **A** 每組一條「與 X 相同」的規則（比照 SB-EXP-01）。**B** 每個欄位各自寫值 | **A**：值已經由別處的規則決定，重寫一次只會讓兩處不一致 |
| W-5 | 丁類 | **A** 照程式現況寫成規則（第一節的描述），每個欄位補斷言；起草時逐一實測，並對照 UI-012、UI-013 的頁面規格。**B** 延後 | **A**，下一份草稿（107）單獨處理 |
| W-6 | 戊類的 `id` | **A** 登記 `unasserted`，理由是「系統產生、對外沒有意義的識別碼」——D-160 第 3 點只允許延後的行為與固定值，要擴大登記的範圍（修法）。**B** 寫規則「不重複、非空」，再讓執行器能斷言「有值」 | **A**；B 要改執行器，換到的保證很小 |
| W-7 | 全部補完之後 | 把 `spec-profile.yaml` 的 `output_values` 改成 `required`（D-160 第 1 點） | 照做，最後一批一起 |

## 三、沒有查的

- 每個欄位的實際值都沒有實測；乙、丙兩類的「與…相同」也是讀規格推的。
- 庚類沒有查計分的規則在哪裡。
- 丁類對照 UI-012、UI-013 的頁面規格還沒有做。

## 四、各批的進度

| 批 | 內容 | 修法紀錄 | 個數（剩下） |
|---|---|---|---|
| 1 | 甲（已有規則，不用裁決） | `law/amendments/2026-12-14-output-field-values-batch-a.json` | 9（81 → 72） |
| 2 | 乙、丙、己、庚（D-162） | `law/amendments/2026-12-14-d162-output-field-values-batch-b.json` | 47（72 → 25） |
| 3 | 丁（D-163，草稿 107） | `law/amendments/2026-12-14-d163-work-context-values.json` | 17（25 → 8）；型別拆開後實際補了 27 個 |
| 4 | 戊（D-164）；`output_values` 改成 `required` | `law/amendments/2026-12-14-d164-audit-output-values.json` | 8（8 → 0）；其中 `id` 2 個登記不要求 |

第 1 批實測（2026-12-14，`main` = `f5d8cbe2`）：

- 分派頁的目前醫師：範例設定不了人員目錄的 `findByUserId`（`model.yaml` 只宣告了 `findCandidates`），範例裡一律找不到，`displayName`、`displayLabel` 是 userId；斷言的是 RC-ACX-06「找不到時用 userId」那一半。找得到時的名稱要把 `findByUserId` 宣告成埠的操作，併到己類一起處理。`assignedAt` 是指派那一刻（範例時鐘 09:00:00Z）。
- 修訂歷程：被取代的提交 `supersededBySubmissionId` 是新提交的 id，新提交是 null（RS-INV-04）。
- 稽核軌跡：每一筆的 `hospitalId` 都是 H-01（RC-AUD-06、RC-AUD-07）。
- 專案詳情：`scoreSheetVersionRef` 等於綁定時輸入的 `scoreSheetVersionId`（RP-BND-S1）。

弄壞實驗：改壞 4 處程式（分派頁找不到時的名稱與指派時間、修訂歷程的 `supersededBySubmissionId`、稽核軌跡的 `hospitalId`、專案摘要的 `scoreSheetVersionRef`），新斷言的 6 個範例全部變紅，沒有其他範例變紅；程式已還原。

第 2 批實測（2026-12-14，`main` = `05c1ad18`）：見 D-162 的 Relationship / Evidence。與第一節的分類不同的地方：

- 庚類的 `derivedScore` 已有規則（RC-INV-08，題目分數），改列甲類，只補 RC-SBV-04 引用。
- W-2 不必實測：專案發布後不能修改（RP-UPD-01），批次只對已發布的專案執行，執行後不會改名。
- W-3 實測：改派後 `assignedAt` 是改派的時間（最後一次）。
- 草稿沒有列到、實測才發現的兩件事寫進 D-162：案件的 `scoreSheetVersionRef` 在開始初審前是 null（RC-STI-S7）；`projectVersionId` 是「專案 id-v版本號」（SB-EXE-S13）。

弄壞實驗：改壞 15 處程式（改派初審與複審的指派時間、取消與兩種結案的時間、初審提交的 createdAt、projectVersionId 的形式、評分表列表的 itemCount、候選人的 role、作答的 derivedScore、分派頁的 sourceCaseKey 與 rereviewerDueAt、批次列表的 projectName、修訂歷程的 caseId、專案摘要的 description），新斷言的範例都變紅；另外變紅的是共用同一個摘要類別的詳情範例（評分表 7 個、專案 4 個）。程式已還原。

第 3 批：見草稿 107 與 D-163。弄壞實驗改壞 9 處程式（初審的 editableSubmission、複審的 currentSubmission、「只看自己的提交」、hasDraft、closedRevisionException、initialSubmissionRevisionNo、複審脈絡的 finalScore 與 scoreSheetVersionId、latestRereviewSubmissionId），新範例 7 個都變紅，另有 1 個既有的 HTTP 範例變紅；程式已還原。

第 4 批：見 D-164。`actorUserName` 起草時沒有想到的問題：範例的執行器把 userId 當名稱傳入，斷言分不出「寫的是名稱」與「誤寫成 userId」；負責人選擇讓範例的操作者能寫 `name`（執行器的修改）。
