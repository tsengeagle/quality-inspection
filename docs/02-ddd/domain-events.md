# Domain Event Catalog v2

## 1. 文件目的

本文件定義品質審查系統中的 domain event catalog，作為以下設計與實作的依據：

- aggregate 完成某業務事實後應發布哪些 domain event
- event 與狀態轉移之間的關係
- audit / outbox / integration event 轉換的上游來源
- read model projection 的業務語意基礎

本文件只處理 **domain event**。  
不處理以下事項：

- notification event
- analytics event
- export event
- UI event
- integration event payload contract

若某事件的核心意義是「通知別的系統」而非「domain 事實成立」，則不應列入本文件。

---

## 2. 設計原則

本系統 domain event 遵守以下原則：

1. domain event 描述的是「業務事實已成立」。
2. domain event 應由 aggregate 狀態改變或業務決策成立後發布。
3. 非法狀態轉移不得發布 domain event。
4. revision event 只會發生於未固定的合法提交結果，且案件未結案、未取消（D-031／032）。
5. `ReviewCaseClosed` 發生後，不應再有新的 `ReviewSubmissionRevised` event。
6. domain event 不等於 integration event；是否對外通知，由 application layer 或 outbox 決定。
7. event catalog 應與 domain model、state machine、一致。
8. 事件的 `eventId` 與 `occurredAt` 由發出事件的 use case 決定（D-092）：`eventId` 取 `IdGenerator`，`occurredAt` 取 use case 注入的時鐘，與同一支 use case 寫入 aggregate 的時間相同。同一支 use case 發出的多個事件 `occurredAt` 相同；稽核紀錄另有寫入序號，同時間的紀錄依發出的順序排列。

---

## 2a. 稽核紀錄的 `detail`（D-098）

- 事件帶的是**結構化的資料**（`Map<String, Object>`），不是 JSON 字串。鍵的順序就是寫出的順序。
- 哪些資料進稽核紀錄、鍵叫什麼，由事件決定（D-070、D-071）；怎麼變成字串，是稽核寫入端的事（`infrastructure/audit/AuditDetailJson`，用專屬的 `ObjectMapper`，不受 HTTP 輸出設定影響）。`domain` 不依賴 Jackson。
- 值只能是字串、整數、`BigDecimal`、布林、`null`；不開放巢狀結構。時間以 ISO-8601 字串放入。
- 值是 `null` 時寫出 JSON 的 `null`（不是字串 `"null"`）。分數照 `BigDecimal` 自己的寫法（`10.00` 仍是 `10.00`）。
- 新增事件時用基底的 `detailOf("鍵", 值, …)` 建立，並在 `EventDetailCharacterizationTest` 加一筆寫出的字串。

---
## 3. Domain Event 分類總覽

本系統 domain event 分為五類：

1. Project and Version Events
2. Sampling Events
3. Review Case Lifecycle Events
4. Submission Events
5. Revision Events

---

## 4. Project and Version Events

---

## 4.1 `ReviewProjectCreated`

### Emitted By
- `ReviewProject`

### 業務意義
建立新的審查專案草稿或初始專案實體。

### 發布條件
- `ReviewProject.create(...)` 成功完成
- `projectId` 已成立

### 最低必要欄位
```json
{
  "eventName": "ReviewProjectCreated",
  "projectId": "RP-001",
  "hospitalId": "H-01",
  "occurredAt": "2026-04-02T02:00:00Z"
}
```

---

## 4.1a `ReviewProjectDraftUpdated`

### Emitted By

* `ReviewProject`

### 業務意義

專案草稿的名稱、說明、病歷類型、品質線或權重已更新。

### 發布條件

* `updateDraft(...)` 成功

### 最低必要欄位（D-090）

`projectId`；另有共用的 `hospitalId`、`occurredAt`、操作者。

---

## 4.1b `ScoreSheetBoundToProject`

### Emitted By

* `ReviewProject`

### 業務意義

專案目前的版本綁定了一個已發布的評分表版本（D-041、D-050）。

### 發布條件

* `bindScoreSheet(...)` 成功；已綁定時由新的版本取代

### 最低必要欄位（D-090）

`projectId`、`scoreSheetVersionId`；另有共用的 `hospitalId`、`occurredAt`、操作者。

稽核紀錄的 `detail` 是 `{"scoreSheetId":"<評分表版本 id>"}`，鍵名沿用既有格式（D-090 第 4 點）。

---

## 4.2 `ReviewProjectActivated`

### Emitted By

* `ReviewProject`

### 業務意義

審查專案進入可供正式抽選使用的啟用狀態。

### 發布條件

* `activate()` 成功；專案原本就是啟用時也發（D-090 第 3 點：沒有變更的成功也發事件）

### 最低必要欄位（D-090）

`projectId`；另有共用的 `hospitalId`、`occurredAt`、操作者。

---

## 4.3 `ReviewProjectDeactivated`

### Emitted By

* `ReviewProject`

### 業務意義

審查專案停用，不再供新批次使用。

### 發布條件

* `deactivate()` 成功

### 最低必要欄位（D-090）

`projectId`；另有共用的 `hospitalId`、`occurredAt`、操作者。

---

## 4.4 `ReviewProjectVersionPublished`

### Emitted By

* `ReviewProject`

### 業務意義

某個正式 project version 已發布，可供新批次採用。

### 發布條件

* `publishNewVersion(...)` 成功
* 已建立正式 version reference 與 snapshot 關聯

### 補充

* 此事件不代表既有批次 / 案件重新套用新版
* 舊批次與舊案件仍維持原 version / snapshot 參照

### 最低必要欄位（D-090）

`projectId`；另有共用的 `hospitalId`、`occurredAt`、操作者。

---

## 4.5 `ScoreSheetDraftCreated`

### Emitted By

* `ScoreSheetDefinition`

### 業務意義

建立新的評分表草稿。

### 發布條件

* `createDraft(...)` 成功

### 最低必要欄位（D-090）

`scoreSheetId`、`projectId`；另有共用的 `hospitalId`、`occurredAt`、操作者。

---

## 4.5a `ScoreSheetDraftUpdated`

### Emitted By

* `ScoreSheetDefinition`

### 業務意義

評分表草稿的章節或題目已更新（D-050 第 5 點）。

### 發布條件

* 六相位的更新命令成功

### 最低必要欄位（D-090）

`scoreSheetId`、`projectId`；另有共用的 `hospitalId`、`occurredAt`、操作者。

---

## 4.6 `ScoreSheetVersionPublished`

### Emitted By

* `ScoreSheetDefinition`

### 業務意義

某個正式評分表版本已發布，可供新專案版本或新案件採用。

### 發布條件

* `publishVersion()` 成功

### 最低必要欄位（D-090）

`scoreSheetId`、`projectId`；另有共用的 `hospitalId`、`occurredAt`、操作者。

---

## 4.7 `ScoreSheetFrozen`

> **不做（D-094 第 2 點）**：`freezeVersion` 不做，發布之後不再改版，沒有這個事件。以下是原本的設計，保留供對照。

### Emitted By

* `ScoreSheetDefinition`

### 業務意義

評分表版本被凍結，不再允許修改。

### 發布條件

* `freezeVersion()` 成功

---

## 5. Sampling Events

---

## 5.1 `SamplingBatchStarted`

### Emitted By

* `SamplingBatch`

### 業務意義

一次抽選批次正式開始執行。

### 發布條件

* `SamplingBatch.start(...)` 成功
* `batchId` 已成立

### 最低必要欄位

```json
{
  "eventName": "SamplingBatchStarted",
  "batchId": "BATCH-001",
  "projectId": "RP-001",
  "executionMode": "SCHEDULED",
  "occurredAt": "2026-04-01T18:00:00Z"
}
```

---

## 5.2 `SamplingCandidatesPrepared`

### Emitted By

* `SamplingBatch`

### 業務意義

抽選母體與符合件數已完成蒐集與統計，可進入抽樣階段。

### 發布條件

* 候選母體已建立
* `populationCount` / `eligibleCount` / `excludedCount` 已可確定

### 最低必要欄位（D-067）

```json
{
  "eventName": "SamplingCandidatesPrepared",
  "batchId": "BATCH-001",
  "populationCount": 1200,
  "eligibleCount": 300,
  "excludedCount": 40,
  "occurredAt": "2026-04-01T18:10:00Z"
}
```

---

## 5.3 `ReviewCasesSelected`

### Emitted By

* `SamplingBatch`

### 業務意義

抽樣完成，已產生抽中案件參照集合。

### 發布條件

* `selectCases(...)` 成功
* 同批次內未違反 duplicate sourceCaseKey invariant

### 補充

* 本事件代表「被選中」
* 不等於每個 `ReviewCase` 實體都已完成建立
* 案件建立時不另外發事件（D-143 第 1 點：`ReviewCaseCreated` 不採用）

### 最低必要欄位（D-067）

```json
{
  "eventName": "ReviewCasesSelected",
  "batchId": "BATCH-001",
  "selectedCount": 30,
  "occurredAt": "2026-04-01T18:10:00Z"
}
```

---

## 5.4 `SamplingBatchCompleted`

### Emitted By

* `SamplingBatch`

### 業務意義

一次抽選批次完成，統計、規則快照與 selected case refs 已固定。

### 發布條件

* `complete(...)` 成功
* 批次進入 `COMPLETED`

### 最低必要欄位

```json
{
  "eventName": "SamplingBatchCompleted",
  "batchId": "BATCH-001",
  "projectId": "RP-001",
  "populationCount": 1200,
  "eligibleCount": 300,
  "excludedCount": 40,
  "selectedCount": 30,
  "occurredAt": "2026-04-01T18:20:00Z"
}
```

---

## 5.5 `SamplingBatchFailed`

### Emitted By

* `SamplingBatch`

### 業務意義

抽選批次執行失敗，需保留失敗原因與後續 retry 線索。

### 發布條件

* `fail(reason)` 成功
* 批次進入 `FAILED`

---

## 6. Review Case Lifecycle Events

---

## 6.1 `ReviewCaseCreated`

> **不採用（D-143 第 1 點，2026-12-07）**：建立案件時不發這個事件。抽選由批次的四個事件記錄（§5.1～§5.4），案件以 `createdAt` 與 `batchId` 追溯。以下是原本的設計，保留供對照。

### Emitted By

* `ReviewCase`

### 業務意義

某一抽中案件已正式建立為可追蹤的審查案件。

### 發布條件

* `createFromSelection(...)` 成功
* `caseId` 已成立

---

## 6.2 `ReviewCaseAssigned`

### Emitted By

* `ReviewCase`

### 業務意義

案件完成初審醫師指派。

### 發布條件

* `assignReviewer(...)` 成功

### 最低必要欄位

```json
{
  "eventName": "ReviewCaseAssigned",
  "caseId": "RC-001",
  "assignedReviewerId": "DOC-1001",
  "dueAt": "2026-04-10T15:59:59Z",
  "occurredAt": "2026-04-02T02:30:00Z"
}
```

---

## 6.3 `InitialReviewStarted`

### Emitted By

* `ReviewCase`

### 業務意義

案件已正式進入初審中。

### 發布條件

* `startInitialReview()` 成功
* 狀態轉為 `INITIAL_REVIEW_IN_PROGRESS`

### 最低必要欄位（D-067）

```json
{
  "eventName": "InitialReviewStarted",
  "caseId": "RC-001",
  "submissionId": "SUB-INIT-001",
  "reviewerId": "DOC-123",
  "occurredAt": "2026-04-01T18:10:00Z"
}
```

---

## 6.4 `InitialReviewCompleted`

### Emitted By

* `ReviewCase`

### 業務意義

初審提交已完成，案件可進行品質線判定。

### 發布條件

* `completeInitialReview(...)` 成功
* 初審 submission 為 `SUBMITTED`
* 狀態轉為 `INITIAL_REVIEW_COMPLETED`；提交不等於固定，事件不代表可立即進複審或結案

### 最低必要欄位

```json
{
  "eventName": "InitialReviewCompleted",
  "caseId": "RC-20260402-0001",
  "projectId": "RP-001",
  "submissionId": "SUB-INIT-001",
  "reviewerId": "DOC-123",
  "totalScore": 88.5,
  "qualityThreshold": 80,
  "occurredAt": "2026-04-02T06:10:00Z"
}
```

---

## 6.5 `ReviewCaseEscalatedToRereview`

### Emitted By

* `ReviewCase`

### 業務意義

案件因初審超過品質線而進入複審流程。

### 發布條件

* `InitialReviewCompleted` 後
* 初審結果已固定，且 `totalScore` 換算成百分制（÷ 評分表滿分 × 100，兩位小數）之後 `> qualityThreshold`（D-190；滿分是 0 時不進複審）
* 狀態轉為 `PENDING_REREVIEW`
* 或：管理者手工送複審（初審已固定、沒有自動進複審的案件）成功，狀態轉為 `PENDING_REREVIEW`（D-069）。手工送複審時 `triggeredBySubmissionId`、`initialPercentScore`、`qualityThreshold` 是 null

### 最低必要欄位

```json
{
  "eventName": "ReviewCaseEscalatedToRereview",
  "caseId": "RC-20260402-0001",
  "projectId": "RP-001",
  "triggeredBySubmissionId": "SUB-INIT-001",
  "initialScore": 88.5,
  "initialPercentScore": 88.50,
  "qualityThreshold": 80,
  "occurredAt": "2026-04-02T06:10:01Z"
}
```

* 手工送複審（`SendToRereview`）時，事件帶有 `caseId`、`projectId`、`initialScore`（固定的初審分數）；`triggeredBySubmissionId`、`initialPercentScore`、`qualityThreshold` 沒有值。稽核 `detail` 是 `{"trigger":"manual"}`（D-144 第 2 點）
* 自動進複審時，`initialScore` 是原始分數，`initialPercentScore` 是拿來比品質線的百分制分數；稽核 `detail` 是 `{"score":…,"percentScore":…,"threshold":…}`（D-190）

---

## 6.6 `RereviewerAssigned`

### Emitted By

* `ReviewCase`

### 業務意義

案件完成複審醫師指派。

### 發布條件

* `assignRereviewer(...)` 成功
* `reassignRereviewer(...)` 成功（D-082 第 5 點）

### 最低必要欄位（D-070）

```json
{
  "eventName": "RereviewerAssigned",
  "caseId": "RC-001",
  "rereviewerId": "DOC-2001",
  "dueAt": "2026-04-20T15:59:59Z",
  "occurredAt": "2026-04-12T02:30:00Z"
}
```

* `reassignment`：改派為 `true`，指派為 `false`（D-082 第 5 點）；稽核 `detail` 指派時是 `{"rereviewerId":"…"}`，改派時是 `{"rereviewerId":"…","reassignment":true}`，都不帶 `dueAt`（D-144 第 5 點）

---

## 6.7 `RereviewStarted`

### Emitted By

* `ReviewCase`

### 業務意義

案件已正式進入複審中。

### 發布條件

* `startRereview()` 成功
* 狀態轉為 `REREVIEW_IN_PROGRESS`

### 最低必要欄位（D-070）

```json
{
  "eventName": "RereviewStarted",
  "caseId": "RC-001",
  "submissionId": "SUB-RR-001",
  "rereviewerId": "DOC-2001",
  "occurredAt": "2026-04-13T01:00:00Z"
}
```

---

## 6.8 `RereviewCompleted`

### Emitted By

* `ReviewCase`

### 業務意義

複審提交完成，系統按 D-012／020 計算加權分數；此事實不代表固定或正式結案（D-032）。

### 發布條件

* `completeRereview(...)` 成功
* 複審 submission 為 `SUBMITTED`

### 最低必要欄位（D-070）

```json
{
  "eventName": "RereviewCompleted",
  "caseId": "RC-001",
  "submissionId": "SUB-RR-001",
  "rereviewerId": "DOC-2001",
  "rereviewScore": 84,
  "finalScore": 86.25,
  "occurredAt": "2026-04-13T07:00:00Z"
}
```

### 補充

* `finalScore` 依 D-012／D-020 加權，與 `rereviewScore`、權重一起就能算出初審分數。事件不回給複審醫師；稽核紀錄的 `detail` 對持有 `REREVIEWER` 角色的人遮罩（§14，D-033）

---

## 6.9 `ReviewCaseClosed`

### Emitted By

* `ReviewCase`

### 業務意義

案件正式結案。

### 發布條件

* 複審合法提交且無既有阻擋條件，由目前有效合法複審結果的提交醫師另行執行 Close Command，同時固定尚未固定的複審結果（D-032／034）
* `completeRereview(...)` 本身不再觸發結案事件
* 狀態轉為 `CLOSED`

### 最低必要欄位（複審路徑，D-070）

```json
{
  "eventName": "ReviewCaseClosed",
  "caseId": "RC-001",
  "submissionId": "SUB-RR-001",
  "occurredAt": "2026-04-14T02:00:00Z"
}
```

* `submissionId` 是結案時固定的那份複審提交（D-053 第 3 點）
* 不經複審結案不發本事件，改發 `CaseClosedWithoutRereview`（§6.14，D-080 第 7 點）

### 補充

* `ReviewCaseClosed` 發布後，不應再有新的 `ReviewSubmissionRevised` event
* `CLOSED` 後不得 reopen
* `CLOSED` 後不得 revision

---

## 6.10 `ReviewCaseReturned`

### Emitted By

* `ReviewCase`

### 業務意義

案件於初審中被退回。

### 發布條件

* `returnToInitialReview(reason)` 成功
* 狀態轉為 `RETURNED`

### 最低必要欄位（D-080）

```json
{
  "eventName": "ReviewCaseReturned",
  "caseId": "RC-001",
  "reason": "需補充病歷資料",
  "occurredAt": "2026-04-01T18:10:00Z"
}
```

* 稽核 action 是 `RETURNED`，`detail` 是以 JSON 序列化產生的 `{"reason":"…"}`（D-080 第 5 點）
* 進行中的初審提交維持 `DRAFT`；重開後由同一位醫師開始初審時沿用它（D-080 第 3 點），改派後由新醫師開始時建立新的提交（D-081）

---

## 6.11 `ReviewCaseCancelled`

### Emitted By

* `ReviewCase`

### 業務意義

案件被取消，不再進入審查流程。

### 發布條件

* `cancel(reason)` 成功
* 狀態轉為 `CANCELLED`

### 補充

* `CANCELLED` 後不得再審
* `CANCELLED` 後不得 revision
* 除了 `CLOSED`、`CANCELLED` 以外的狀態都可以取消（D-080 第 1 點）
* 稽核 action 是 `CANCELLED`，`detail` 是以 JSON 序列化產生的 `{"reason":"…"}`（D-080 第 5 點）

### 最低必要欄位（D-080）

```json
{
  "eventName": "ReviewCaseCancelled",
  "caseId": "RC-001",
  "reason": "病歷資料有誤",
  "occurredAt": "2026-04-01T18:10:00Z"
}
```

---

## 6.12 `InitialReviewFixed`

### Emitted By

* `ReviewCase`

### 業務意義

初審醫師固定了本案目前有效的初審結果（D-031、D-054）。

### 發布條件

* 固定初審成功（D-054）
* 分數大於品質線時，另外發布 `ReviewCaseEscalatedToRereview`（§6.5）

### 最低必要欄位（D-069）

```json
{
  "eventName": "InitialReviewFixed",
  "caseId": "RC-20260402-0001",
  "submissionId": "SUB-INIT-001",
  "occurredAt": "2026-04-02T06:10:01Z"
}
```

### 補充

* 不帶分數（D-054 第 8 點）
* 稽核 action 是 `INITIAL_REVIEW_FIXED`，操作者是固定的醫師，`detail` 是 `{"submissionId":"…"}`（D-144 第 1 點）

---

## 6.13 `ReviewCaseReopened`

### Emitted By

* `ReviewCase`

### 業務意義

退回的案件重新開放初審（D-080 第 2 點）。

### 發布條件

* `reopenInitialReview()` 成功
* 狀態由 `RETURNED` 轉為 `PENDING_INITIAL_REVIEW`

### 最低必要欄位（D-080）

```json
{
  "eventName": "ReviewCaseReopened",
  "caseId": "RC-001",
  "reviewerId": "U-R1",
  "dueAt": "2026-04-03T15:59:59Z",
  "occurredAt": "2026-04-02T02:00:00Z"
}
```

* 稽核 action 是 `REOPENED`，`detail` 是 `{"reviewerId":"…","dueAt":"…"}`
* 不發 `ReviewCaseAssigned`；初審醫師與期限沿用原本的指派
* 不帶分數，不列入遮罩清單（D-071）

---

## 6.14 `CaseClosedWithoutRereview`

### Emitted By

* `ReviewCase`

### 業務意義

初審已固定、不需複審的案件，由院方管理者正式結案（D-031、D-080 第 7 點）。

### 發布條件

* `closeWithoutRereview()` 成功
* 狀態由 `INITIAL_REVIEW_COMPLETED` 轉為 `CLOSED`，`finalScore` 是初審分數

### 最低必要欄位（D-080）

```json
{
  "eventName": "CaseClosedWithoutRereview",
  "caseId": "RC-001",
  "occurredAt": "2026-04-02T02:00:00Z"
}
```

* 稽核 action 是 `CASE_CLOSED_WITHOUT_REREVIEW`，`detail` 是 `{"finalScore":…}`，依 D-071 遮罩
* 與複審路徑的 `ReviewCaseClosed`（§6.9）以事件區分結案路徑

---

## 6.15 `ReviewCaseReassigned`

### Emitted By

* `ReviewCase`

### 業務意義

初審開始前改派初審醫師或期限（D-082）。

### 發布條件

* `reassignReviewer(...)` 成功；狀態維持 `PENDING_INITIAL_REVIEW`

### 最低必要欄位（D-082）

```json
{
  "eventName": "ReviewCaseReassigned",
  "caseId": "RC-001",
  "previousReviewerId": "U-R1",
  "newReviewerId": "U-R2",
  "dueAt": "2026-04-05T15:59:59Z",
  "occurredAt": "2026-04-02T02:00:00Z"
}
```

* 稽核 action 是 `REASSIGNED`，`detail` 以 JSON 序列化產生：`{"previousReviewerId":"…","newReviewerId":"…","dueAt":"…"}`
* 改派給原本的醫師（只改期限）也發出，前後醫師相同
* 不帶分數，不列入遮罩清單（D-071）

---

## 7. Submission Events

---

## 7.1 `ReviewDraftSaved`

### Emitted By

* `ReviewSubmission`

### 業務意義

某一審查階段草稿已保存。

### 發布條件

* `saveDraft(...)` 成功

### 補充

* draft saved 不代表案件主狀態一定改變
* 初審與複審保存草稿都發布本事件（D-067、D-076）
* 複審草稿保存時也計分（D-106）：稽核 `detail` 的 `totalScore` 是算出來的分數，與初審相同

### 最低必要欄位（D-067）

```json
{
  "eventName": "ReviewDraftSaved",
  "submissionId": "SUB-INIT-001",
  "caseId": "RC-001",
  "hospitalId": "H-01",
  "occurredAt": "2026-04-01T18:10:00Z"
}
```

草稿分數不列為必要欄位（D-067 第 6 點）。`hospitalId` 是所屬案件的院區，初審與複審都帶（D-079）。

---

## 7.2 `ReviewSubmissionSubmitted`

### Emitted By

* `ReviewSubmission`

### 業務意義

某一審查階段的提交已正式成立。

### 發布條件

* `submit()` 成功
* submission 狀態轉為 `SUBMITTED`
* 初審與複審的提交都發布本事件（D-076 第 2 點）；`stage` 是 `INITIAL` 或 `REREVIEW`。提交複審另外發布 `RereviewCompleted`（§6.8）

### 最低必要欄位

```json
{
  "eventName": "ReviewSubmissionSubmitted",
  "submissionId": "SUB-INIT-001",
  "caseId": "RC-001",
  "stage": "INITIAL",
  "reviewerId": "DOC-123",
  "totalScore": 88.5,
  "occurredAt": "2026-04-02T06:10:00Z"
}
```

---

## 7.3 `ReviewAttachmentAdded`

### Emitted By

* `ReviewSubmission`

### 業務意義

提交新增附件關聯。

### 發布條件

* `attachFile(...)` 成功

### 補充

* 此事件描述的是 attachment association 完成
* 不等於檔案內容傳輸事件

---

## 8. Revision Events

---

## 8.1 `ReviewSubmissionRevised`

### Emitted By

* `ReviewSubmission`

### 業務意義

已提交審查結果被合法修正，並建立新 revision。

### 發布條件

* 原 submission 必須已為 `SUBMITTED`
* 目前有效結果不得已固定（D-031／032）
* 關聯案件不得為 `CLOSED`
* 關聯案件不得為 `CANCELLED`
* 新 revision submission 建立成功
* 舊版 submission 標記為 `SUPERSEDED`

### 補充約束

* `INITIAL` stage revision 僅可由原審查醫師觸發
* `REREVIEW` stage revision 僅可由複審醫師觸發
* revision 不改變案件主狀態
* revision 不等於 reopen
* `ReviewCaseClosed` 發布後，不應再出現新的 `ReviewSubmissionRevised`

### 最低必要欄位

```json
{
  "eventName": "ReviewSubmissionRevised",
  "oldSubmissionId": "SUB-INIT-001",
  "newSubmissionId": "SUB-INIT-002",
  "caseId": "RC-001",
  "stage": "INITIAL",
  "revisionNo": 2,
  "occurredAt": "2026-04-02T07:00:00Z"
}
```

* 修正初審與修正複審都發出（D-083 第 3 點）；稽核 action 是 `ReviewSubmission` 的 `REVISED`，`detail` 是 `{"caseId","oldSubmissionId","stage","revisionNo"}`，不帶分數
* 事件屬性：`caseId`、`oldSubmissionId`、`newSubmissionId`、`stage`、`revisionNo`（D-083 第 5 點）

---

## 8.2 `RereviewRevised`

### Emitted By

* `ReviewCase`

### 業務意義

已提交、還沒結案的複審被修正，`finalScore` 依固定的初審分數與新的複審分數重算（D-032、D-083）。

### 最低必要欄位（D-083）

```json
{
  "eventName": "RereviewRevised",
  "caseId": "RC-001",
  "oldSubmissionId": "SUB-RR-001",
  "newSubmissionId": "SUB-RR-002",
  "rereviewScore": 5,
  "finalScore": 5.00,
  "occurredAt": "2026-04-15T07:00:00Z"
}
```

* 稽核 action 是 `REREVIEW_REVISED`，`detail` 是 `{"newSubmissionId","oldSubmissionId","rereviewScore","finalScore"}`，帶分數，依 D-071 遮罩
* 同一次修正另發 `ReviewSubmissionRevised`（§8.1）

---

## 9. 事件關聯與典型流程

---

## 9.1 初審固定且無需複審時的 manager 結案流程

```text
ReviewCaseAssigned -> InitialReviewStarted
-> ReviewSubmissionSubmitted -> InitialReviewCompleted
-> InitialReviewFixed（D-054）
-> 依固定結果判定無需複審 -> manager 正式結案 -> CaseClosedWithoutRereview（D-080）
```
初審分數 ≤ threshold 或 threshold 為 null 不強制複審；manager 仍可在固定後手工派複審（D-019／031）。初審提交與固定均不自動結案。

## 9.2 初審進入複審流程

```text
ReviewSubmissionSubmitted(INITIAL) -> InitialReviewCompleted
-> InitialReviewFixed（D-054）
-> ReviewCaseEscalatedToRereview（固定初審分數 > threshold，自動）
-> RereviewerAssigned -> RereviewStarted
-> ReviewSubmissionSubmitted(REREVIEW) -> RereviewCompleted
-> 可選：ReviewSubmissionRevised（複審未固定／未結案）
-> 原複審提交者正式結案，同時固定複審結果 -> ReviewCaseClosed
```
手工送複審同樣需要固定初審，也發 `ReviewCaseEscalatedToRereview`，`triggeredBySubmissionId`、`qualityThreshold` 是 null（D-069；§6.5）。固定後才可自動推進，不得在初審提交時提前發布升級事件。
複審提交後不立即發出 ReviewCaseClosed；資格不是事件已結案。

## 9.3 未結案 revision 流程

```text
ReviewSubmissionSubmitted
-> ReviewSubmissionRevised
```

### 補充

* 這裡描述的是 submission revision 的業務事實
* 不代表案件主狀態改變
* 不代表 reopen

---

## 10. Domain Event 與 Integration Event 的邊界

本文件只列 domain event。
以下不應直接列為 domain event：

* `ReviewerNotificationRequested`
* `RereviewReminderRequested`
* `BatchCompletedForAnalytics`
* `AuditExportRequested`
* `DashboardProjectionRefreshRequested`

這些若需要，應由：

* application service
* event handler
* outbox publisher

根據 domain event 再轉出。

### 例子

* `InitialReviewCompleted`

  * 是 domain event

* `RereviewNotificationRequested`

  * 是 integration / notification event
  * 不應直接列在本文件

---

## 11. 發布與處理原則

### 11.1 發布原則

* 僅當業務事實成立時發布
* 非法狀態轉移不得發布
* 若 transaction rollback，則對應 event 不應視為已成立

### 11.2 處理原則

* domain event 處理器不得破壞 aggregate invariant
* 對外副作用建議經由 outbox / integration event 執行
* read model 更新可基於 domain event 進行，但不應反向決定 domain truth

---

## 12. 不屬於本文件的事項

以下議題不在本文件定義範圍內：

* 哪個角色可以觸發哪個 command
* 哪個 API endpoint 發布哪些事件
* event bus / message broker 技術選型
* integration event payload schema
* analytics / dashboard projection schema
* attachment storage format

這些屬於：

* permission matrix
* application service
* API spec
* persistence / outbox design
* technical architecture

---

## 13. 後續落地要求

本文件定義的 domain event 應同步落地於：

* aggregate method 完成後的 event 收集
* transaction commit 後的 outbox 寫入
* audit trail 標記
* read model projection 上游來源

若與其他文件衝突，應優先檢查：

1. 需求書
2. decision log
3. domain model
4. state machine
5. application service
6. domain events
7. API / persistence / integration 實作

## 14. 固定事實與事件一致性（D-031／032／033）

初審提交、初審固定、複審提交、正式結案為不同業務事實。固定的事件是 `InitialReviewFixed`（D-054、D-069；§6.12）。
ReviewCaseClosed 僅在成功轉 CLOSED 且複審路徑已同時固定結果後成立；任何非法提交、固定後 revision、未具資格或 actor 不符的結案均不得產生成功事件。CLOSED 之後不得出現合法 ReviewSubmissionRevised。
事件使用 domain 正確分數，不改 D-012／020；事件衍生的使用者可見 audit／projection 仍須依 D-033 防止洩漏初審與可反推分數。固定與結案的交易、事件發布技術及相容性細節 unknown，不在本輪設計。

### DD-03 固定追溯

固定必須可追溯操作者、時間及當時有效 submission；事件是 `InitialReviewFixed`，帶 `caseId` 與 `submissionId`，不帶分數（D-054、D-069；§6.12）。拒絕及 rollback 不產生成功固定或後續流向的成功事件；可見 projection 仍遵守 D-033。


## D-034 複審獨立 Close Command 對齊

複審提交只形成提交／完成的業務事實，不發布 ReviewCaseClosed；由有效結果合法提交醫師的獨立 Close Command 成功後才形成結案事實。未提交、過期目標、非法 actor／scope、terminal、競爭落敗或 rollback 均不得留下新的成功結案／固定事件。技術事件名稱／payload 擴充、交易發布機制及重試去重方式 UNKNOWN；不新增已定案技術事件。audit／歷程出口仍須套用 D-033。
