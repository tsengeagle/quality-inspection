# UI Page Spec v1

## UI-012 初審作業頁

---

## 1. 頁面基本資訊

### Page ID
`UI-012`

### 頁面名稱
初審作業頁

### 頁面目的
提供已被指派的初審醫師，對單一案件執行以下作業：

- 開始初審
- 保存初審草稿
- 提交初審
- 在合法條件下發起初審 revision
- 查看自己的初審版本摘要

### 頁面型態
`Action / Form / Command Page`

### 對應 IA 模組
`案件作業`

### 對應主要角色
- `REVIEWER`

### 對應次要查看角色
- 無。此頁以作業角色為主，不建議作為 manager / auditor 的主要查看頁。

### 對應 domain objects
- `ReviewCase`
- `ReviewSubmission`
- `ScoreSheetDefinition` [章節與題目由 `GET /review-cases/{caseId}/score-sheet` 取得（D-101）；snapshot 不做（D-094）]
- `ScoreSheetSnapshotRef`

### 對應主要 API
- `GET /review-cases/{caseId}/score-sheet`（題目的來源，D-101）
- `POST /review-cases/{caseId}/initial-review/start`
- `POST /review-cases/{caseId}/initial-review/draft`
- `POST /review-cases/{caseId}/initial-review/submit`
- `POST /review-cases/{caseId}/initial-review/submissions/{submissionId}/revise`

---

## 2. 頁面責任範圍

本頁負責：

1. 呈現初審所需最小必要案件資訊
2. 呈現初審使用的評分表快照
3. 讓 reviewer 填寫答案、評語、附件
4. 保存草稿
5. 提交初審
6. 在合法條件下發起 revision
7. 呈現與自己相關的初審版本摘要

本頁不負責：

- 顯示完整 lifecycle 詳表
- 顯示 full audit trail
- 處理 reviewer 指派 / 改派
- 直接執行複審
- 顯示跨角色完整內容視角
- 進行 project / score sheet 規則編輯

---

## 3. 頁面核心定位

初審作業頁是「reviewer 執行審查命令」的頁面，而不是一般資料編輯頁。

這頁必須明確反映以下幾件事：

1. 草稿 != 正式提交
2. 提交會影響案件主流程
3. revision != 編輯舊資料
4. revision != reopen
5. 結案後不可 revision
6. 只有原審查醫師可修正初審

因此，畫面語意必須清楚區分：

- 草稿模式
- 已提交版本
- revision 模式
- 不可操作狀態

---

## 4. 進入條件與 guard

### 4.1 合法進入條件

使用者需同時滿足：

- actor = `REVIEWER`
- actor 為案件已指派之 reviewer
- case status 為以下之一：
  - `PENDING_INITIAL_REVIEW`
  - `INITIAL_REVIEW_IN_PROGRESS`
  - 合法可 revision 的未固定結果、未結案／未取消狀態

### 4.2 不合法進入情境

以下情境應拒絕或改為只讀提示：

- actor 不是該案件的 reviewer
- case status = `CLOSED`
- case status = `CANCELLED`
- actor 嘗試進入他人的初審作業頁
- case 已進入純複審階段且不允許初審 side command

### 4.3 UI 行為建議

- 不合法時不直接顯示空白表單
- 顯示明確提示，例如：
  - 無權限處理此案件
  - 案件已結案，不可再執行初審作業
  - 案件已取消，不可再執行初審作業

---

## 5. 頁面主要區塊

本頁建議分為 6 個區塊：

1. 頁面標題與案件摘要區
2. 狀態 / 模式提示區
3. 評分表作答區
4. 評語與附件區
5. 提交與草稿操作區
6. 初審版本摘要區

---

## 5.1 頁面標題與案件摘要區

### 目的
讓 reviewer 在作業時始終知道自己正在審哪一筆案件。

### 建議內容
- caseId
- projectName
- batchId
- medicalRecordType
- dueAt
- case status
- projectVersionId
- scoreSheetVersionId

### 建議呈現
頁面上方固定摘要條：

```text id="z0b8sw"
案件編號 | 專案 | 病歷類型 | 目前狀態 | 截止日 | 評分表版本
```

### 截止日（D-111 第 5 點）

* 只在初審階段顯示案件詳情的 `dueAt`（台北時間）：狀態是 `PENDING_INITIAL_REVIEW`、`INITIAL_REVIEW_IN_PROGRESS`。
* 其他狀態顯示「—」。案件進入複審之後 `dueAt` 是複審的期限（RC-DTV-05），不是這位初審醫師的截止日。
* 不標示逾期。

### 補充

* 此區只放必要資訊
* 詳細追溯資訊仍以案件詳情頁為主，不在作業頁過度展開

---

## 5.2 狀態 / 模式提示區

### 目的

讓使用者知道目前是在：

* 初次填寫
* 草稿續編
* revision 模式
* 不可操作狀態

### 建議模式

```yaml id="pvsbzc"
page_modes:
  - NEW_INITIAL_REVIEW
  - EDIT_DRAFT
  - REVISION
  - READONLY_BLOCKED
```

### 模式說明

#### `NEW_INITIAL_REVIEW`

* 第一次開始初審
* 尚無 submission 或尚未產生草稿

#### `EDIT_DRAFT`

* 已存在 draft submission
* 使用者繼續編輯草稿

#### `REVISION`

* 以既有 `SUBMITTED` submission 為基礎建立新 revision
* 必須清楚標示這不是修改舊資料

#### `READONLY_BLOCKED`

* 目前不允許操作
* 例如案件已結案 / 已取消 / 非本人

### 建議提示訊息

#### 草稿模式

* `目前為草稿編輯模式，尚未正式提交`

#### revision 模式

* `目前為初審修正模式，系統將建立新 revision，不會覆寫既有提交`

#### blocked 模式

* `案件目前不可執行初審作業`

---

## 5.3 評分表作答區

### 目的

承載評分表填答，是本頁核心表單區。

### 內容來源

* 章節與題目來自 `GET /review-cases/{caseId}/score-sheet`（D-101），進頁面時載入一次。這支查詢不含任何人的作答，也不算讀過初審（D-101 第 4 點）。
* 作答來自本人的提交明細（`GET /review-submissions/{submissionId}`）：草稿模式是可編輯的草稿，revision 模式是上一版已提交的內容。
* 不用評分表管理的章節查詢（醫師沒有權限），不做 snapshot（D-094）。

### 區塊結構

* 依章節分段，章節顯示 `title`。
* 每一題顯示：`title`、`code`、滿分（`maxScore`）、權重（`weight`）、必答提示、作答元件。
* 評分表上的每一題都顯示，不論有沒有作答過。

### 題型與作答元件

| `scoreType` | 作答元件 | 送出的 `answerValue` | 沒有作答 |
| --- | --- | --- | --- |
| `BOOLEAN` | 「是」「否」單選，另有「清除作答」 | `"true"`、`"false"` | 兩個都沒選 |
| `RANGE` | 數字輸入，0 到滿分，最多兩位小數 | 輸入的數字（文字） | 空白 |
| `FIXED` | 「給分」勾選 | 滿分的數字（文字） | 沒有勾選 |

* `FIXED` 是「有作答就得滿分」，後端不檢查作答的內容（D-085）。送滿分的數字是本頁的約定，既有的範例也這樣送；讀回來時只要有這一題的作答就顯示為勾選。
* 畫面不認得的題型顯示「畫面還不支援」，不能作答。

### 必答

* `requiredRule = ALWAYS_REQUIRED` 的題目標「必答」。
* `CONDITIONAL` 的題目標「條件必答」並顯示 `conditionExpression` 的文字。條件是不是成立由醫師判斷：後端只檢查 `ALWAYS_REQUIRED`，畫面不解讀條件。
* `OPTIONAL` 不標示。

### 送出的作答

* 只送有作答的題目。清掉作答的題目從請求裡拿掉（不送空白或 null，後端會以 `VALIDATION_ERROR` 拒絕）。
* 保存草稿、提交、提交修正用同一份作答。

### 畫面先擋下的情況

* `RANGE` 的作答不在 0 到滿分之間，或超過兩位小數：該題顯示錯誤，「保存草稿」與提交都停用。
* 還有必答題沒有作答：顯示還差幾題，提交停用；「保存草稿」不受影響。
* 題目載入失敗：顯示「題目載入失敗」，不顯示作答區，「保存草稿」與提交都停用。「開始初審」不受影響（它不需要題目）。

這些與後端的檢查相同（`VALIDATION_ERROR`、`REQUIRED_ITEMS_NOT_ANSWERED`），畫面只是提早說；後端仍然是準。

### 各模式

| 模式 | 題目 | 作答 |
| --- | --- | --- |
| `NEW_INITIAL_REVIEW` | 顯示，不能作答，提示「開始初審後才能作答」 | 沒有 |
| `EDIT_DRAFT` | 顯示，可以作答 | 草稿的作答 |
| `REVISION` | 顯示，可以作答 | 上一版已提交的作答 |
| `READONLY_BLOCKED` | 顯示，不能作答 | 本人最近的草稿或已提交內容（作業情境的 `currentSubmission`）；沒有就空白 |

### 還沒有做的

* 每一題的得分（`derivedScore`）與即時的分數試算沒有顯示。
* 附件。

---

## 5.4 評語與附件區

> 補充（D-177 第 2 點）：還沒按「開始初審」時（含載入中），評語與作答區一樣鎖住。

### 目的

承載非結構化補充內容。

### 建議內容

* comment textarea
* attachment list
* upload control

### UI 行為

* 草稿可先保存 comment 與附件
* submission 時一併提交
* revision 模式可新增或調整附件關聯
* 若附件內容管理獨立，這裡至少要呈現已關聯檔案清單

### 備註

* 附件區的真正 upload 協定可在後續 API / file storage 設計補
* 本頁先只定 interaction 層需求

---

## 5.5 提交與草稿操作區

> 補充（D-177）：哪一種模式有哪些按鈕、什麼時候能按，規則與範例在 `specs-ui/initial-review-page/`。「返回案件詳情」「重置未保存變更」還沒有做（題目清單第 48 項）。表單的互動與命令的流程不在那一份規格，由頁面的單元測試守。

### 目的

清楚區分 command 操作，避免使用者混淆「儲存」與「提交」。

### 建議按鈕

| 按鈕          | 用途                       |
| ----------- | ------------------------ |
| 保存草稿        | 保存目前輸入，不變更正式提交狀態         |
| 提交初審        | 正式提交初審                   |
| 發起 revision | 僅在 revision 模式時顯示為主要提交語意 |
| 返回案件詳情      | 返回 detail page           |
| 重置未保存變更     | 可選                       |

### 顯示規則

#### 草稿模式

* 顯示：

  * 保存草稿
  * 提交初審

#### revision 模式

* 顯示：

  * 保存草稿 [可選，若允許 revision 草稿]
  * 提交 revision
* 不應只寫「儲存」，應明確寫成：

  * `提交初審修正`

#### blocked 模式

* 所有提交型按鈕 disabled / hidden
* 僅保留返回或查看提示

### 重要提示

提交區必須清楚說明：

* 提交後會影響案件狀態
* revision 會建立新版本，不覆寫舊版

---

## 5.6 初審版本摘要區

### 目的

讓 reviewer 在作業頁內快速知道自己目前基於哪一版作業，不必跳到 revision 歷程頁才看得到。

### 建議顯示內容

* current mode
* current submissionId
* stage = `INITIAL`
* current revisionNo
* latest submittedAt
* 若為 revision 模式，顯示：

  * base submissionId
  * base revisionNo

### 額外入口

* 查看 revision 歷程
* 返回案件詳情

---

## 6. 權限與可見性規則

### 6.1 可進入角色

* 僅 `REVIEWER`
* 且必須為該案件指派 reviewer

### 6.2 不可進入角色

* `HOSPITAL_MANAGER`
* `REREVIEWER`
* `AUDITOR`
* `SYSTEM_ADMIN`

### 6.3 不可進入的處理建議

* 不建議讓 manager / auditor 用只讀模式直接看作業頁
* 他們應從案件詳情頁或 revision 歷程頁看摘要
* 作業頁應盡量保持單一責任：給 reviewer 做事

---

## 7. 狀態驅動 UI 規則

---

## 7.1 `PENDING_INITIAL_REVIEW`

### 頁面行為

* 第一次進入時先觸發 `start initial review`
* 進入 `NEW_INITIAL_REVIEW` 模式
* 顯示空白或預設答案表單

### 可用操作

* 保存草稿
* 提交初審

---

## 7.2 `INITIAL_REVIEW_IN_PROGRESS`

### 頁面行為

* 若已有 draft，進 `EDIT_DRAFT`
* 若已有 submitted 且可合法 revision，進 `REVISION` 前置判斷
* 否則維持 draft / edit 模式

### 可用操作

* 保存草稿
* 提交初審

---

## 7.3 `INITIAL_REVIEW_COMPLETED`

### 頁面行為

* 原則上不再作為一般初審填答頁入口
* 若初審結果未固定且未結案／未取消，原提交者進行合法 revision，才可進 `REVISION` 模式
* 否則只顯示不可操作提示

### 可用操作

* 依 revision 合法性決定
* 不可當成一般 draft edit 繼續操作

---

## 7.4 `PENDING_REREVIEW`

### 頁面行為

* 不應允許一般初審續編
* 初審固定後必須 blocked；PENDING_REREVIEW 的初審已固定，不得再進初審 revision（D-031）
* 否則顯示只讀提示並導回案件詳情

---

## 7.5 `REREVIEW_IN_PROGRESS`

### 頁面行為

* 初審已固定，不得再 revision；僅唯讀／blocked（D-031）
* 不可讓 reviewer 誤以為還能正常重做初審

---

## 7.6 `CLOSED`

### 頁面行為

* `READONLY_BLOCKED`
* 顯示：

  * 已結案
  * 不可 revision
* 不顯示草稿 / 提交按鈕

---

## 7.7 `CANCELLED`

### 頁面行為

* `READONLY_BLOCKED`
* 顯示：

  * 已取消
  * 不可再審
* 不顯示草稿 / 提交按鈕

---

## 8. revision 模式設計

這一段非常重要，避免把 revision 做成「編輯原資料」。

### 8.1 進入 revision 模式的條件

需同時滿足：

* stage = `INITIAL`
* actor = original reviewer
* 初審結果未固定（D-031）
* case status != `CLOSED`
* case status != `CANCELLED`
* 存在可作為 base 的 submitted submission

### 8.2 revision 模式的 UI 表現

應額外顯示：

* `你正在修正已提交的初審結果`
* `系統將建立新 revision，不會覆寫原提交`
* `原提交版本編號`
* `新 revision 編號 [預估]`

### 8.3 revision 預設資料

* 預設帶入上一版 submitted answers / comment / attachments
* 使用者在此基礎上修改

### 8.4 revision 提交結果

* 建立新 submissionId
* `revisionNo + 1`
* 舊版 submission -> `SUPERSEDED`

---

## 9. 頁面狀態設計

### 9.1 Loading

* skeleton header
* skeleton section cards
* submit bar disabled

### 9.2 Empty Form

* 僅在首次初審時出現
* 顯示空白評分表

### 9.3 Draft Loaded

* 顯示 draft badge
* 顯示最近草稿更新時間

### 9.4 Revision Mode

* 顯示 revision banner
* 顯示 base submission 摘要

### 9.5 Forbidden

* 顯示無權限處理此案件
* 不顯示表單內容

進頁面時讀案件詳情失敗，依 HTTP 狀態碼分三種，都不顯示表單與操作列，頁首也不顯示任何案件狀態（載入失敗不是案件的狀態，不可以顯示成「已取消」）：

| 回應 | 提示 |
| --- | --- |
| 403 | 無權限處理此案件 |
| 404 | 案件不存在 |
| 其他 | 案件載入失敗，請重新整理頁面 |

### 9.6 Closed / Cancelled Blocked

* 顯示 terminal state 提示
* 顯示返回案件詳情按鈕
* 不顯示提交操作

---

## 10. 表單驗證建議

### 10.1 基本驗證

* 必填題目需完成作答
* 題型需符合 scoreType
* 附件格式 / 大小限制 [後續補]

### 10.2 提交前驗證

* 檢查 requiredRule
* 檢查 visibilityRule 對應題目
* 檢查案件狀態仍合法
* 檢查 actor 仍是合法 reviewer

### 10.3 revision 提交前額外驗證

* base submission stage = `INITIAL`
* actor = original reviewer
* case 未結案 / 未取消

---

## 11. 主要互動流程

### 11.1 初次初審流程

```text id="t1o9qj"
案件詳情頁
  -> 點開始初審
  -> 進入初審作業頁
  -> 填寫表單
  -> 保存草稿 / 提交初審
  -> 回案件詳情頁
```

### 11.2 草稿續編流程

```text id="wnr3kn"
案件詳情頁
  -> 點繼續初審
  -> 載入 draft
  -> 修改內容
  -> 保存草稿 / 提交初審
```

### 11.3 revision 流程

```text id="pk4zo0"
案件詳情頁
  -> 點查看 revision / 進入修正
  -> 進入初審作業頁 revision 模式
  -> 載入前版 submitted 內容
  -> 提交初審修正
  -> 建立新 revision
```

---

## 12. 對應 API 規劃

### 12.1 進入初審

* `POST /review-cases/{caseId}/initial-review/start`

### 12.2 保存草稿

* `POST /review-cases/{caseId}/initial-review/draft`

### 12.3 提交初審

* `POST /review-cases/{caseId}/initial-review/submit`
* 提交的是後端的草稿，請求本身不帶作答。畫面上有還沒保存的修改時，先保存草稿（§12.2）再提交；畫面與已載入的草稿相同時直接提交，不再保存一次（那一次只會得到 409 `NO_CHANGES`，D-038）。

### 12.4 修正初審

* `POST /review-cases/{caseId}/initial-review/submissions/{submissionId}/revise`

---

## 13. Request / Response 草稿

### 13.1 草稿保存 request

```json id="eokuqr"
{
  "answers": [
    {
      "itemId": "I1",
      "answerValue": true
    },
    {
      "itemId": "I2",
      "answerValue": 10
    }
  ],
  "comment": "初步檢視完成",
  "attachments": [
    {
      "fileToken": "TMP-FILE-001"
    }
  ]
}
```

### 13.2 草稿保存 response

```json id="oq0s20"
{
  "success": true,
  "data": {
    "submissionId": "SUB-INIT-001",
    "stage": "INITIAL",
    "status": "DRAFT",
    "revisionNo": 1
  }
}
```

### 13.3 提交初審 response

```json id="9bjs3x"
{
  "success": true,
  "data": {
    "submissionId": "SUB-INIT-001",
    "status": "SUBMITTED",
    "caseId": "RC-001",
    "caseStatus": "INITIAL_REVIEW_COMPLETED",
    "totalScore": 88.5
  }
}
```

### 13.4 revision response

```json id="kicp6q"
{
  "success": true,
  "data": {
    "oldSubmissionId": "SUB-INIT-001",
    "newSubmissionId": "SUB-INIT-002",
    "stage": "INITIAL",
    "revisionNo": 2,
    "caseId": "RC-001"
  }
}
```

---

## 14. 頁面測試重點

本頁至少應驗證：

1. 只有指派 reviewer 可進入
2. draft 與 submitted 模式是否正確區分
3. revision 模式是否正確顯示
4. revision 是否明確提示不覆寫舊版
5. `CLOSED` / `CANCELLED` 是否正確阻擋
6. 提交後 case status 是否依規則轉移
7. 初審固定後才按品質線導向複審，未固定不得進入
8. 非原 reviewer 不可 revision
9. 作答區是否照 §5.3：題目來自案件的評分表查詢、三種題型、必答與範圍的檢查、各模式能不能作答

---

## 15. 不屬於本頁處理的事項

* 複審最終分數決定
* manager 指派 / 改派
* revision 歷程完整差異對照
* audit trail 明細
* project / batch 詳細追溯頁

這些應由：

* `UI-011 案件分派頁`
* `UI-013 複審作業頁`
* `UI-014 Revision 歷程頁`
* `UI-016 稽核查詢頁`

負責。

## D-031～D-033 生命週期與資料可見性對齊

以下為 Decision Log D-031～D-033 在本頁的行為映射；領域與權限 authority 仍為 state-machine／permission-matrix。

依 D-031，提交不固定、不立即進複審或結案；只有合法原提交者可對未固定結果 revision，固定後禁止。PENDING_REREVIEW／REREVIEW_IN_PROGRESS 的初審已固定，不存在初審 revision 入口。依 DD-03，僅目前有效初審結果的合法提交醫師可固定；操作 binding 由 D-054 定案，本頁依此提供「固定初審」（PR #56）：

* 顯示：`REVISION` 模式的次要按鈕；是否可按以案件詳情 `allowedActions` 的 `FIX_INITIAL_REVIEW` 為準，前端不自行判斷規則。
* 固定目標：`basedOnVersion`（目前有效的初審結果）。畫面上必須已載入這一版，載入中、載入失敗或版本不符時不可按。
* 表單有尚未提交的修改時不可按；命令與之後的重新載入期間鎖定表單與所有命令按鈕。
* 成功後依回應的 `caseStatus` 提示是否已送往複審，並重新載入；失敗時重新整理畫面，以後端狀態為準（D-054 第 7 點）。
* 固定後為 `READONLY_BLOCKED`。尚未結案或取消時 `blockedReason` 為 `INITIAL_REVIEW_FIXED`，顯示「初審已固定，不可再修改。」；已結案或取消時，後端回終態代碼（`CASE_ALREADY_CLOSED`／`CASE_ALREADY_CANCELLED`），沿用既有的終態提示（判斷順序見 api-spec 的 DD-03 節）。
* 提交初審後的提示為「尚未固定」，不再顯示送往複審（D-054 第 3 點）。

已固定且不需複審時由 manager 正式結案。其他頁面輸出此結果時適用 D-033。

驗證映射：EX-041～052／TS-DA-001～012。其他角色已接受的資料政策不變；不以規格更新宣稱程式已落地。
