# Decision Log v1

## 1. 文件目的

本文件用於記錄品質審查系統在 DDD 設計過程中，已明確定稿的關鍵決策。

本文件的用途：

- 作為後續 domain model、state machine、API spec、persistence model、測試案例的共用 authority
- 避免同一議題在不同文件中被重複推翻或各自解讀
- 協助後續實作、code review、規格變更評估時快速定位既有決策

本文件不重新描述完整需求，也不取代：
- 需求書
- domain model
- state machine
- permission matrix
- API spec
- persistence model

---

## 2. 使用原則

1. 本文件只記錄「已決定」事項，不記錄尚未決定的 brainstorming。
2. 若某決策會影響多份文件，應以本文件為索引，再同步更新相關設計文件。
3. 若後續要推翻既有決策，應新增新版本 decision，而不是直接靜默覆蓋。
4. 若某項規則僅屬權限 / scope 問題，不應誤寫成 domain invariant。
5. 若某項規則已進入 decision log，後續 API / persistence / implementation 不應自行另解。

---

## 3. 決策狀態定義

```yaml
decision_status:
  - proposed
  - accepted
  - superseded
  - rejected
```

本版保留 accepted 決策及其 superseded 歷史；部分取代以 Status 下的範圍說明為準。

---

## 憲法草案

> 本節是全專案原則，位階高於本檔所有個案裁決（D-xxx）。後續裁決不得牴觸本節；要牴觸，必須先以新的裁決修改本節的條文。本節預定提升為獨立的憲法文件，提升之前以這裡為準（D-072）。
>
> 條文以「第 N 條」編號，與 D-xxx 分開。頒布與修改都以個案裁決記錄，條文旁註明出處；條文只放在本節，不在其他地方重複。

### 第一條　日期時間的表示（D-072 頒布）

1. 凡是表示某一時刻的值，跨出程式邊界時一律使用 ISO-8601 延伸格式，帶時區位移（`Z` 或 `±hh:mm`），而且秒必須寫出。程式邊界包括 HTTP 請求與回應、事件的欄位、稽核 `detail`、匯出、規格範例，以及資料庫以外的任何儲存或傳遞。
2. 輸出一律正規化為 UTC（`Z`）。輸入接受任何位移；不帶時區的輸入一律拒絕（`VALIDATION_ERROR`）。
3. 程式內部以時間點表示（Java 用 `Instant`）。業務上需要「當地日期」的地方，一律以 `Asia/Taipei` 換算，換算的位置必須在裁決中寫明。
4. 只有日期、沒有時刻的值（`YYYY-MM-DD`）不受第 1 點約束，但必須由裁決明文指定，並寫明以哪個時區解讀。

---

## 4. 決策清單

---

## D-001 結案後不允許 revision（修訂 - B4）

### Status

`accepted`（部分取代）

> 部分被 D-032 取代：撤銷 CLOSED 複審 revision 例外；保留 CLOSED terminal、禁止新提交與 reopen。下列為歷史決策原文。

### Category

`domain-lifecycle`

### Decision

案件一旦進入 `CLOSED` 狀態，不允許狀態轉移或重開。然而，**複審 revision（分數修正）允許在 CLOSED 案件上進行**，因為：
1. revision 不改變案件狀態（案件仍保持 CLOSED）
2. revision 不構成 reopen
3. revision 只修正分數，不改變生命週期
4. 最終分數會被重新計算

初審 revision 在 CLOSED 案件上仍然禁止。

### Rationale

* 複審自動結案案件，修正分數的唯一時機是結案後
* 追加 revision 是 append-only，不改變案件狀態
* CLOSED 狀態應防止 reopen，但不應防止「已結案案件的分數微調」
* 此例外安全且合理

### Affected Artifacts

* `domain-model.md`
* `state-machine.md`
* `application-service.md`
* `api-spec.md`
* `persistence-model.md`
* `test-scenarios.md`

### Consequences

* `CLOSED` 後不可 reopen 或進行狀態轉移
* `CLOSED` 後不可新的初審提交或複審提交
* `CLOSED` 後**允許複審 revision**（例外規則，見 D-021）
* 初審 revision 在 CLOSED 上仍禁止

---

## D-002 初審 revision 僅限原審查醫師

### Status

`accepted`

### Category

`permission-and-domain-guard`

### Decision

已提交初審結果的 revision，只能由原審查醫師發起。

### Rationale

* 修正應由原責任人負責
* 避免行政角色直接改寫專業審查結果
* 使責任歸屬與 audit trail 一致

### Affected Artifacts

* `permission-matrix.md`
* `domain-model.md`
* `application-service.md`
* `api-spec.md`
* `test-scenarios.md`

### Consequences

* `ReviseInitialReviewUseCase` 需驗證 actor 是否為原審查醫師
* 非原審查醫師不得代修
* manager / sysadmin / auditor 不可代為修正初審

---

## D-003 複審 revision 僅限複審醫師

### Status

`accepted`

### Category

`permission-and-domain-guard`

### Decision

已提交複審結果的 revision，只能由複審醫師發起。

### Rationale

* 複審最終分數由複審醫師決定
* 後續修正仍應維持相同責任歸屬
* 避免最終結論被非責任人修改

### Affected Artifacts

* `permission-matrix.md`
* `domain-model.md`
* `application-service.md`
* `api-spec.md`
* `test-scenarios.md`

### Consequences

* `ReviseRereviewUseCase` 需驗證 actor 是否為複審醫師
* 非複審醫師不得代修複審結果

---

## D-004 revision 採 append-only，不覆寫舊提交

### Status

`accepted`

### Category

`revision-model`

### Decision

revision 必須建立新的 submission record，舊版保留並標記為 `SUPERSEDED`，不得直接覆寫既有提交。

### Rationale

* 需求要求已送出結果不得直接覆寫
* 需保留修正紀錄供稽核
* 有利於版本追蹤與責任釐清

### Affected Artifacts

* `domain-model.md`
* `application-service.md`
* `domain-events.md`
* `api-spec.md`
* `persistence-model.md`
* `test-scenarios.md`

### Consequences

* `review_submission` 需有 `revision_no`
* 舊提交不可被 update 成新版內容
* 新版建立後，舊版轉為 `SUPERSEDED`

---

## D-005 revision 不等於 reopen

### Status

`accepted`

### Category

`state-machine`

### Decision

revision 不構成案件 reopen，也不應直接改變案件主狀態。

### Rationale

* submission revision 與案件生命週期應分離
* 避免單純修正提交內容時意外回退案件狀態
* 降低流程複雜度

### Affected Artifacts

* `state-machine.md`
* `application-service.md`
* `api-spec.md`
* `test-scenarios.md`

### Consequences

* revision 成立時，預設不改變 `ReviewCase.case_status`
* 若未來要支援 correction workflow，需另立流程

---

## D-006 `CANCELLED` 為 terminal state

### Status

`accepted`

### Category

`state-machine`

### Decision

案件一旦進入 `CANCELLED`，不得再審、不得 revision、不得 reopen。

### Rationale

* 取消案件應終止正常審查流程
* 避免取消後又回到一般審查流程，造成語意混亂

### Affected Artifacts

* `domain-model.md`
* `state-machine.md`
* `api-spec.md`
* `test-scenarios.md`

### Consequences

* `CANCELLED` 後不可初審 / 複審 / revision
* 僅保留查詢與稽核能力

---

## D-007 重複抽選限制範圍為同批次

### Status

`accepted`

### Category

`sampling-rule`

### Decision

同一案件的重複抽選限制範圍為「同批次」，不延伸到跨批次、跨週期或同專案永久排除。

### Rationale

* 現階段先採最小必要限制
* 避免過早引入跨批次排重規則與歷史查詢成本
* 保留後續依業務需要升級規則的空間

### Affected Artifacts

* `domain-model.md`
* `api-spec.md`
* `persistence-model.md`
* `test-scenarios.md`

### Consequences

* `sampling_batch_selected_case` 需有 `(batch_id, source_case_key)` unique constraint
* 不做 cross-batch duplicate exclusion
* 不做 cycle-level duplicate exclusion

---

## D-008 院方管理者可查看本院完整作答明細

### Status

`accepted`

### Category

`permission-and-visibility`

### Decision

`HOSPITAL_MANAGER` 可查看本院案件的完整作答明細、評語與附件資訊。

### Rationale

* 院方管理者需負責追蹤、管理、稽核本院審查品質
* 若僅能看摘要，難以實質管理案件品質

### Affected Artifacts

* `permission-matrix.md`
* `api-spec.md`
* query / read model 設計
* `test-scenarios.md`

### Consequences

* manager detail API 應回 full detail view
* scope 限制為 hospital only
* 此規則屬 access policy，不寫成 domain invariant

---

## D-009 稽核角色僅限授權院區 / 授權範圍

### Status

`accepted`

### Category

`permission-and-scope`

### Decision

`AUDITOR` 不具預設跨院全域查詢權，只能查詢授權院區或授權範圍內資料。

### Rationale

* 需求要求區分跨院與院內資料可見範圍
* 稽核角色不應預設擁有全域可見性

### Affected Artifacts

* `permission-matrix.md`
* `api-spec.md`
* query scope filter
* `test-scenarios.md`

### Consequences

* 稽核查詢需帶入授權 scope 過濾
* 不得預設以 global 查詢所有院區資料

---

## D-010 系統管理員僅能查看 metadata

### Status

`accepted`

### Category

`permission-and-visibility`

### Decision

`SYSTEM_ADMIN` 僅能查看平台治理與操作 metadata，不可查看完整評分內容、評語全文與附件內容。

### Rationale

* system admin 角色屬平台治理，不屬院內業務審查角色
* 符合最小權限原則
* 避免平台治理角色接觸不必要的業務內容

### Affected Artifacts

* `permission-matrix.md`
* `api-spec.md`
* query / response masking 設計
* `test-scenarios.md`

### Consequences

* metadata view 與 full detail view 需分離
* system admin 查詢 detail API 時只能回 metadata 視角

---

## D-011 抽選與案件需保留正式 version + snapshot 追溯

### Status

`accepted`

### Category

`versioning-and-traceability`

### Decision

批次、案件、submission 均需保存正式 version reference 與 immutable snapshot 參照，以支援追溯與重現。

### Rationale

* 需求要求案件與批次可追溯規則版本與評分版本
* 僅存 version id 不足以完全重現當時判定
* 僅存 snapshot 又缺正式受控版本關聯

### Affected Artifacts

* `domain-model.md`
* `persistence-model.md`
* `api-spec.md`
* `test-scenarios.md`

### Consequences

* 採 `version reference + immutable snapshot` 雙軌
* `sampling_batch_snapshot`
* `review_case_snapshot_ref`
* `review_submission_snapshot`
  皆需存在

---

## D-012 複審最終分數（修訂 - B4）

### Status

`accepted`

### Category

`domain-rule`

### Decision

案件的最終分數為「初審分數」與「複審分數」的加權平均值，而非單純由複審分數決定。

默認權重配置：initialReviewWeight = 0.5, rereviewWeight = 0.5（各佔 50%）。

權重可按 ProjectVersion 配置，但保持一致性。

### Rationale

* 複審的角色不是「推翻」初審，而是「確認與調整」
* 加權平均反映初審與複審的共同決策權
* 允許業務按不同專案調整權重配置，支援差異化品質政策
* 明確定義「最終分數」計算公式，避免後續解釋衝突

### Affected Artifacts

* `domain-model.md`
* `state-machine.md`
* `application-service.md`
* `permission-matrix.md`
* `api-spec.md`
* `persistence-model.md`
* `test-scenarios.md`

### Consequences

* finalScore = initialReviewScore × initialReviewWeight + rereviewScore × rereviewWeight
* `ProjectVersion` 需存儲 `initialReviewWeight`, `rereviewWeight`
* 權重在版本發布時固定，不可事後改變
* 複審完成後，系統自動計算最終分數（不需複審醫師手工輸入）
* 複審 revision 時也需按相同公式重新計算最終分數

---

## D-013 retry 沿用原 batch snapshot，不使用後續新發布 version

### Status
`accepted`

### Category
`sampling-retry-semantics`

### Decision
當 `FAILED` batch 執行 retry 時，新的 retry batch 必須沿用原 batch 的 snapshot 基礎，不得改用 retry 發生當下後續新發布的 project version 或 score sheet version。

### Rationale
- retry 的語意是「重做原失敗執行」，而不是「以新規則重新跑一次抽選」
- 若 retry 自動改用新 version，會造成：
  - retry 與 re-execute 語意混淆
  - 舊 batch 與新 batch 難以比較
  - traceability 失真
  - retry 結果受版本漂移污染
- 若業務要使用新規則重跑，應走新的正式抽選，而不是 retry

### Affected Artifacts
- `specification-by-example.md`
- `test-scenarios.md`
- `domain-model.md`
- `application-service.md`
- `api-spec.md`
- `persistence-model.md`

### Consequences
- `RetrySamplingBatchUseCase` 應以原 batch snapshot 作為 retry 基礎
- retry 建立的新 batch 應保留：
  - 新 `batchId`
  - `retryOfBatchId = oldBatchId`
  - 與原 batch 相同或等價的 snapshot 參照
- retry batch **不應** 因為之後有新發布 version，而自動改吃新規則
- 若要使用最新 published version，應重新執行新的正式抽選流程，而非 retry

### Non-Goals
- 本決策不處理 batch 原始失敗原因的分類
- 本決策不定義「重新正式抽選」的 command 細節
- 本決策不代表 retry 必須重用完全相同的技術執行環境；它只固定業務規則基礎必須一致

---

## D-014 visibilityRule 延後至 B3/B4 定義與實作

### Status
`accepted`

### Category
`scoresheet-design`

### Decision
ScoreSheetItem 的 `visibilityRule`（題目可見性規則）延後至 B3/B4 階段，待案件審查流程明確後再定義具體行為與持久化方式。B1b 階段不實作此欄位。

### Rationale
- B1b 範圍是 ScoreSheetDefinition CRUD + Query，尚無案件審查流程
- `visibilityRule` 的語意依賴審查者角色、案件狀態等 B3/B4 才定義的行為
- 過早實作會造成 schema 與行為不一致
- 延後不影響 B1b 功能完整性

### Affected Artifacts
- `persistence-model.md` — `visibility_rule` 欄位標記為 reserved/未實作
- `domain-model.md` — ScoreSheetItem 暫不包含 visibilityRule
- `api-spec.md` — ScoreSheet API response 不含 visibilityRule

### Consequences
- B1b persistence model 不建立 `visibility_rule` 欄位
- B3/B4 階段需新增 decision 定義 visibilityRule 行為後再實作
- 若業務緊急需要，須回到 decision-log 提出新 decision

---

## D-015 ScoreSheet 採 create-then-update 模式

### Status
`accepted`

### Category
`scoresheet-design`

### Decision
ScoreSheetDefinition 的建立採 create-then-update 模式：`POST /score-sheets` 只需 `{ projectId }` 即可建立空白草稿，後續透過 `PUT /score-sheets/{id}` 更新內容（6 相位 command）。

### Rationale
- 前端可先建立草稿取得 ID，再逐步填寫 sections 與 items
- 避免單次 POST 需提交完整結構（sections + items），降低前端複雜度
- 與 ReviewProject 的 create-then-update 模式一致
- 支援自動存檔 / 暫存場景

### Affected Artifacts
- `api-spec.md` — § 8.1 POST 只需 `{ projectId }`，§ 8.2 PUT 承載完整 updateDraft command
- `persistence-model.md` — 新建時僅有 header，sections/items 在 update 時寫入

### Consequences
- 新建 ScoreSheet 的 API response 只回傳 `scoreSheetId`
- 前端 UI 需先 POST 建立 → 再 PUT 更新內容
- 若未來需支援一次性 POST 完整結構，須新增 decision 或另開 endpoint

---

## D-016 Persistence model 使用 JPA surrogate key

### Status
`accepted`

### Category
`persistence-design`

### Decision
所有 JPA entity 的 primary key 使用 surrogate key（`bigint` auto-generated），business key 保留為 unique column。parent-child 關係的 FK 參照 surrogate PK。

### Rationale
- JPA `@GeneratedValue` 慣用做法，簡化 ORM mapping
- 業務鍵（如 `sectionId`, `itemId`）仍保留為 unique constraint，不影響業務查詢
- surrogate FK 比 composite business FK 更高效、更容易 index
- 原 persistence-model.md 使用 varchar PK 是設計期草案，實作時選擇 JPA 慣用方式更務實

### Affected Artifacts
- `persistence-model.md` — score_sheet_section 和 score_sheet_item 改為 `id: bigint PK (surrogate)`
- 現有 JPA entity 已使用此模式，本決策為追認

### Consequences
- 所有 child entity FK 參照 parent surrogate PK
- business key 作為 unique constraint 保留查詢與驗證能力
- API 層不暴露 surrogate key，仍以 business key 為外部識別

---

## D-017 複審醫師不可為同案的初審醫師

### Status

`accepted`

### Category

`permission-and-domain-guard`

### Decision

任何案件的複審醫師不可為該案的初審醫師。

### Rationale

* 複審的語意是「獨立審查」，而非「同人自我檢查」
* 防止初審與複審由同一醫師操作，確保品質檢查有效性
* 符合內部稽核基本原則

### Affected Artifacts

* `permission-matrix.md`
* `domain-model.md`
* `application-service.md`
* `api-spec.md`
* `test-scenarios.md`

### Consequences

* `AssignRereviewUseCase` 需驗證 assigned_doctor ≠ original_initial_reviewer
* assignment API 應在指派複審前檢查此條件
* 若違反，API 應回傳明確 error（如 `SELF_REVIEW_NOT_ALLOWED`）

---

## D-018 複審期間複審醫師看不到初審答案與分數

### Status

`superseded`

> `superseded` by D-033：撤銷複審完成後可查看初審內容的規則；改為全生命週期盲審。下列為歷史原文。

### Category

`permission-and-visibility`

### Decision

複審醫師在進行複審時，不可看到初審的原始答案、評語與分數。複審醫師應獨立評分，複審完成後才可查看初審內容作為參考。

### Rationale

* 複審的核心是「獨立評估」，若提前暴露初審結果，易造成偏見
* 保證複審的獨立性與可信度
* 符合品質管理的盲評原則

### Affected Artifacts

* `permission-matrix.md`
* `api-spec.md`
* `domain-model.md`
* `test-scenarios.md`

### Consequences

* `GetReviewCaseUseCase` 需有不同視角：
  - `initial_reviewer` 視角：可看初審內容
  - `rereview_doctor` 視角（複審中）：隱藏初審分數與答案
  - `rereview_doctor` 視角（複審後）：可看初審內容
* review case detail API 需按 actor 與 case status 動態遮蔽字段
* UI 層應不顯示初審內容直到複審提交完成

---

## D-019 自動閾值評估與自動進入複審

### Status

`accepted`（部分取代）

> 部分被 D-031 取代：閾值判斷與自動進複審延至初審固定後；手工派複審與無需複審的手工結案均要求初審固定。保留 > threshold、≤ threshold／null 分支與 manager 責任。下列為歷史原文。

### Category

`state-machine-and-automation`

### Decision

當初審分數 > quality_threshold 時，案件自動進入 `PENDING_REREVIEW` 狀態。

當初審分數 ≤ threshold 或 threshold 為 null 時，案件進入 `INITIAL_REVIEW_COMPLETED` 狀態；院方管理者可選擇手工關閉或手工派發複審。

### Rationale

* 達不到品質閾值的案件應自動進入複審以保障品質
* threshold ≤ score 的案件不強制複審，但保留人工干預空間
* 避免複審人力浪費，同時保留靈活性

### Affected Artifacts

* `state-machine.md`
* `application-service.md`
* `domain-model.md`
* `api-spec.md`
* `test-scenarios.md`

### Consequences

* `SubmitInitialReviewUseCase` 需在 submission 成功後觸發閾值檢查
* 若 score > threshold：case state 自動轉為 `PENDING_REREVIEW`
* 若 score ≤ threshold 或 threshold == null：case state 轉為 `INITIAL_REVIEW_COMPLETED`
* 從 `INITIAL_REVIEW_COMPLETED` 有手工 command 進入 `PENDING_REREVIEW`
* `INITIAL_REVIEW_COMPLETED` 也可手工進入 `CLOSED`

---

## D-020 計分權重與不變性

### Status

`accepted`

### Category

`domain-rule`

### Decision

ProjectVersion 中存儲 `initialReviewWeight` 與 `rereviewWeight`，默認各 0.5。

約束條件：`initialReviewWeight + rereviewWeight = 1.0`，且兩者均 > 0 並 ≤ 1。

權重在 ProjectVersion 發布時固定不變，不可事後修改。

### Rationale

* 權重決定最終分數，應與版本綁定，支持版本間的可對比性
* 發布後不可修改，否則會改變同版本內已結案案件的分數回溯
* 明確約束保證計算公式的合法性

### Affected Artifacts

* `domain-model.md`
* `persistence-model.md`
* `api-spec.md`
* `test-scenarios.md`

### Consequences

* `ProjectVersion` aggregate 新增 `initialReviewWeight`, `rereviewWeight` 字段
* publish API 時應驗證權重和 = 1.0 且均 > 0
* published version 的權重欄位設為 immutable
* 若業務要改權重，必須建立新版本

---

## D-021 複審 Revision 允許在 CLOSED 案件上（D-001 例外）

### Status

`superseded`

> `superseded` by D-032：CLOSED 後不再有複審 revision 例外。下列為歷史原文。

### Category

`revision-exception`

### Decision

複審 revision（修正複審分數）允許在案件已進入 `CLOSED` 狀態後進行。這是 D-001「結案後不允許 revision」規則的例外。

### Rationale

* 複審自動結案案件，若禁止複審 revision，複審醫師發現錯誤後無法修正
* revision 不改變案件狀態（案件仍保持 CLOSED），不構成 reopen
* revision 是 append-only，新版本 submission 清晰記錄修正歷史
* CLOSED 狀態的防護是「防止狀態轉移」和「防止新提交」，不應防止「已提交結果的分數微調」
* 此例外安全且合理

### Affected Artifacts

* `state-machine.md`
* `domain-model.md`
* `application-service.md`
* `api-spec.md`
* `test-scenarios.md`

### Consequences

* `ReviseRereviewUseCase` 需允許在 case status = `CLOSED` 時觸發
* 初審 revision 在 `CLOSED` 上仍禁止（不包含在本例外內）
* revision 後重新計算 finalScore（見 D-020）
* revision submission 仍遵循 D-004 append-only 原則

---

## D-022 — API Path Model: Case-Rooted Sub-Resource Style

### Status

`accepted`（部分取代）

> 部分被 D-058 取代：路徑樣式改為 stage 在前（`/review-cases/{caseId}/{stage}/...`），提交命令的路徑不帶 `submissionId`，並保留 `GET /review-submissions/{submissionId}`。保留 case-rooted、command 一律使用 `POST`。下列為歷史決策原文。

### Category

`api-design`

### Decision

所有 review workflow command endpoint 採用 case-rooted sub-resource path 風格：
`/review-cases/{caseId}/submissions/{submissionId}/{stage}/action`。
所有 command method 使用 `POST`。舊的 `/review-submissions/{submissionId}/...` paths 廢除。

### Rationale

* GAP-04 發現 api-spec.md（submission-rooted）與 implementation（case-rooted）不一致
* 實作已有 78+ tests 以 case-rooted paths 通過，零 consumer migration 成本
* case-rooted 風格使 caseId 成為必要路徑參數，強化 hospital scope 驗證
* 一致性優先

### Affected Artifacts

* `api-spec.md` — 11.3、11.4、12.3、12.4、13.1 更新為 case-rooted paths

### Consequences

* frontend 從第一天就以統一路徑開發
* `GET /review-submissions/{submissionId}` → `GET /review-cases/{caseId}/submissions/{submissionId}`
* `POST /review-submissions/{submissionId}/...` → `POST /review-cases/{caseId}/submissions/{submissionId}/...`

---

## D-023 — 角色驗證失敗使用 ROLE_DENIED error code

### Status

`accepted`

### Category

`error-handling`

### Decision

HTTP 403 因角色不符觸發時，使用獨立 error code `ROLE_DENIED`（對應 `RoleDeniedException`），
而非混用 `UNAUTHORIZED` 或 generic `FORBIDDEN`。

### Rationale

* GAP-06 發現 `UnauthorizedException` 命名容易與 HTTP 401（未認證）混淆
* `ROLE_DENIED` 語意更精確，對應「已認證但角色不允許」
* 統一 error code 有助前端精確錯誤處理

### Affected Artifacts

* `api-spec.md` — Section 4.1、5.2 更新
* `application-service.md` — 例外類別名稱

### Consequences

* `UnauthorizedException` 改名為 `RoleDeniedException`
* 所有 403 role 驗證失敗一律回傳 `ROLE_DENIED`
* `UNAUTHORIZED`（401）維持原語意（未登入 / 憑證失效）

---

## D-024 — 所有 use case 強制 hospital scope guard

### Status

`accepted`

### Category

`permission-and-domain-guard`

### Decision

所有處理 `ReviewCase` 或 `SamplingBatch` 的 use case，
在 `requireRole` 與 aggregate 載入後，必須執行 `requireHospitalScope` 驗證，
確保 actor 所屬院所與案件/批次的院所一致。
違反時回傳 `403 HOSPITAL_SCOPE_MISMATCH`。

### Rationale

* GAP-01 發現部分 use case 缺乏 hospital scope 驗證，存在跨院資料存取風險
* hospital scope guard 是 defense-in-depth 層：即使 JWT 有效，仍需確保 actor 在正確院所範圍內
* 此為 access policy，不應寫成 domain invariant

### Affected Artifacts

* `application-service.md` — 所有 ReviewCase / SamplingBatch use case 的 orchestration 描述
* `api-spec.md` — Section 4.2、5.2 新增 `HOSPITAL_SCOPE_MISMATCH`
* `specification-by-example.md` — 新增 EX-031

### Consequences

* use case orchestration 標準順序：`requireRole` → load aggregate → `requireHospitalScope` → identity guard → domain method
* 違反 hospital scope 一律回傳 `403 HOSPITAL_SCOPE_MISMATCH`

---

## D-025 — ReviewCase 新增 latestRereviewSubmissionId

### Status

`accepted`

### Category

`domain-model-extension`

### Decision

`ReviewCase` aggregate 新增 `latestRereviewSubmissionId` 欄位，
在 `GET /review-cases/{caseId}` response 中回傳，供前端直接導覽至最新複審 submission。

### Rationale

* GAP-13 發現前端需要此欄位才能導覽至複審作業頁，而目前無法從案件詳情直接取得
* 此欄位語意明確（最新複審 submission）、不改變 domain invariant
* 由 use case 在 rereview submission 建立時同步更新

### Affected Artifacts

* `domain-model.md` — ReviewCase 新增欄位
* `persistence-model.md` — review_case 新增 column
* `api-spec.md` — Section 10.2 新增欄位說明

### Consequences

* `latestRereviewSubmissionId` 在無複審時為 `null`
* 建立 rereview submission 的 use case 負責更新此欄位

---

## D-026 — D-018 遮罩在 application layer 實作（view level）

### Status

`accepted`（部分取代）

> 部分被 D-033 取代：撤銷「無 SUBMITTED 複審才遮罩」條件；保留 application/view layer 遮罩及 maskedFields 慣例。下列為歷史原文。

### Category

`permission-and-visibility`

### Decision

D-018（複審期間複審醫師看不到初審答案與分數）的遮罩邏輯，
在 application layer 的 `GetSubmissionDetailUseCase` 中根據 actor 角色與案件查詢狀態執行，
而非在 domain layer 實作。遮罩為 view-level 操作，不改變 domain state。

判斷條件：actor 為 `REREVIEWER` 且案件無 `SUBMITTED` 複審 submission 時，
將 `answers`、`comment`、`totalScore` 設為 `null`，並於 response 加入 `maskedFields`。

### Rationale

* 遮罩是 response shaping / access policy，不是 domain invariant
* 放在 application layer 可清楚區分「能不能看到資料」與「資料本身是否合法」
* domain layer 的 `ReviewSubmission` 不應因 actor 視角不同而改變其值

### Affected Artifacts

* `application-service.md` — `GetSubmissionDetailUseCase` 說明
* `api-spec.md` — Section 13.1 新增 masking 行為說明
* `specification-by-example.md` — 新增 EX-032、EX-033

### Consequences

* `maskedFields` 僅在有遮罩時出現於 response，無遮罩時不帶此欄位
* 前端必須根據 `maskedFields` 存在與否決定顯示行為

---

## 5. 已收斂但不列為 domain invariant 的決策

下列事項雖已決定，但屬 access / view / scope，不應寫成 domain invariant：

```yaml
non_domain_invariant_decisions:
  - HOSPITAL_MANAGER 可查看本院完整作答明細
  - AUDITOR 僅限授權院區 / 授權範圍
  - SYSTEM_ADMIN 僅能查看 metadata
```

這些應由：

* permission matrix
* query scope filter
* response masking
* authorization guard

落地。

---

## 6. 決策相依關係

```yaml id="j5j5w0"
decision_dependencies:
  - D-001 結案後不允許 revision
    influences:
      - D-004 append-only revision
      - D-005 revision 不等於 reopen
      - API revise endpoints
      - state terminal rules

  - D-002 初審 revision actor
    influences:
      - permission matrix
      - ReviseInitialReviewUseCase
      - revise initial API guard

  - D-003 複審 revision actor
    influences:
      - permission matrix
      - ReviseRereviewUseCase
      - revise rereview API guard

  - D-007 同批次重複抽選限制
    influences:
      - sampling invariant
      - selected case unique key
      - batch retry behavior

  - D-014 visibilityRule 延後
    influences:
      - D-015 create-then-update
      - persistence-model.md
      - B3/B4 scoresheet item visibility

  - D-015 ScoreSheet create-then-update
    influences:
      - api-spec.md POST/PUT score-sheets
      - frontend create flow

  - D-016 JPA surrogate key
    influences:
      - persistence-model.md
      - all JPA entity mapping
```

---

## 7. 本版尚未納入的議題

以下議題目前未列入已接受決策，若後續需要，應新增 decision：

* ~~退回初審的最終授權角色~~（D-080 第 6 點：`HOSPITAL_MANAGER`，本院）
* 是否需要 administrative correction workflow
* attachment upload / storage 最終策略
* optimistic locking / idempotency 設計
* dashboard read model 物化策略
* integration event 命名與 payload 正式契約

---

## 8. 後續落地要求

本文件中的 accepted decision，應同步反映到：

* `permission-matrix.md`
* `domain-model.md`
* `state-machine.md`
* `application-service.md`
* `domain-events.md`
* `api-spec.md`
* `persistence-model.md`
* `test-scenarios.md`

若後續某份文件與本文件衝突，應先以本文件檢查該規則是否已被正式接受。


---

## D-027 — CLOSED 後複審修正入口策略（O1-C）

### Status

`superseded`

> `superseded` by D-032：取消 CLOSED 例外修正入口；UI-014 仍為閱讀與合法導頁頁面，不直接提交 revision。下列為歷史原文。

### Category

`frontend-workflow-entry`

### Decision

當 case status = `CLOSED` 時：

- `UI-014` 允許對「原複審醫師」顯示條件式「前往複審修正」導頁入口
- 真正的修正 command 僅在 `UI-013` 執行（例外修正模式）
- 不允許 reopen，不允許新的複審提交

### Rationale

* 對齊 D-021 的 domain 例外與 command page 責任分層
* history page 保持閱讀/導頁定位，不直接提交

### Affected Artifacts

* `ui-page-spec-ui013複審作業頁.md`
* `ui-page-spec-ui014revision歷程頁.md`
* `ui-state-actions-matrix.md`
* `frontend-test-scenarios.md`

### Consequences

* CLOSED 下「新提交」維持 blocked
* CLOSED 下「複審修正」僅限合法責任人，且為 append-only

---

## D-028 — Metadata-only 欄位白名單採 shared base + page extension（O3-C）

### Status

`accepted`

### Category

`permission-and-visibility`

### Decision

`SYSTEM_ADMIN` / metadata-only 視角採：

- shared base whitelist
- per-page extension whitelist（UI-009/UI-010/UI-014）

metadata-only 為 projection，不是獨立頁，不得取得 FULL-only 欄位。

### Rationale

* 在一致性與頁面差異需求間取得平衡
* 可直接支援前端 view-model projection 與 section visibility

### Affected Artifacts

* `permission-matrix.md`
* `api-spec.md`
* `ui-view-model-spec.md`
* `ui-api-binding-matrix.md`

### Consequences

* 白名單成為 metadata-only mapper 的唯一來源
* FULL-only 欄位不得在 metadata-only response 出現

---

## D-029 — Frontend Access Control Strategy: Guard + Directive

### Status

`accepted`

### Category

`frontend-access-control`

### Decision

Frontend 正式採用 **guard + directive** 雙層 access control 策略：

- **Route guard**（`guards/`）負責 **page-level gate**：在 Angular route resolution 階段，以 actor context（`roles`、`hospitalId`）決定頁面是否可進入。
- **Directive**（component-level）負責 **page-internal / component-level gate**：在頁面內根據 actor context 控制個別 UI 元素（按鈕、操作欄、區塊）的可見性與可用性。

兩者共用同一份 actor context 來源，不得各自維護獨立 role truth。

### Rationale

* 分層清晰：guard 不管 component 細節，directive 不管路由切換
* 避免 guard 過度膨脹或 component 自行實作隱式路由攔截
* 對應 I-001 的 pending decision，現已拍板

### Affected Artifacts

* `frontends/quality-inspection-frontend/src/app/guards/` — RoleGuard、ScopeGuard、ProjectionGuard 改為正式實作（目前為 PASSTHROUGH，待 actor context 注入完成後補實）
* `frontends/quality-inspection-frontend/src/app/` — 後續新增 directive 應放入 shared 或對應 feature module
* `frontend.instructions.md` — 補記 access control placement rule
* `frontend-backend-alignment-baseline.md` — I-001 狀態改為 accepted

### Consequences

* `RoleGuard` / `ScopeGuard` / `ProjectionGuard` 目前仍為 PASSTHROUGH；正式化前提為 actor context provider 已完成注入
* 新開發功能不得在 component 內自寫路由跳轉邏輯作為 page-level gate 替代
* component-level 可見性控制統一走 directive，不得硬寫在 template `*ngIf="role === 'xxx'"`

---

## D-030 — Frontend Role Context: RBAC as Formal Source (I-002)

### Status

`accepted`

### Category

`frontend-role-context`

### Decision

Frontend 正式採用 **RBAC**（Role-Based Access Control，以 actor context 的 `roles` 欄位為來源）作為 access policy 的正式來源：

1. **逐步移除 hardcoded role**：既有 hardcoded role（如 `'REVIEWER'`、`'MANAGER'`、`'ADMIN'` 字串）應在涉及修改時優先改接 RBAC-backed guard 或 directive。
2. **新碼禁止新增 hardcoded role**：任何新實作不得引入新的 hardcoded role 字串比對。
3. **Legacy grandfathering**：目前已確認的 hardcoded role 範圍（`cases-worklist/case-list-page.component.ts`、`sampling/batch-list/sampling-batch-list-page.component.ts`）在未被主動修改前，允許暫時維持現況。被修改時，應同步改接 RBAC-backed 機制。

### Rationale

* 消除 frontend role 的 single source of truth 模糊性
* 長期維護性：角色新增 / 異動時只改 actor context provider，不改各頁面
* 對應 I-002 的 pending decision，現已拍板

### Affected Artifacts

* `frontends/quality-inspection-frontend/src/app/features/cases/cases-worklist/case-list-page.component.ts` — 後續修改時應改接 RBAC-backed guard / directive
* `frontends/quality-inspection-frontend/src/app/features/sampling/sampling-batch-list/sampling-batch-list-page.component.ts` — 同上
* `frontend.instructions.md` — 補記 RBAC 優先原則與 hardcoded role 禁止規則
* `frontend-backend-alignment-baseline.md` — I-002 狀態改為 accepted

### Consequences

* 既有 legacy hardcoded role 不強制立即重構，但一旦碰到該 component 就必須改
* 新增任何 access control 邏輯必須以 guard 或 directive 配合 actor context 實作
* `CaseDetailPageComponent` / `RevisionHistoryPageComponent` 已消費 backend `actorRole` 的做法符合本規則，可保留；但 `MANAGER` / `ADMIN` legacy alias 在下次碰到時應同步清除


---

## D-031 — 初審提交、固定與後續流向分離

### Status

`accepted` — 使用者本輪確認。

### Category

`domain-lifecycle-and-revision`

### Decision

* 初審提交與固定為不同業務事實；提交本身不代表固定、進入複審或結案。
* 原提交者可 revision 合法已提交且未固定的初審結果；固定後禁止 revision。
* 初審固定是進入複審的必要條件。系統以固定的初審結果依既有規則判斷：分數 > qualityThreshold 自動進入複審；≤ threshold 或 threshold 為 null 不強制複審，保留 manager 手工派複審選項。
* 手工派複審亦不得繞過初審固定；複審始終建立在已固定初審結果之上。
* 不需複審的案件，只能由院方管理者在初審固定後正式結案；提交、固定本身都不自動結案。

### Supersession / Preserved Rules

部分取代 D-019 的判斷／流向時機及無需複審的結案前置條件；保留其閾值比較、null 分支及 manager 手工派複審責任。
D-002 原責任人 revision、D-004 append-only、D-005 revision 不等於 reopen、D-006 CANCELLED terminal 保留。

### Rationale / Consequences

固定界定初審可修訂窗口，避免複審建立於仍可變動的結果。固定與評分表／ProjectVersion 的 immutable snapshot 是不同事實。
ReviewCase 保護進複審與結案條件；ReviewSubmission 保護提交與 revision。沿用既有 aggregate 邊界，不新增 aggregate。
初審固定授權原列 unknown，已由 DD-03 accepted 補齊；method 名稱、事件技術名稱、API、狀態／儲存表示仍為 UNKNOWN。

### Affected Artifacts

Requirements / glossary、domain-model、state-machine、domain-events、application-service、permission-matrix、API / persistence、examples / test scenarios、UI-010～014 與 frontend bridge。

---

## D-032 — 複審提交與正式結案分離，結案固定結果

### Status

`accepted` — 使用者本輪確認。

### Category

`domain-lifecycle-and-revision`

### Decision

* 複審正式提交不自動 CLOSED，也不自動固定結果。
* 合法複審提交完成且不存在其他既有阻擋條件時，即具備結案資格；資格不等於已結案。不新增分數門檻、額外審批或其他未確認條件。
* 由原複審提交者決定正式結案時間；只有指派角色、manager 身份或曾提交歷史版本，不足以代替目前合法結果的提交責任驗證。
* 已提交且未固定、未 CLOSED／CANCELLED 的複審結果，可由合法原提交者 append-only revision；revision 不直接改變 Case 主狀態。
* 正式結案同時固定尚未固定的複審結果；不得出現已 CLOSED 而結果仍可修訂的成功結果。
* CLOSED 後禁止所有 revision、新提交與 reopen。CANCELLED 保持 terminal。
* D-012／D-020 不變：finalScore = initialReviewScore × initialReviewWeight + rereviewScore × rereviewWeight；默認各 0.5、權重和為 1、均 > 0 且 ≤ 1，發布版本權重不變；複審 revision 後依相同固定初審結果與權重重算。

### Supersession / Preserved Rules

取代 D-021、D-027 的 CLOSED 複審 revision 及入口例外；部分取代 D-001 B4 的例外內容，保留 terminal 與 no-reopen。
取代 state-machine、application-service 等下游「複審提交即結案」語意。
D-003 合法原責任人、D-004、D-005、D-012、D-020、D-023／024 的角色及院所 scope guard 保留。

### Rationale / Consequences

提交、具備結案資格、正式結案是不同業務事實；ReviewCase 保護正式結案，application service 協調提交、有效版本、分數與固定的一致性。
不在本輪新增 CaseStatus／SubmissionStatus、aggregate、endpoint 或 DB 欄位。複審已提交未結案的狀態表示、獨立結案 binding、固定的持久化／併發機制，以及是否提供獨立複審固定操作均為 unknown。
既有資料遷移與 API／事件相容性需後續評估；文件更新不代表實作已對齊。

### Affected Artifacts

D-031 所列相關文件；另含歷程／報表及 UI-013／014 的 CLOSED 操作政策。

---

## D-033 — 複審全生命週期盲審與衍生資訊防洩漏

### Status

`accepted` — 使用者本輪確認。

### Category

`permission-and-visibility`

### Decision

* 複審醫師始終不可取得同案初審答案、分數、評語；提交後、revision 期間、固定後、CLOSED 後均不解除。
* 防止 finalScore 等衍生資訊間接洩漏初審分數。已知複審分數與非零權重時，加權 finalScore 可反推出初審分數，故不得向該複審醫師提供可推回初審資訊的 finalScore、preview、分數差異或等價衍生資訊。
* 規則涵蓋查詢、submit／revision／close 回應、列表／詳情／歷程／compare、報表／匯出與前端快取；不得只隱藏畫面而在 response 暴露值。
* 不改變 manager 本院完整明細、reviewer 合法範圍、auditor 授權院區、system admin metadata-only 等既有政策。複審醫師不可藉視圖／入口切換繞過同案盲審。
* 遮罩仍在 application / view shaping 與 authorization boundary，不能修改 domain 原始分數；maskedFields 慣例保留。

### Supersession / Preserved Rules

取代 D-018 的時段限制及提交後解除遮罩；部分取代 D-026 的條件，保留 application/view layer 位置及既有 maskedFields 慣例。
D-008／009／010、D-012／020、D-017 與 D-028～030 不變；權重計算與資料可見性分開處理。

### Rationale / Consequences

永久盲審避免提交後修訂受到初審資訊影響；最終分數仍由系統按原公式計算與保存。
不預設新 projection enum、DTO、error code 或資料欄位；精確欄位表示、跨角色 actor 的授權合成方式與衍生欄位安全清單為 unknown，實作不得以 unknown 為理由放出受限資料。

### Affected Artifacts

Requirements / glossary、permission-matrix、application-service、API、persistence read model 說明、examples / test scenarios、UI-009～014 與 frontend projection／API binding／測試文件。

## DD-03 — 初審固定操作者與有效結果追溯（Gate 1）

### Status

`accepted` — 2026-11-04，使用者明確確認。

### Decision

1. 只有目前有效初審結果的合法提交醫師可固定該結果；僅有管理者、指派醫師身份或提交過歷史版本不足以授權。沿用既有角色、院所 scope 與 ownership guard。
2. 固定前依既有合法規則 append-only revision；固定後不得修改或 revision。
3. 自動／手工進複審前必須固定初審；需複審與否沿用 D-031 的 >、≤、null 分支。
4. 不需複審時，初審固定後仍須由 HOSPITAL_MANAGER 正式結案；提交及固定均不自動結案。
5. 固定必須可追溯操作者、時間與當時有效 submission；固定與 revision 競爭不得固定過期版本、遺失追溯或讓固定結果被改寫。

### Supersession / Preserved Rules

補齊 D-031 原未定的固定授權及追溯要求；D-031 的其他流程、D-032 複審結案、D-033 永久盲審及其他 accepted 決策不變。保留既有 superseded 原文與歷程。DD-03 不是 D-003（複審 revision）。

### Contract Boundary / UNKNOWN

沿用 ReviewCase／ReviewSubmission、Spring Boot／Gradle 與既有 API baseline；不新增 enum、aggregate、endpoint 或 DB schema。固定 binding、request／response schema、錯誤細碼、重複固定／網路重試語意、狀態／儲存表示、鎖定／版本與交易／事件發布技術、既有資料遷移／相容性方案均為 UNKNOWN。這些項目需後續定案，不代表實作已具備。

### Decision / Evidence Mapping

| 決策 | 規格落點 | Example / Scenario |
|---|---|---|
| 合法有效提交者固定與拒絕冒用 | permission-matrix §10；domain-model DD-03；API DD-03 | EX-053 / TS-DD03-001 |
| 固定前 revision、固定後不可變 | state-machine §4、DD-03；persistence DD-03 | EX-042、054 / TS-DA-002、TS-DD03-002 |
| 複審前置條件 | state-machine §3；application-service §17 | EX-041、054 / TS-DA-001、TS-DD03-002 |
| 無需複審的管理者結案 | requirements §13；permission-matrix §10 | EX-043 / TS-DA-003 |
| 操作者／時間／有效版本追溯與併發 | application、API、persistence DD-03 | EX-054、055 / TS-DD03-002、003 |
| 提交成功／拒絕與既有流程回歸 | API §11、12；D-031／032 | EX-056 / TS-DD03-004；EX-044～047 / TS-DA-004～007 |


## D-034 — 兩條結案路徑與複審獨立 Close Command

### Status

`accepted` — 2026-11-04，使用者明確確認；本決策不是 DD-03 的重新編號。

### Category

`domain-lifecycle-and-permission`

### Decision

1. 不需複審的案件：初審固定後，由符合既有院所 scope 的 HOSPITAL_MANAGER 另行正式結案；初審提交與固定均不自動 CLOSED。
2. 需要複審的案件：先固定初審，再由合法複審醫師執行複審並正式提交有效複審結果。合法提交且不存在其他既有阻擋條件即具結案資格，不新增分數門檻、管理者簽核或額外審批。
3. 具結案資格後，由合法複審醫師另行執行 Close Command，提交不自動造成 CLOSED。「合法」沿用 D-032：須為目前有效合法複審結果的提交責任醫師，並符合既有 REREVIEWER、hospital scope 與 ownership guard；僅有指派、manager 身份、複審角色或歷史版本提交紀錄不足以授權。不新增代理結案權限。
4. Close Command 執行時須重新驗證有效 submission；DRAFT、SUPERSEDED、過期目標、跨案／錯 stage、錯誤 actor／scope、CLOSED／CANCELLED 不得產生新的成功結案。不得把舊版請求默默套用新版。
5. 複審正式結案同時固定尚未固定的有效複審結果；固定、有效版本引用、分數與 CLOSED 須一致。close 與 revision 競爭時，revision 先完成則舊版 close 拒絕；close 先完成則 revision 拒絕。失敗不得留下部分結案／固定或成功事件。CLOSED 後禁止所有 revision、新提交與 reopen。
6. 複審醫師永久不可取得同案初審答案、分數、評語，包含結案後；D-033 的 finalScore 等衍生資訊防洩漏與全部資料出口保護不變。

### Relationship / Preserved Rules

* D-031：保留初審提交／固定分離、固定後才進複審、原 >／≤／null 閾值分支，以及無需複審時 manager 結案責任。
* D-032：確認並明文化獨立 Close Command；保留有效結果原提交者、結案資格、結案同時固定、未固定且非 terminal 時合法 append-only revision、原加權公式與發布版本權重。本次不擴張結案權限，也不恢復 CLOSED revision 例外。
* D-033：完整保留永久盲審與衍生資訊防洩漏，Close Command 不構成解除遮罩的理由。
* DD-03：保留初審固定操作者、有效結果追溯及固定／revision 競爭要求；不授予 manager 代固定權限。
* 本決策為上述 accepted 決策的確認與契約補充，不撤銷其規則；既有 superseded 原文與紀錄保留。

### Contract Boundary / UNKNOWN

Close Command 是獨立業務意圖，不代表本輪已決定 HTTP method／endpoint path、request／response schema、版本 token、error code、提交後狀態表示、固定儲存表示、交易／鎖定／事件發布技術、重複 close／網路重試回應、legacy 資料相容性或遷移方案；以上均為 UNKNOWN。terminal 不允許新的結案轉移，已成功 close 的重放回應語意仍 UNKNOWN。本次不新增獨立複審固定操作、管理者簽核、framework、aggregate 或 enum；不宣稱實作已對齊。

### Decision / Evidence Mapping

| 決策 | 規格落點 | Example / Scenario |
|---|---|---|
| 不需複審由 manager 結案 | requirements §13；permission-matrix §10 | EX-043 / TS-DA-003；EX-056 / TS-DD03-004 |
| 複審提交與 Close Command 分離 | application-service §17；API D-034 | EX-044、046 / TS-DA-004、006 |
| 未提交與錯誤 actor 拒絕 | permission-matrix §10；API D-034 | EX-045、046 / TS-DA-005、006 |
| 過期目標與 terminal 拒絕 | state-machine、API D-034 | EX-057、058 / TS-DC-001、002 |
| close／revision 與失敗一致性 | domain-model、persistence D-034 | EX-059、060 / TS-DC-003、004 |
| 結案後永久盲審 | permission-matrix §10；API D-034 | EX-061 / TS-DC-005；既有 EX-049～052 / TS-DA-009～012 |


## D-035 — 歷史複審身份 UNKNOWN 的完整初審讀取採 Fail-closed

### Status

`accepted` — 2026-11-06，使用者確認方案 A。

### Decision

1. 歷史複審身份不能可靠排除時，不得提供受限初審答案、分數、評語或可反推的衍生資訊。UNKNOWN 必須拒絕完整讀取，不得當作「沒有歷史身份」，也不得默默降級 response。
2. 區分 Proven historical、Proven non-historical、UNKNOWN。匹配的指派／提交事實可證明正向身份；空 Audit、部分缺失、損壞或沒有命中某醫師，不構成負面身份證明。現有來源尚不能產生可信的 Proven non-historical；不得補造完整性標記、legacy 歷史或保留政策。
3. 完整初審讀取仍須先通過既有 Role、hospital scope 與 assignment／ownership 範圍；它們是必要條件，不取代新增的歷史身份安全條件。已證明歷史身份與 UNKNOWN 均使用既有拒絕機制；只有可靠排除後才可能進入原有完整讀取分支。
4. 接受合法 Manager／Auditor 的完整查詢暫時受限，包含測試中未受指派及無需複審案件；目前狀態、rereviewRequired=false 與測試 fixture 的已知過去都不是完整歷史證明。同一安全前置條件不得因 REVIEWER 本人、其他完整讀取角色或入口切換而省略；相關初審本人查詢亦可能被拒絕。
5. 合法 REREVIEWER 仍可在既有 scope 內讀取自己的複審內容；初審永久遮罩，提交／CLOSED／歷史改派均不解除。SYSTEM_ADMIN 繼續既有 metadata-only 白名單與院所 scope；不新增完整內容權限。未定多角色合成不放寬。
6. 本次僅落實 Submission Detail、Case Detail、Revision History 的共同讀取邊界；不新增 API、schema、migration、角色或事件保留機制，不改原始資料、公式、審查流程或 Audit。

### Relationship / Supersession

補充 D-033 的 UNKNOWN 拒絕策略；對 D-008／D-009 與 permission matrix 的完整明細授權增加安全前置條件，部分取代「角色及院所符合即完整讀取」的無條件解讀，保留其角色與 scope 限制。D-024、D-028 的既有院所／metadata 白名單、D-031／032／034、DD-03、原始決策與 superseded 紀錄均保留。此決策不宣稱 Audit 歷史完整。

### Consequences / UNKNOWN

現有來源無法證明負面身份，故本次受保護的完整讀取可能全面遭拒；這是已接受的保守行為，不代表角色或院所錯誤。使用既有 AccessDeniedException／403 ACCESS_DENIED，不新增錯誤回應 schema。恢復完整讀取所需的可靠完整性／legacy 契約仍 UNKNOWN；不以假資料或測試 mock 宣稱已具備。D-032 Red Test 保留，IMP-02B 與 metadata 三個未定值不在本次範圍。

### Mapping

EX-062～065 / TS-FC-001～004；對應既有 78 個 completeness HTTP/JPA 案例、讀取授權 Unit/API 回歸。


---

## D-036 — UI-010 metadata 暫移除 lifecycleLatestStage，Lifecycle 新投影延後

### Status

`accepted`（2026-11-09，依使用者確認）

### Decision

僅部分調整 D-028 的 UI-010 page extension：暫時移除 `lifecycleLatestStage`，欄位不得出現在 metadata-only JSON，包含不得以 null 保留。UI-010 以既有 `caseStatus` 表達目前案件狀態，不將它冒充完整 Lifecycle／Milestone。

UI-010 SYSTEM_ADMIN metadata-only 正式白名單精確為八欄：`caseId`, `caseStatus`, `projectName`, `hospitalId`, `reviewerId`, `rereviewerId`, `updatedAt`, `latestRevisionSummary`。shared base 與其他頁 extension 不變；FULL-only、敏感 nested objects 及未來新增 DTO getter 均不得自動加入。

`updatedAt`、`latestRevisionSummary` 保留，但值契約與實作尚未完成（UNKNOWN）；本次不補值來源，不宣稱 IMP-02A 全面完成。

### Supersession / Compatibility

部分 supersede D-028 的 UI-010 extension 中 `lifecycleLatestStage`；保留 D-028 原文、shared base + page extension 策略及其他頁白名單。這是已確認的 response 欄位移除；repo 引用盤點未發現 Angular 或外部 consumer 的實際依賴，repo 外使用情形 UNKNOWN。

既有 Lifecycle Query、`GET /review-cases/{caseId}/lifecycle` 與 EX-039／TS-TR-005 完整生命週期需求保留；新增 Milestone／Latest Stage 投影實作延後，未取消業務需求。D-024 scope、D-033 永久盲審、D-035 Fail-closed 不變。不修改 State Machine、Domain Event、Audit 或 schema。

### Affected Artifacts / Verification

Glossary、Permission Matrix、API、UI-010、Frontend ViewModel、EX-066／TS-MD-001 與 metadata 序列化／HTTP exact-key tests 同步；兩個保留欄位的值完成度仍為 UNKNOWN。


---

## D-037 — 案件 updatedAt 的持久化、無變更與一致性契約

### Status

`accepted`（依使用者 IMP-02A-MD-02 確認，2026-11-12 再次確認；本輪僅 Authority 與 Red Tests）

### Decision

1. `updatedAt` 表示案件相關業務資料最後更新時間，採案件層級持久化，涵蓋 ReviewCase 與相關 ReviewSubmission；案件建立成功即設定初始值。
2. Initial／Rereview Draft Save 均在範圍內。Draft 業務內容完全未變時禁止儲存：不得寫入 Case／Submission、更新時間、新增 Draft Save Event／Audit，亦不得宣稱新的變更已儲存成功。
3. 既有 role／scope／status／owner／有效引用 Guard 不得被無變更判斷旁路。
4. 時間採統一 UTC 時間點；API 使用 ISO 8601。時間與業務資料由同一交易維護，rollback 不得保留更新時間。
5. 最小併發保證為時間不倒退，且時間更新機制不得造成業務資料遺失；不要求精確代表 commit 順序。
6. 無可信歷史時間的 legacy 案件保留 null，不推測或補造。

### Relationship / Supersession

部分補足 D-036 對 updatedAt 的待定業務契約，保留原決策及八欄 whitelist。實作仍未完成；latestRevisionSummary 的值契約仍 UNKNOWN，Lifecycle Milestone／Latest Stage 延後不變。D-031～035、永久盲審、Fail-closed、原 Guards 與 IMP-01 checkpoint 不因本決策放寬；不修復 D-032。

### Pending Technical Contracts / BLOCKED

No-change 尚無既有專用 Domain／HTTP 錯誤契約。最小建議是明確、可辨識的無變更拒絕結果，沿用既有錯誤外殼；具體 exception／error code／HTTP status 待使用者決定，不在本輪新增映射或測試固定狀態碼。內容正規化、答案順序、null／空字串、數值 scale 等非完全相同情形仍 UNKNOWN。

案件時間欄位／型別、migration／legacy 部署、Clock、原子更新或競爭保護技術未決。現行 schema 無案件時間欄位，現行 Repository 無相關併發機制；不能以 mock、假欄位或僅檢查缺少 getter 宣稱 rollback／時間單調性／資料不遺失已驗證。須在後續契約與實作就緒後補齊真實 JPA 競爭驗證。

### Mapping

EX-067／TS-MD-002；本輪保留現有測試，新增真實 UseCase／JPA／HTTP Red 與 Guard／rollback 對照。測試通過範圍不得擴張為 updatedAt 已完成。


---

## D-038 — Draft No-change 採 409／NO_CHANGES

### Status

`accepted`（2026-11-10，依使用者 IMP-02A-MD-03 確認）

### Decision

Draft Save 業務內容沒有實際變化時，HTTP 回傳 `409 Conflict`，`error.code=NO_CHANGES`，沿用既有 API error envelope，`success=false` 且不得有成功儲存結果。不得更新 Submission、Case.updatedAt 或新增 Draft Save Event／Audit。原有 role／scope／owner／terminal／有效引用等 Guard 必須先執行；有實際變更時原合法儲存能力保留。

### Relationship / Supersession

補足 D-037 的 No-change 回應待決項，保留 D-037 原文與全部 updatedAt 決策。不修改 D-033／035／036、八欄 metadata、Lifecycle 延後及 D-032 已知缺口。此決策未宣稱完整 Draft 比較、持久化或併發已實作。

### Evidence / Remaining UNKNOWN

現有 DomainStateConflictException 已映射 409，可作最小沿用途徑（技術建議，非本決策指定 exception 類別）。現有兩條 Draft API 尚直接回成功結果，無 NO_CHANGES guard。AnswerItem.equals 只覆蓋單筆 item／answer／derivedScore，沒有完整 Draft 比較；Request attachments 未進入 Draft Command／UseCase。附件、順序、正規化與數值 scale 等比較仍 UNKNOWN，不將忽略欄位推定為等價。

### Mapping

EX-068／TS-MD-003：以同 API 成功儲存後重送相同 payload 的 HTTP／JPA Red，以及既有 Guard 優先與 changed-save 對照驗證。updatedAt 持久化／並行設計位於 persistence-model.md，僅為待審技術提案。


---

## D-039 — 審查專案的狀態、啟用與停用

### Status

`accepted`（2026-11-12，依使用者裁決 spec-draft Q-01～Q-04）

### Decision

1. 審查專案的狀態為 `DRAFT`、`ACTIVE`、`DEACTIVATED`。
2. 啟用：`DRAFT` 或 `DEACTIVATED` 可轉為 `ACTIVE`，前置條件是目前版本已發布；未發布時拒絕，`409 INVALID_STATE_TRANSITION`。
3. 停用：只有 `ACTIVE` 可轉為 `DEACTIVATED`。`DEACTIVATED` 不是終點，可再啟用。
4. 草稿不是正式文件，沒有停用的問題：對 `DRAFT` 停用一律拒絕，`409 INVALID_STATE_TRANSITION`。
5. 對已是 `ACTIVE` 的專案啟用、對已是 `DEACTIVATED` 的專案停用：回成功，不改狀態，不發 event，不新增稽核紀錄。

### Relationship / Evidence

既有文件與決策沒有禁止再啟用；`domain-events.md` §4.2「由非啟用轉為啟用」與本決策一致。現行程式把 `DEACTIVATED` 當終點，且重複啟用仍發 event，與本決策不符，尚未修改。`state-machine.md` 尚未補上專案狀態機。

### Mapping

spec-draft：`RP-T-01`～`RP-T-03`、`RP-ACT-01`、`RP-ACT-03`、`RP-DEA-01`、`RP-DEA-02`。


---

## D-040 — 審查專案的建立、草稿更新與版本

### Status

`accepted`（2026-11-12，依使用者裁決 spec-draft Q-05～Q-08、Q-13、Q-14）

### Decision

1. `hospitalId` 取自登入者，請求不帶。
2. `name` 必填且不可空白；同院區的專案名稱可以重複，唯一識別是 `projectId`。`medicalRecordTypes` 至少一個。`description` 選填。
3. 更新草稿時，`name`、`description`、`medicalRecordTypes` 由輸入整組取代。
4. 上述三個欄位屬於版本內容。目前版本已發布後再更新一律拒絕，`409 INVALID_STATE_TRANSITION`。
5. `versionNo` 從 1 開始；發布不遞增；建立下一個草稿版本時才遞增。
6. 欄位格式不合法回 `400 VALIDATION_ERROR`；發布時權重不符合 D-020 回 `422 PROJECT_VERSION_NOT_PUBLISHABLE`。
7. 草稿更新成功要發布 `ReviewProjectDraftUpdated` event。

### Pending

「建立新草稿版本」的 use case 另案處理，尚未設計。對已發布版本再次發布的錯誤代碼未定（現行測試預期 409）。品質線與權重的輸入管道見 spec-draft Q-10，未決。

### Mapping

spec-draft：`RP-CRT-01`、`RP-CRT-02`、`RP-CRT-S2`、`RP-CRT-S3`、`RP-UPD-01`～`RP-UPD-03`、`RP-UPD-S1`、`RP-UPD-S2`、`RP-PUB-03`、`RP-PUB-S2`。TS-PV-003、TS-PV-004 已同步。


---

## D-041 — 專案綁定的是評分表版本，發布前必須已綁定

### Status

`accepted`（2026-11-12，依使用者裁決 spec-draft Q-09）

### Decision

專案綁定的對象是評分表「版本」（`scoreSheetVersionId`），不是評分表本體。發布專案版本時必須已綁定，否則拒絕，`422 PROJECT_VERSION_NOT_PUBLISHABLE`。啟用不再另外檢查綁定。

### Relationship / Evidence

與 `application-service.md` §5、TS-PV-003 及 D-011（案件可追溯到評分表版本）一致。`api-spec.md` §7.6 的請求欄位已改為 `scoreSheetVersionId`。現行程式綁定的是 `scoreSheetId`，且在啟用時才檢查，尚未修改。

### Pending

綁定時是否要求該版本存在且已發布，未定。

### Mapping

spec-draft：`RP-PUB-02`、`ProjectVersion.scoreSheetVersionRef`。


---

## D-042 — 院區範圍一律取自登入者，並適用於審查專案與查詢

### Status

`accepted`（2026-11-12，依使用者裁決 gap 報告 R-02 與 spec-draft Q-11）

### Decision

1. D-024 的院區範圍檢查擴及 `ReviewProject`，以及所有列表、查詢、匯出類的 use case。
2. 範圍判斷所用的院區一律取自登入者；client 傳入的院區參數不得用來決定或擴大可見範圍。

### Relationship / Evidence

補足 D-024（原條文只寫 `ReviewCase` 與 `SamplingBatch`）。gap 報告 2026-11-11 R-02 列出 9 支未檢查的 use case，其中列表類端點的院區來自選填的請求參數，尚未修改。

### Pending

`SYSTEM_ADMIN` 是否不受院區限制，未定。api-gateway 是否另有一層院區檢查，未確認。

### Mapping

spec-draft：`RP-G-03`。


---

## D-043 — 審查專案詳情的讀取角色與欄位

### Status

`accepted`（2026-11-12，依使用者裁決 spec-draft Q-12）

### Decision

`SYSTEM_ADMIN`、`HOSPITAL_MANAGER`、`AUDITOR` 可以查詢專案詳情。回傳欄位為 `projectId`、`hospitalId`、`name`、`description`、`medicalRecordTypes`、`status`、`versionNo`、`versionPublished`、`qualityThreshold`、`initialReviewWeight`、`rereviewWeight`。

### Relationship / Evidence

現行程式拒絕 `AUDITOR`，與本決策不符，尚未修改。

### Pending

`REVIEWER`／`REREVIEWER` 的「唯讀必要範圍」未定，在定義前不開放。


---

## D-044 — Draft 無變更的判定方式

### Status

`accepted`（2026-11-12，依使用者確認）

### Decision

1. 答案以題目 id 對應後比較，不看順序。
2. 數值以數值比較，不看小數位數。
3. 文字欄位的 null 與空字串視為相同。
4. 附件在 Controller 尚未把它傳入 Draft use case 之前，不納入比較。
5. 前端收到 `NO_CHANGES` 時視為「已是最新」，不顯示錯誤。

### Relationship

補足 D-038 標為 UNKNOWN 的比較語意。附件接上之後的比較方式另行決定。


---

## D-045 — 案件的併發保護採樂觀鎖

### Status

`accepted`（2026-11-12，依使用者確認）；2026-11-16 依使用者裁決補上正式資料庫、migration 工具與衝突錯誤代碼，解除 BLOCKED

### Decision

案件的併發保護採版本欄位的樂觀鎖：以過期資料寫入時，後寫者失敗，不得覆寫先寫者的資料。取代 `persistence-model.md`「IMP-02A-MD-03」提案中的悲觀鎖做法；該提案其餘內容（`updatedAt` 欄位、Clock、legacy 保留 null、必要的整合測試）仍為待審提案。

2026-11-16 補充（使用者裁決）：

1. **正式資料庫**：Oracle Database 19c 以上。
2. **migration 工具**：Flyway，版本跟隨 Spring Boot 2.7.18 管理的 8.5.13。已查證該版免費版的 Oracle 支援下限是 12.2（`flyway-core` 8.5.13 `OracleDatabase.ensureSupported`：12.2 以下需 Enterprise 版；19 以上只提示建議升級 Flyway），19c 在範圍內，不需付費。Flyway 10 以上需要 Java 17，後端目前是 Java 11，升級 Flyway 主版本要和升級 Java 一起處理。
3. **衝突的錯誤代碼**：樂觀鎖失敗回 `409 CONFLICT`（沿用既有通用代碼，不新增）。
4. **開發與測試**：繼續用 H2，改用 Oracle 相容模式，由 Flyway 以同一組 migration 建立 schema；Hibernate 不再自動建表。migration 只用 H2 Oracle 相容模式與 Oracle 19c 都能執行的語法。
   - 測試：`ddl-auto=validate`，方言用測試專用的 `H2OracleCompatibleDialect`（`src/test/java/.../infrastructure/persistence/`）。它產生的 SQL 與 `Oracle12cDialect` 完全相同，只調整兩件事：不在啟動時查 H2 沒有的 `ALL_SEQUENCES`（本系統沒有 sequence，自動編號是 identity 欄位）；`validate` 時把 `NUMERIC`／`DECIMAL` 視為與整數、布林型別等價，其餘型別比對不放寬。
   - local 與正式環境：方言用 `Oracle12cDialect`，`ddl-auto=none`，schema 只由 Flyway 管理。不做 `validate` 的原因：Oracle 的 JDBC 把 `NUMBER(19,0)`、`NUMBER(1,0)` 回報為 `NUMERIC`／`DECIMAL`，Hibernate 5 的 `validate` 期望 `BIGINT`、`BIT`，一律判為不符（2026-11-16 在 PR #49 以 H2 Oracle 相容模式實測，真的 Oracle 回報的型別相同）。
     - 更正（2026-11-17）：上句「真的 Oracle 回報的型別相同」是由 H2 實測推論的，沒有在真的 Oracle 上驗證。PR #55 之後在本機 Oracle XE 21c 實測：`Oracle12cDialect` 加 `ddl-auto=validate` 對 V1～V5 建立的 schema 驗證通過；刪掉一個欄位時則正確失敗（`Schema-validation: missing column`），可證實 validate 確實有執行。所以「真的 Oracle 一律判為不符」不成立。local 與正式環境仍維持 `ddl-auto=none`；是否改為 `validate` 需另行裁決，並應在 19c 上確認。
5. **Oracle 的限制**：空字串會被當成 NULL，程式不得依賴空字串與 NULL 的差別；19c 沒有 boolean 型別，布林值用 `NUMBER(1)`；物件名稱上限 128 字元；沒有 `TEXT` 型別，長文字用 `CLOB`（現有 entity 有 `columnDefinition = "TEXT"`，第 2 步修正）；`VARCHAR2(n)` 預設以位元組計長度，UTF-8 中文一字 3 位元組，migration 一律寫 `VARCHAR2(n CHAR)`；自動編號用 `GENERATED BY DEFAULT AS IDENTITY`；表名與欄位名不得使用 Oracle 保留字（Oracle SQL Language Reference 的「Oracle SQL Reserved Words」），現有的只有 `review_submission.comment` 這一個，改為 `comment_text`（只改欄位名，Java 欄位與 API 欄位不變）。

   2026-11-16 以 H2 2.1.214 實測（Flyway 第 1 步）：Oracle 相容模式接受 `VARCHAR2(n CHAR)`、`CLOB`、`NUMBER(1,0)`、`GENERATED BY DEFAULT AS IDENTITY`、`OFFSET … FETCH NEXT`，空字串也會當成 NULL；但不接受 Hibernate Oracle 方言自動建表產生的 `GENERATED AS IDENTITY`。一般模式不接受 `VARCHAR2(n CHAR)`；H2 方言產生的分頁 `LIMIT` 在 Oracle 相容模式會失敗。因此 Oracle 相容模式、Oracle 方言與「schema 由 Flyway 建立」三者要一起切換，不能分開。H2 的 Oracle 相容模式接受名為 `COMMENT` 的欄位，所以保留字的問題測試資料庫抓不到，要另外用測試檢查。另外有 19 個測試類別會換掉資料庫連線：17 個明寫 `@AutoConfigureTestDatabase`，2 個 `@DataJpaTest`（`ReviewCaseEntityRoundTripTest`、`ScoreSheetLegacyDataTest`）預設也會替換；切換時全部要改成不替換（`replace = NONE`）。Flyway 8.5.13 會警告 H2 2.1.214 比它測試過的 2.1.210 新，目前不影響使用。
6. **落地順序**：`build.gradle` 與 `src/test/resources/application-test.yml` 是律法（gate），修改它們要走修法 PR，而修法 PR 不能夾帶程式或 migration（P4），所以導入 Flyway 分三步（2026-11-16 依第 5 點的實測修正）：
   1. 修法 PR（PR #48）：`build.gradle` 加 Flyway 相依；`application-test.yml` 先停用 Flyway（`spring.flyway.enabled: false`），測試仍用一般 H2 與 Hibernate 建表。local profile 會啟用 Flyway，但還沒有 migration，只建立 Flyway 自己的紀錄表。
   2. 建構 PR（PR #49）：加入第一版 migration（以現有 entity 對應的 schema 為準，依第 5 點的 Oracle 寫法）；entity 的 `TEXT` 改為 `CLOB`；第 5 點列出的 19 個測試類別改為不替換資料庫（`@AutoConfigureTestDatabase(replace = NONE)`）、拿掉個別測試的 `ddl-auto=create-drop` 覆寫（與目前的測試設定相同，不影響結果）；`review_submission.comment` 欄位改名為 `comment_text`；加一個整合測試，以 H2 Oracle 相容模式、Oracle 方言、Flyway 建 schema、`ddl-auto=validate` 啟動並執行基本讀寫；加一個測試，從 Hibernate 的對應資料取出所有表名與欄位名，與 Oracle 保留字清單比對，有重疊就失敗；local profile 改為 H2 Oracle 相容模式、`Oracle12cDialect`、Flyway 建 schema、`ddl-auto=none`（見第 4 點）。
   3. 修法 PR（PR #50）：`application-test.yml` 一次切換為 H2 Oracle 相容模式、測試方言 `H2OracleCompatibleDialect`（見第 4 點）、啟用 Flyway、`ddl-auto=validate`，全部測試改用 Flyway 建的 schema。同時拿掉連線字串的 `DB_CLOSE_DELAY=-1`：改成 `validate` 後 Hibernate 不再刪表，而每個測試 context 用一個隨機名稱的資料庫，保留到 JVM 結束會累積記憶體；拿掉後，context 關閉、連線池釋放時資料庫就會關閉。

   之後依序以建構 PR 加入：(a) 案件版本欄位與 D-037 的 `updatedAt`（PR #51，V2）；(b) 下方的評分表參照與 `boundScoreSheetId` 改名（PR #52，V3）；(c) D-054 初審固定的欄位（PR #53，V4）。這些只改 `src/main` 與 migration，不動律法。三項都已完成；之後 D-055 的複審指派歷史與初審讀取者以 PR #55（V5）加入。

### Pending

- CI 無法在 Oracle 19c 上執行 migration，只驗證 H2 Oracle 相容模式。上線前要在院內的 Oracle 19c 實際執行一次 migration，這是已知的剩餘風險。
  - 2026-11-16 在本機以 Docker 的 Oracle XE 21c（21.3.0.0.0）、`Oracle12cDialect` 驗證過一次（PR #55）：V1～V5 依序套用成功，Hibernate schema validate 通過，D-055 與 D-054 的併發測試全部通過。這縮小了風險，但不取代 19c 的驗證（官方 19c 映像需要 Oracle 帳號，這個環境也無法連到其映像站）。

依 2026-11-16 負責人裁決（PR #42 審查），導入 migration 時一併處理評分表參照（已在 PR #52 完成，見下方各點的結果）：

- PR #42 起，專案綁定的評分表、案件的評分表參照、初審提交依據的評分表，存的都是評分表版本 id（D-050 第 1 點；由評分表 id 與版本號組成，沒有新增欄位），載入時只接受版本 id。
- 若屆時有以評分表 id 儲存的既有資料，要轉換成版本 id；目前只用記憶體資料庫，沒有這類資料，所以 PR #42 沒有加相容轉換。PR #52 導入時正式資料庫仍無資料（D-045：正式資料庫自 Flyway V1 起尚未上線），因此不需要轉換。
- 欄位名稱（專案的 `boundScoreSheetId`）沿用舊名、內容是版本 id；改名與資料庫欄位調整在那時一起做。PR #52 已完成：程式改名為 `scoreSheetVersionRef`，資料庫欄位以 V3 改為 `score_sheet_version_ref`，API 回應欄位為 `scoreSheetVersionId`。


---

## D-046 — 品質線：草稿可為空，發布時必填，範圍為整數 1～10

### Status

`accepted`（2026-11-12，依使用者裁決 spec-draft Q-10）；範圍為暫定值

### Decision

1. 品質線（`qualityThreshold`）是建立專案與更新草稿的選填輸入；草稿階段可以是 null。
2. 發布專案版本時品質線必填；為 null 時拒絕，`422 PROJECT_VERSION_NOT_PUBLISHABLE`。
3. 品質線的值是 1 到 10 的整數（暫定）；超出範圍或不是整數回 `400 VALIDATION_ERROR`。

### Relationship / Evidence

保留 D-019、D-031 的「threshold 為 null 不強制複審」分支，不廢止。但本決策生效後，新發布的版本一定有品質線，該分支只會出現在本決策之前建立的資料。現行程式沒有任何 use case 能設定品質線，正常操作建立的專案品質線都是 null，尚未修改。

### Pending

- 權重（`initialReviewWeight`、`rereviewWeight`）的輸入管道與範圍未定：使用者表示「權重也一致」，但 D-020 規定兩個權重相加為 1.0 且各自大於 0、小於等於 1，與「整數 1～10」不相容，待釐清。
- 初審總分的量尺未定。`api-spec.md` §7.1 與 `domain-events.md` 的範例品質線是 80，與 1～10 不一致，範例尚未修改。

### Mapping

spec-draft：`RP-CRT-03`、`RP-UPD-04`、`RP-PUB-04`、`ProjectVersion.qualityThreshold`。


---

## D-047 — SYSTEM_ADMIN 讀取不受院區限制；權重與品質線走同一個輸入管道

### Status

`accepted`（2026-11-12，依使用者裁決）

### Decision

1. `SYSTEM_ADMIN` 的讀取（查詢、列表、匯出）一律跨院區，不做院區範圍檢查。列表查詢時可以用請求參數指定院區來縮小範圍，不指定則看全部。
2. 其他角色的讀取範圍一律是登入者自己的院區（D-042）；請求帶的院區參數不採用。
3. 寫入命令的角色與院區檢查不變。
4. 權重（`initialReviewWeight`、`rereviewWeight`）與品質線走同一個輸入管道：建立專案與更新草稿時可填，發布時依 D-020 驗證。數值規則維持 D-020（相加為 1.0，各自大於 0、小於等於 1），不是整數 1～10。

### Relationship / Evidence

補足 D-042、D-043、D-046 的 Pending。`SYSTEM_ADMIN` 看到的內容仍受 D-036 的 metadata-only 白名單與 D-033 盲審限制，本決策只放寬院區範圍。案件讀取原本對 `SYSTEM_ADMIN` 也檢查院區，已依本決策放寬。權重的輸入管道尚未實作。

### Mapping

spec-draft：`RP-G-03`、`CreateReviewProject` 與 `UpdateReviewProjectDraft` 的權重輸入。


---

## D-048 — 後端採 DDD 加 CQRS：查詢經過 application 的查詢埠，讀取模型不重用寫入側的 entity

### Status

`accepted`（2026-11-14，依使用者裁決）

### Decision

1. 後端的讀寫分離做到「同一個資料庫、同一組資料表、程式路徑分開」這一級。不建立獨立的讀取表或讀取資料庫。
2. 查詢一律經過查詢埠：埠與回傳的 view 定義在 `application`，實作（adapter）在 `infrastructure`。查詢處理器不得直接存取持久層。
3. 讀取模型使用自己的投影（view），不得重用寫入側的 JPA entity 作為查詢結果的型別。
4. `reporting` 不再是獨立的讀取層，其內容逐步搬進 `application` 的查詢側。搬遷完成前的過渡規則：
   - `reporting` 對 `application` 只能依賴 `application.common`。
   - `infrastructure` 不得依賴 `reporting`。
5. 角色檢查與輸入驗證可以用統一的切面處理；院區範圍必須是查詢條件的明確欄位，由登入者決定（D-042、D-047），不得只靠切面隱含套用。

### Relationship / Evidence

- 現況已有六個查詢 adapter 採用第 2 點的寫法（`ReviewCaseQueryPort` 等介面在 `application`，`*QueryAdapter` 在 `infrastructure`）。
- `reporting` 的兩支服務直接使用 `EntityManager` 與 `ReviewCaseEntity`，不符合第 2、3 點；這是既有違規，已凍結在架構規則的基線裡。
- 2026-11-14 以測試確認這兩支服務沒有套用 D-042 的院區範圍，同日修正。這是「讀取側另走一條路徑時，範圍規則容易漏掉」的實例，也是第 2、5 點的理由。
- 本決策補上架構規則 ARCH-01、ARCH-04 的依據：兩條規則的依賴方向原本是依各層責任推定的。

### Pending

- `reporting` 搬進 `application` 的時程與套件命名未定。
- 下列規則尚未寫成閘門：查詢側不得依賴寫入用的 repository 或命令 use case；命令側不得依賴查詢的 view；查詢處理器一律是唯讀交易；每個查詢處理器都必須帶授權註解並接收範圍條件；原生 SQL 只能出現在 adapter。
- 統一的授權與驗證切面尚未設計。盲審遮罩（D-033、D-036）不適用切面，維持明確的 policy。

### Mapping

架構規則：ARCH-01、ARCH-04（分層依賴方向）、ARCH-05（`reporting` 只能依賴 `application.common`）。

---

## D-049 — 已發布版本再次發布的錯誤代碼；更新草稿時沒給的權重回到預設

### Status

`accepted`（2026-11-15，依使用者裁決 `specs/review-project/OPEN-QUESTIONS.md` Q-08、Q-15）

### Decision

1. 對目前版本已發布的專案再次發布，拒絕，錯誤代碼 `INVALID_STATE_TRANSITION`（衝突）。這是狀態問題，不是內容不足以發布；與已發布後更新草稿（D-040 第 4 點）一致。
2. 更新草稿時，有給的權重等於輸入；沒給的權重回到預設 0.50（D-020）。權重不在更新時驗證，發布時才依 D-020 驗證。

### Relationship / Evidence

- 第 1 點補足 D-040 的 Pending「對已發布版本再次發布的錯誤代碼未定」。現行測試 `ReviewProjectApiTest.publishVersion_alreadyPublished_shouldReturn409` 預期的就是衝突，程式不需要改。
- 第 2 點補足 D-047 第 4 點沒寫的情況。理由：結果只由這次的輸入決定，與建立時（沒給的權重是 0.50）一致，也符合 D-040 第 3 點「整組取代」的精神。選項「保留原值」會讓更新變成部分修改；選項「null」會讓每次更新都必須給權重，否則發布一定被拒絕。
- 權重的輸入管道尚未實作（D-047），第 2 點目前沒有對應的程式。

### Mapping

`specs/review-project/`：`RP-PUB-01`、`RP-UPD-S3`。

---

## D-050 — 評分表的版本、建立、更新、發布與查詢

### Status

`accepted`（2026-11-15，依使用者裁決 `spec-draft/score-sheet/OPEN-QUESTIONS.md` Q-16～Q-23，全部採建議；Q-23 的兩個錯誤代碼另行選定）

### Decision

1. **版本的識別（Q-16）。** 評分表版本有自己的 `scoreSheetVersionId`，發布時產生並回傳，版本查詢也回傳（未發布時為 null）；專案綁定的就是這個 id（D-041）。本次只有第一版，「建立新的草稿版本」未定。
2. **建立草稿（Q-17）。** 不檢查專案狀態；同一專案可以有多份評分表，被採用的是專案綁定的那個版本。
3. **錯誤代碼（Q-18）。** 更新已發布的版本、再次發布：`INVALID_STATE_TRANSITION`（衝突）。指向不存在的章節、題目：`SECTION_NOT_FOUND`、`ITEM_NOT_FOUND`（規則違反；評分表本身存在，不用「找不到」類）。重複的章節、題目 id、題目代碼依 api-spec §8.2：`DUPLICATE_SECTION_ID`、`DUPLICATE_ITEM_ID`、`DUPLICATE_ITEM_CODE`（規則違反）。
4. **欄位驗證（Q-19）。** 必填欄位為 null 或空白、章節標題空白、`maxScore` 小於 0、`CONDITIONAL` 沒有 `conditionExpression`、非 `CONDITIONAL` 卻有 `conditionExpression`：一律 `VALIDATION_ERROR`。題目沒有輸入 `weight` 時是 1；`weight` 的數值範圍本次不限制，由計分的規格處理。
5. **更新命令（Q-20）。** 採 D-015 的六相位命令，依序：刪除章節 → 刪除題目 → 章節改名 → 修改題目 → 新增章節（含題目）→ 新增題目到既有章節，後面的相位看得到前面的結果。每個相位內先驗證該操作的輸入（第 4 點），再查找章節或題目，最後檢查重複。修改題目是整筆取代。六個相位都空時成功、沒有改變（D-038 的 `NO_CHANGES` 只適用提交草稿）。更新成功發出 `ScoreSheetDraftUpdated`。評分表名稱與 `displayOrder` 本次不納入；順序以清單順序表示。
6. **發布條件（Q-21）。** 版本內沒有任何題目時拒絕，`SCORE_SHEET_NOT_PUBLISHABLE`；有題目時容許空章節。
7. **查詢（Q-22）。** 詳情、章節、版本、列表四支查詢的讀取角色為 `SYSTEM_ADMIN`、`HOSPITAL_MANAGER`、`AUDITOR`，院區範圍依 D-042、D-047。D-010 的「完整評分內容」指提交的分數與答案，不包括評分表的題目定義，所以 `SYSTEM_ADMIN` 可以讀章節與題目。`REVIEWER`／`REREVIEWER` 不開放（審查時用案件的 snapshot）。章節查詢回傳 `{ scoreSheetId, sections }`，列表回傳 `{ items }`。
8. **綁定（Q-23）。** `BindScoreSheetToProject` 屬於 `ReviewProject`，在評分表規格升格時一起加進 `specs/review-project/`。檢查依序：角色 → 專案存在 → 院區 → 專案目前版本未發布（否則 `INVALID_STATE_TRANSITION`）→ 評分表版本存在且屬於這個專案（否則 `SCORE_SHEET_NOT_FOUND`，不透露其他專案的版本是否存在）→ 評分表版本已發布（否則 `INVALID_STATE_TRANSITION`）。成功時專案目前版本的評分表版本參照等於輸入，重新綁定會取代。

### Relationship / Evidence

- 第 1 點落實 D-041，與 D-011、`persistence-model.md` §5.5 一致。第 8 點補足 D-041 的 Pending（綁定時版本是否要存在且已發布）。
- 第 2 點取代 `api-spec.md` §8.1 的 `PROJECT_NOT_ACTIVE`：要求專案已啟用會卡死（專案發布前必須已綁定，RP-PUB-02；啟用前必須已發布，RP-ACT-03）。
- 第 3 點的 `INVALID_STATE_TRANSITION` 與 RP-UPD-01、D-049 第 1 點一致，取代 api-spec §8.2 的 `ALREADY_PUBLISHED`。
- 第 5 點以 D-015 為準，修正 api-spec §8.2 的整份取代範例。
- 現行程式與本決策的差異（沒有版本 id、欄位驗證回 500、重複章節的代碼、`AUDITOR` 被拒、綁定不檢查評分表等）列在規格草稿的「程式現況」，尚未修改。

### Mapping

`spec-draft/score-sheet/`：`SS-CRT-01`、`SS-CRT-02`、`SS-UPD-01～12`、`SS-UPD-S1`、`SS-UPD-S3`、`SS-UPD-S4`、`SS-PUB-01～03`、`SS-PUB-S2`、四支查詢的角色與輸出。第 8 點在升格時對應到 `specs/review-project/` 的綁定規則。

---

## D-051 — REVIEWER／REREVIEWER 不能讀取專案與抽選批次

### Status

`accepted`（2026-11-15，依使用者裁決 `specs/review-project/OPEN-QUESTIONS.md` Q-12，採選項 A）

### Decision

`REVIEWER`、`REREVIEWER` 不能使用專案列表、專案詳情、抽選批次列表、抽選批次詳情，一律以 `ROLE_DENIED` 拒絕。他們審查所需的資訊從被指派的案件取得：案件詳情帶專案名稱，評分依據來自案件的 snapshot（D-011）。

`api-spec.md` §7.7、§7.8、§9.5、§9.6 原本寫的「唯讀必要範圍」／「依必要範圍唯讀」改為明確不開放。

### Relationship / Evidence

- 補足 D-043 的 Pending（「唯讀必要範圍」未定，在定義前不開放）：維持不開放，並把它定為正式決定。
- 與 `permission-matrix.md` §5 一致：這兩個角色的資料範圍是被指派給自己、或自己提交過的案件。
- `permission-matrix.md` §4 的 UI-007 抽選批次列表頁原本給這兩個角色 `R`，與本決策衝突，改為 `N`。前端路由（`sampling-routing.module.ts`）與後端本來就不允許這兩個角色，所以只有文件過時。
- 理由：
  - 目前沒有任何審查醫師的畫面需要這些介面。
  - 專案詳情含品質線與權重；初審醫師若知道品質線，可能把分數打在品質線附近，影響是否進入複審（D-019）。這和 D-033 盲審要防止的問題同類。
- 其他選項：
  - 只開放自己案件所屬的專案、並限縮欄位：需要跨聚合的判斷與專用投影，目前沒有使用情境。
  - 開放同院區全部：超出「只看自己的案件」的範圍。
- 現行程式已經拒絕這兩個角色，不需要修改。
- 日後若有審查醫師專用的專案總覽畫面，需要新的裁決。

### Mapping

`specs/review-project/`：`GetReviewProjectDetail` 的讀取角色（原 `actor.open` 指向 Q-12，已移除）。

---

## D-052 — 登記備援核准金鑰的修法（PR #33）以人工審查取代簽章，破例合併

### Status

`accepted`（2026-11-15，依負責人明確指示「#33 破例合併」）

### Decision

PR #33 在 `law/allowed_signers` 為負責人 `tsengeagle` 新增第二把公鑰（resident FIDO2 金鑰，指紋 `SHA256:8hyCboa8G5+Kuzbg/2XELz5LKqawGnhaUOZULqHPpHI`）。這個 PR 不附核准簽章，`law-check` 在紅燈下合併，由負責人的人工審查取代簽章。

破例只限這一次，條件是：

1. 原本登記的金鑰沒有遺失。它是非 resident 金鑰，把手檔只在負責人暫時拿不到的舊電腦上，而且沒有任何備份可以還原。
2. 新公鑰由負責人本人在新電腦產生。指紋由負責人親自核對，並以 `ssh-keygen -K` 從實體金鑰取回、確認相同。
3. 這次修法只新增負責人自己的金鑰，不刪除、不修改任何既有的金鑰，也不改動判決程式與清冊。
4. 合併前由負責人逐行審查 PR 的差異。

之後的所有修法恢復簽章，第一筆就是 PR #28。

### Relationship / Evidence

- 這是 2026-11-14「不留繞過權限」裁決（`docs/harness/07-github-settings.md` 第一節）的例外。它也不屬於同一文件第四節的 SOP：那個 SOP 只適用於檢查本身壞掉。所以這次的依據是本裁決，不是 SOP。
- 性質和 2026-11-14 第一次登記金鑰（修法紀錄 `2026-11-14-enable-signed-approval`）相同：沒有可用的簽章，由負責人親自核對公鑰。差別是這次原本的金鑰仍然存在。
- GitHub 免費帳號的私有 repo 不會強制執行分支保護，所以紅燈下合併在技術上可行。防線是事後偵測：合併後 `main` 上的 `law-check (post-merge)` 會判定未通過，這是預期中的，記在 `07-github-settings.md` 的例外紀錄。
- 已知的風險：同一個人連續幾天拿不到舊電腦，就可能想再破例一次。為避免這種情況，條件 1 寫死為「原本的金鑰仍然存在、只是暫時拿不到、而且沒有備份」。日後若再發生，這筆裁決不能直接援用，要另外裁決。
- 備援金鑰和原本的金鑰在同一支實體金鑰上：它防的是換電腦，不防金鑰遺失。第二支實體金鑰仍然沒有登記。

### Mapping

`law/allowed_signers`、`law/amendments/2026-11-15-backup-approval-key.json`、`docs/harness/07-github-settings.md` 的例外紀錄。

---

## D-053 — 複審結案命令的 API、固定的表示方式與錯誤代碼

### Status

`accepted`（2026-11-15，依使用者裁決，第 1～8 點全部採建議）

### Decision

補足 D-032、D-034 列為 UNKNOWN 的技術契約：

1. **API**：`POST /review-cases/{caseId}/rereview/submissions/{submissionId}/close`，不需要請求內容。路徑上的 `submissionId` 是要結案的有效複審結果（D-034 第 4 點：明確辨識結案目標，不得偷偷改用新版）。
2. **回應**：`{ caseId, caseStatus: "CLOSED", submissionId }`。不回傳 `finalScore` 或任何可反推初審分數的資訊（D-033）。
3. **固定的表示方式**：案件變成 `CLOSED`，就代表複審結果已固定，不另外新增欄位。有效版本是結案當下案件的 `latestRereviewSubmissionId`；結案時間記在既有的 `closedAt`，操作者記在稽核事件。`CLOSED` 之後本來就禁止所有 revision、新提交與 reopen（D-032），固定的效果由此達成。
4. **提交後、結案前的狀態**：案件維持 `REREVIEW_IN_PROGRESS`，最新的複審提交為 `SUBMITTED`。不新增案件狀態（D-032）。`finalScore` 在提交與 revision 時依 D-012／D-020 計算並保存，只是不回傳給複審醫師。
5. **錯誤代碼**：全部沿用既有代碼，不新增。檢查順序依 D-024：角色 → 載入 → 院區 → 領域規則。

   | 情況 | 代碼 |
   |---|---|
   | 不是 `REREVIEWER` | `ROLE_DENIED` |
   | 案件或提交不存在 | 既有的資源不存在代碼 |
   | 院區不符 | `HOSPITAL_SCOPE_MISMATCH` |
   | 案件已是 `CLOSED` 或 `CANCELLED` | `CASE_TERMINAL` |
   | 案件不在 `REREVIEW_IN_PROGRESS` | `CASE_NOT_IN_REREVIEW_STAGE`（D-069 第 3 點修改，原為 `CASE_NOT_REREVIEW_IN_PROGRESS`） |
   | 結案目標不屬於本案、不是複審階段，或不是目前有效版本（已被取代、過期） | `CONFLICT` |
   | 結案目標仍是草稿 | `SUBMISSION_NOT_SUBMITTED` |
   | 操作者不是這份有效結果的提交者 | `NOT_SUBMISSION_OWNER` |

6. **重複結案**：已 `CLOSED` 的案件再次結案，回 `CASE_TERMINAL`，不視為成功。前端收到時重新整理畫面。
7. **結案與 revision**：依路徑上的 `submissionId` 檢查是否仍是目前有效版本。revision 已先完成，舊版的結案就回 `CONFLICT`；結案已先完成，revision 依既有規則以 `CASE_TERMINAL` 拒絕。兩者真正同時發生的競爭，要靠 D-045 的樂觀鎖才能完全擋住；D-045 的落地仍被擋住（正式資料庫與 migration 工具未定），這是已知的剩餘風險。
8. **前端**：複審頁在「最新的複審提交為 `SUBMITTED`，且登入者是它的提交者」時顯示「結案」按鈕；結案成功後顯示已結案，畫面不顯示 `finalScore`。

### Relationship / Evidence

- 補足 D-032（複審已提交未結案的狀態表示、獨立結案 binding、固定的持久化）與 D-034（Contract Boundary 列出的 binding、schema、錯誤代碼、重複 close 回應）的 UNKNOWN。D-032、D-034 的業務規則不變。
- 第 2 點與 D-033 一致。現行的複審提交回應會把 `finalScore` 回給複審醫師，違反 D-033；`RereviewApiTest#fullRereviewFlow` 還預期這個欄位存在。這兩處在實作時一併修正，不需要另外裁決。
- 第 3 點不新增欄位，因此不受 D-045「正式資料庫與 migration 工具未定前不得新增欄位」限制。
- 第 5 點的代碼都是現有複審提交與複審 revision 已在使用的代碼。
- 2026-11-22 依 D-069 第 3 點修改第 5 點：案件不在 `REREVIEW_IN_PROGRESS` 改回 `CASE_NOT_IN_REREVIEW_STAGE`（422），與初審的 `CASE_NOT_IN_INITIAL_REVIEW_STAGE` 對稱；`CASE_NOT_REREVIEW_IN_PROGRESS`（409）停用。其餘代碼不變。
- 不在本決策範圍：初審的「固定」（D-031、DD-03）在程式裡同樣尚未實作，另案處理。

### Mapping

`docs/03-contracts/api-spec.md` 的「D-034 複審獨立 Close Command 對齊」；`docs/02-ddd/state-machine.md` 的複審提交與結案轉移；已知失敗清單上的 `SubmitRereviewUseCaseTest#execute_submitMustNotCloseCase_D032`、`RereviewApiTest#fullRereviewFlow`。


---

## D-054 — 初審固定的 API、記錄方式與錯誤代碼

### Status

`accepted`（2026-11-16，依使用者裁決：只加欄位、不新增案件狀態；其餘採建議）

### Decision

補足 D-031、DD-03 列為 UNKNOWN 的技術契約：

1. **API**：`POST /review-cases/{caseId}/initial-review/submissions/{submissionId}/fix`，不需要請求內容。路徑上的 `submissionId` 是要固定的有效初審結果（DD-03 第 5 點：明確辨識固定目標，不得偷偷改用新版）。路徑形式與 D-053 的複審結案一致。
2. **記錄方式**：在案件上新增三個欄位：固定時間 `initialFixedAt`、固定者 `initialFixedBy`、固定的提交 `initialFixedSubmissionId`。**不新增案件狀態**。「已固定」的判斷是 `initialFixedAt` 有值。欄位依 D-045 第 6 點的順序，在導入 Flyway 的三步完成之後才新增。
3. **流向的判斷時點**：提交初審時不再判斷品質線，案件一律停在 `INITIAL_REVIEW_COMPLETED`。固定成功時才依 D-031 判斷：分數 > 品質線就進 `PENDING_REREVIEW`；≤ 品質線或品質線為 null，留在 `INITIAL_REVIEW_COMPLETED`，等管理者手工派複審或結案。用來判斷的分數是被固定那份提交的分數。
4. **回應**：`{ caseId, caseStatus, submissionId, fixedAt }`。不回傳品質線。
5. **固定之後**：初審 revision 拒絕；管理者手工派複審與不經複審結案，都要求初審已固定。
6. **錯誤代碼**：全部沿用既有代碼，不新增。檢查順序依 D-024：角色 → 載入 → 院區 → 領域規則。

   | 情況 | 代碼 |
   |---|---|
   | 不是 `REVIEWER` | `ROLE_DENIED` |
   | 案件或提交不存在 | `CASE_NOT_FOUND`／`SUBMISSION_NOT_FOUND` |
   | 院區不符 | `HOSPITAL_SCOPE_MISMATCH` |
   | 案件已是 `CLOSED` 或 `CANCELLED` | `CASE_TERMINAL` |
   | 初審已固定（重複固定） | `INVALID_STATE_TRANSITION` |
   | 案件不在 `INITIAL_REVIEW_COMPLETED` | `CASE_NOT_INITIAL_REVIEW_COMPLETED` |
   | 固定目標不屬於本案、不是初審階段，或不是目前有效版本（已被取代） | `CONFLICT` |
   | 固定目標仍是草稿 | `SUBMISSION_NOT_SUBMITTED` |
   | 操作者不是這份有效結果的提交者 | `NOT_SUBMISSION_OWNER` |
   | 已固定後再 revision 初審；未固定就派複審或不經複審結案 | `INVALID_STATE_TRANSITION` |
   | 與 revision 同時寫入，樂觀鎖失敗 | `CONFLICT`（D-045 第 3 點） |

7. **重複固定**：回 `INVALID_STATE_TRANSITION`，不視為成功，不改變已固定的內容，也不再次推進流向。前端收到時重新整理畫面。
8. **事件與稽核**：固定成功發布初審固定事件，稽核紀錄記下操作者、時間與 `submissionId`，不記分數。分數 > 品質線時另外發布既有的進複審事件。
9. **前端**：案件詳情的 `allowedActions` 在「案件為 `INITIAL_REVIEW_COMPLETED`、尚未固定、登入者是目前有效初審結果的提交者」時加入 `FIX_INITIAL_REVIEW`；初審頁依此顯示「固定」按鈕。

### Relationship / Evidence

- 補足 D-031（method、API、狀態／儲存表示）與 DD-03 Contract Boundary 列出的 UNKNOWN（binding、request／response schema、錯誤細碼、重複固定、狀態／儲存表示、鎖定、既有資料遷移）。D-031、DD-03 的業務規則不變。
- DD-03 Contract Boundary 寫的「不新增 enum、aggregate、endpoint 或 DB schema」，原意是該輪只定業務規則、不決定技術契約（同段把狀態／儲存表示列為後續定案的 UNKNOWN）。本決策新增一個 endpoint 與三個案件欄位，不新增 enum 與 aggregate，部分取代該句。
- 第 3 點改變現行程式：`SubmitInitialReviewUseCase` 目前在提交時就依品質線進複審（D-019 的舊行為），與 D-031 不符，實作時一併修正。
- 第 6 點的代碼都已在現有初審、複審、結案的程式中使用。目標不是目前有效版本時回 `CONFLICT`，與 D-053 第 5 點相同。
- 現行只有記憶體資料庫，沒有既有資料需要轉換。
- 固定與 revision 真正同時發生的競爭，要等 D-045 的版本欄位落地才能完全擋住；在那之前依 `submissionId` 檢查是否仍是目前有效版本。

### Mapping

`docs/03-contracts/api-spec.md` 的「DD-03 初審固定的語意契約」；`docs/02-ddd/state-machine.md` 的初審提交與固定轉移；`docs/03-contracts/persistence-model.md` 的「DD-03 固定持久化與併發保證」。


---

## D-055 — 以複審指派歷史證明「不是歷史複審醫師」（補足 D-035）

### Status

`accepted`（2026-11-16，依使用者裁決：方案 A，專用的複審指派歷史）

### Decision

補足 D-035 第 2 點「現有來源尚不能產生可信的 Proven non-historical」：

1. **複審指派歷史**：新增只能新增、不能修改或刪除的紀錄，每次指派或改派複審醫師各一筆，內容為案件、複審醫師、指派時間、操作者、類別（指派／改派）。與案件的指派變更在同一個交易寫入；任何一方失敗，整筆回滾。
2. **完整性**：案件上記一個「複審指派歷史完整」旗標。導入這份歷史之後建立的案件為完整；導入之前已存在的案件為不完整。正式環境在導入前沒有任何資料（D-045：正式資料庫自 Flyway V1 起，尚未上線），所以正式資料全部是完整的。不得事後把不完整的案件改為完整，也不得補造歷史紀錄。
3. **判斷規則**（`ReviewReadAccessPolicy`）：
   - 登入者是目前的複審醫師，或在歷史中出現過 → Proven historical（與現行相同，拒絕完整初審讀取）。
   - 案件歷史完整，且登入者不在歷史中 → Proven non-historical，可在既有 role／scope／ownership 範圍內完整讀取。
   - 案件歷史不完整 → UNKNOWN，拒絕（與現行相同）。
   - 不再以稽核紀錄判斷身份；稽核紀錄維持原用途。
4. **寫入者**：目前只有指派複審醫師、改派複審醫師兩個 use case 會變更複審醫師，兩者都必須寫入歷史。之後新增任何會變更複審醫師的入口，也必須寫入；以測試確保每一個寫入點都有對應的歷史紀錄。
5. **初審讀取者紀錄**（2026-11-16 依使用者裁決補上，回應 PR #54 審查）：D-035 原本全面拒絕，等於附帶保證「複審醫師不可能事先讀過初審」。開放讀取後，必須另外擋住「先讀過完整初審、之後才被指派或改派為同案複審醫師」的情況，否則違反 D-033，而且事後無法補救。
   - 每次准許某人讀取某案的完整初審內容（案件詳情、初審提交明細、revision 歷程中未遮罩的初審內容），就新增一筆只增不改的「初審讀取者」紀錄（案件、讀取者、時間），必須在回應送出前 commit；寫入失敗就拒絕這次讀取（fail-closed）。同一人同一案只需一筆。
   - 指派或改派複審醫師時，若對象在該案的初審讀取者紀錄中，回 `422 REREVIEWER_HAS_READ_INITIAL`（新增的錯誤代碼），與既有的 `REREVIEWER_SAME_AS_REVIEWER` 並列。
   - 讀取與指派要互斥：讀取寫入紀錄時一併以 D-045 的案件版本檢查（強制遞增版本，不推進 updatedAt，因為讀取不是業務更新），與同時進行的指派或改派只能有一方成功。
6. **匯出的逐案分數**（2026-11-16 依使用者裁決補上，回應 PR #54 第二次審查）：`POST /reports/export` 逐案輸出初審分數與 finalScore，卻不經過第 5 點的讀取者紀錄，可以用來繞過指派限制。處理方式是遮罩，不記錄讀取者：
   - 複審指派與改派只能在 `PENDING_REREVIEW` 進行；案件進入 `REREVIEW_IN_PROGRESS`、`CLOSED` 或 `CANCELLED` 之後，就不可能再有新的複審醫師。
   - 下列任一情況，匯出的逐案 `initialScore`、`finalScore`（以及之後新增的任何可反推初審分數的逐案值）一律輸出 `null`，並以 maskedFields 標示：
     - 案件狀態還不是這三個之一；
     - 匯出者是該案目前的複審醫師，或出現在該案的複審指派歷史中（D-033 結案後也不解除）；
     - 該案的複審指派歷史不完整（無法證明匯出者不是歷史複審醫師，依 D-035 fail-closed）。
   - 以上都不成立時照常輸出。
   - 匯出不寫入讀取者紀錄，也不遞增案件版本。要看尚未進入複審的案件分數，請從案件詳情讀取（會留讀取者紀錄）。
   - SYSTEM_ADMIN 依既有的 metadata／aggregated-only 政策（D-033、api-spec 15.2），任何狀態都不取得逐案分數；目前程式會輸出，由建構 PR 一併修正。
   - 之後新增任何會輸出逐案初審分數或可反推值的出口，必須擇一套用第 5 點（記錄讀取者）或本點（遮罩）。
7. **不變的部分**：D-033 永久盲審；REREVIEWER 只讀本人複審內容、初審永遠遮罩；SYSTEM_ADMIN 只看 metadata；D-024 院區範圍；多角色同時持有時仍拒絕（未裁決，維持 D-035 第 5 點）；錯誤回應仍為 403 `ACCESS_DENIED`。

### Relationship / Evidence

- 部分取代 D-035 第 2 點的「現有來源尚不能產生可信的 Proven non-historical」與「Consequences」中「受保護的完整讀取可能全面遭拒」：歷史完整的案件可以證明負面身份。D-035 的 fail-closed 原則（UNKNOWN 一律拒絕、不得默默降級、不得補造完整性）不變。
- 影響：HOSPITAL_MANAGER、AUDITOR、REVIEWER（本案指派或提交的初審醫師）在案件歷史完整時恢復完整讀取，因此初審頁（含 D-054 的 FIX_INITIAL_REVIEW）與管理者明細可以使用。
- 第 2 點的「不得補造」依據 D-035 第 2 點；完整性來自「從案件建立起每一次指派都被記錄」，不是事後宣告。
- 第 6 點只改匯出的輸出內容，不改匯出的權限、院區範圍與統計欄位；統計摘要（`DashboardSummary`）只有件數與比率，不含分數，不受影響。
- 第 5 點新增錯誤代碼 `REREVIEWER_HAS_READ_INITIAL`（422），其餘錯誤代碼沿用。讀取會產生寫入（讀取者紀錄），屬於醫療資訊系統常見的存取紀錄；紀錄只用於指派限制，不輸出給一般 API。
- 這份歷史之後也可以用於生命週期查詢的讀取範圍（2026-11-16 決定暫緩，待需要時裁決），本決策不包含該項。

### Mapping

`docs/02-ddd/permission-matrix.md` 與 `docs/03-contracts/api-spec.md` 的「D-035 歷史身份 Fail-closed 讀取契約」、api-spec 的指派／改派複審醫師與錯誤代碼表；`docs/03-contracts/persistence-model.md`；實作以建構 PR 落地（Flyway migration、指派兩個 use case、`ReviewReadAccessPolicy`、三個完整讀取入口的讀取者紀錄、匯出逐案分數遮罩）。

---

## D-056 — 匯出請求的格式以程式為準

### Status

`accepted`（2026-11-17，依負責人裁決）

### Decision

1. `POST /reports/export` 的請求條件直接放在最外層：`reportType`（必填）、`hospitalId`、`from`、`to`，不包在 `filters` 物件中。api-spec 15.2 依此修正，與程式的 `ExportRequest` 一致。
2. 院區範圍不變，依 D-042、D-047。
3. `from`、`to` 的現況如實記載：程式會接收，但逐案資料列與統計摘要都沒有依時間過濾。要依哪個時間欄位過濾（例如抽選時間、指派時間或結案時間）尚未裁決，本決策不包含。（已由 D-057 取代：以案件建立時間過濾、必填、分頁。）

### Relationship / Evidence

- 落差在 PR #57 審閱時發現：api-spec 15.2 的請求範例使用 `filters` 物件，程式則是最外層欄位（`ExportRequest`）；`ExportQueryService.queryRows` 與 `DashboardQueryService` 都只使用院區與專案條件。
- 只修正文件，不改程式行為。

### Mapping

`docs/03-contracts/api-spec.md` 15.2「匯出統計報表」的 Request。

---

## D-057 — 匯出依案件建立時間過濾、時間區間必填、逐案資料列分頁

### Status

`accepted`（2026-11-17，依負責人裁決：(1) 以案件建立時間過濾；(2) `from`、`to` 改為必填；(3) 改用分頁。細節採建議）

### Decision

1. **時間欄位**：以案件建立時間 `review_case.created_at` 過濾。案件建立（抽選產生案件）時寫入，UTC 時間點，之後不得修改。此欄位以 Flyway 新增（D-045 第 6 點），可為 NULL；導入前已存在的案件為 NULL，不回填，也不會落在任何時間區間內（正式環境導入前沒有資料，D-045）。
2. **區間必填**：`POST /reports/export` 的 `from`、`to` 改為必填，格式為 ISO-8601 時間點。區間為含起不含迄（`from` ≤ `created_at` < `to`），相鄰期間不會重複計算。缺少任一個，或 `from` 不早於 `to`，回 `400 BAD_REQUEST`。
3. **分頁**：逐案資料列改為分頁，取代原本最多 10,000 筆的隱性截斷。
   - 請求加 `page`（0 起算，預設 0）與 `size`（預設 100，上限 1,000；超過以 1,000 計）；回應加 `page`、`size`（實際使用的值）、`totalElements`、`totalPages`。
   - 非正值比照現有列表 API 的處理方式正規化，不回錯誤：`page` 小於 0 以 0 計；`size` 小於或等於 0 以預設值 100 計。
   - 排序固定為 `caseId` 遞增，分頁結果穩定。
   - 統計摘要 `summary` 以整個過濾範圍計算，不受分頁影響，與 `totalElements` 對應同一個母體。
4. **統計摘要與儀表板**：匯出的 `summary` 套用同一個時間區間。`GET /reports/dashboard-summary` 的 `from`、`to` 維持選填；兩個都給時套用同一個規則（含起不含迄，`from` 不早於 `to` 回 `400 BAD_REQUEST`），只給其中一個回 `400 BAD_REQUEST`，都不給時不依時間過濾（與現行相同）。
5. **逐案資料列**的 `createdAt` 改為案件建立時間（原本一律為 `null`）。
6. **不變**：院區範圍（D-042、D-047）、逐案分數遮罩（D-055 第 6 點，以每一列判斷）、`reportType` 只支援 `REVIEW_COMPLETION`。

### Relationship / Evidence

- 取代 D-056 第 3 點（「`from`、`to` 會接收但沒有作用、依哪個時間欄位過濾尚未裁決」）；D-056 第 1、2 點不變。
- 原因（PR #61 之後的分析）：不依時間過濾時，報表的完成率、逾期率會變成歷年累計而使用者無從察覺；資料超過 10,000 筆後逐案資料列被靜默截斷、與統計摘要不一致；每次匯出都帶出全院歷年的每案醫師代號與分數，不符合資料最小化。
- UI-017 報表匯出頁的主要內容已列「日期區間」；`persistence-model.md` 的 `review_case` 已列 `created_at`，本決策將其落地。
- 第 3、4 點的預設值（`size` 預設 100、上限 1,000；儀表板只給一端回 400）是建議值，與現有列表 API 的分頁形狀（`page`、`size`、`totalElements`、`totalPages`）一致，上限放寬是因為匯出的用途是批次取資料。

### Mapping

`docs/03-contracts/api-spec.md` 15.1、15.2；`docs/03-contracts/persistence-model.md` 5.12；實作以建構 PR 落地（V6 migration、案件建立時寫入時間、匯出與儀表板的過濾與驗證、分頁）。

---

## D-058 — API 路徑以程式為準：修正 D-022 的路徑樣式

### Status

`accepted`（2026-11-18，依負責人裁決：採 `docs/review/api-spec-path-reconciliation-2026-11-18.md` 第五節的選項 A）

### Decision

1. **路徑樣式。** Review workflow 的命令與查詢以案件為根、stage 在前：
   - 對案件「目前」的提交或 submission 下命令：`/review-cases/{caseId}/{stage}/{action}`，例如 `POST /review-cases/{caseId}/initial-review/submit`。
   - 對特定 submission 下命令：`/review-cases/{caseId}/{stage}/submissions/{submissionId}/{action}`，例如 `.../initial-review/submissions/{submissionId}/revise`、`.../rereview/submissions/{submissionId}/close`（D-053）、`.../initial-review/submissions/{submissionId}/fix`（D-054）。
   - command 一律使用 `POST`（沿用 D-022）。
2. **提交命令的 `submissionId`。**
   - 初審提交 `POST /review-cases/{caseId}/initial-review/submit`：路徑與 body 都不帶 `submissionId`，由案件取得目前的 submission。
   - 複審提交 `POST /review-cases/{caseId}/rereview/submit`：路徑不帶，request body 的 `submissionId` 為必填（`SubmitRereviewRequest`，`@NotBlank`），用來確認提交的是目前版本。
3. **submission 詳情。** 保留 `GET /review-submissions/{submissionId}`，撤銷 D-022 對它的廢除。院區與角色檢查經由 submission 所屬的案件進行（`GetSubmissionDetailUseCase` 以所屬案件呼叫 `ReviewReadAccessPolicy.requireAccess`），D-022「以 caseId 強化院區驗證」的目的由此滿足。
4. **api-spec 依程式改寫的 9 支。** 8.3 `POST /score-sheets/{scoreSheetId}/publish`、10.8 `POST /review-cases/{caseId}/initial-review/return`、11.3、11.4、12.1 `POST /review-cases/{caseId}/start-rereview`、12.3、12.4、13.1、13.2 `GET /review-cases/{caseId}/revision-history`。只改路徑，以及第 2 點的 `submissionId` 位置與複審提交的 request body；各節的其他內容（權限、限制、其他欄位）維持原文，本決策沒有重新核對。
5. **api-spec 補上 5 支只存在程式的端點，以程式為準。**（連同第 6 點的 2 支，共補上 7 支。）
   - `POST /review-cases/{caseId}/close-without-rereview`、`POST /review-cases/{caseId}/send-to-rereview`：限 `HOSPITAL_MANAGER`，本院；案件須為 `INITIAL_REVIEW_COMPLETED` 且初審已固定（D-031）。
   - `POST /review-cases/{caseId}/reopen`：限 `HOSPITAL_MANAGER`，本院；`RETURNED` → `PENDING_INITIAL_REVIEW`。只用於退回初審之後，不是重開 `CLOSED` 案件（D-005、D-032 不受影響）。
   - `GET /sampling-batches/{batchId}/export`：限 `HOSPITAL_MANAGER`，本院（依所屬專案的院區）。
   - `GET /score-sheets/{scoreSheetId}/version`：角色與院區依 D-050 第 7 點。
6. **評分表列表與章節查詢，依 D-050 第 7 點，不以程式為準。** `GET /score-sheets`、`GET /score-sheets/{scoreSheetId}/sections` 的路徑以程式為準，但回應依 D-050 第 7 點：列表回傳 `{ items }`、章節回傳 `{ scoreSheetId, sections }`。現行程式直接回傳陣列，與 D-050 不一致，列為待修的程式缺口，由後續的建構 PR 處理，本決策不改程式。（已由 #85 修正：列表回傳 `{ items }`、章節回傳 `{ scoreSheetId, sections }`，見 `ScoreSheetController`；2026-11-19 更正本點的現況描述，裁決內容不變。）
7. **不納入本決策：`GET /review-cases/{caseId}/rereview-revisions`。** `GetRereviewRevisionHistoryUseCase` 沒有角色檢查（程式註解寫「Any authenticated role can query — visibility enforced at API/UI layer」，但 API 層沒有檢查），院區範圍內的任何角色都能讀到複審的 `totalScore` 與 `comment`，包括只應取得 metadata 的 `SYSTEM_ADMIN`。這是權限缺口，不能以程式為準寫進 api-spec；是否保留這支端點、該開放哪些角色，需另行裁決。目前沒有前端使用。（已由 D-059 裁決：移除。）

### Relationship / Evidence

- 差異的來源與比對方法見 `docs/review/api-spec-path-reconciliation-2026-11-18.md`（PR #76）：以腳本比對 api-spec、後端 controller、前端 service，前端呼叫的 27 個端點後端都有。
- D-022 的理由「實作已以 case-rooted paths 通過測試」與現在的實作不符；之後的 D-053、D-054 已採用 stage 在前的樣式。本決策讓裁決、api-spec 與程式一致，做法與 D-056「匯出請求格式以程式為準」相同。
- 第 6 點：D-050 的位階高於程式現況，所以 api-spec 依 D-050；D-050 的 Relationship 本來就記載「現行程式與本決策的差異……尚未修改」。
- 第 7 點：2026-11-12 的現況快照已列出「`GetRereviewRevisionHistoryUseCase` 沒有角色檢查」，本次確認仍成立。

### Mapping

- `docs/03-contracts/api-spec.md`：8.3、10.8、11.3、11.4、12.1、12.3、12.4、13.1、13.2，以及新增的 8.5～8.7、9.7、10.9～10.11。
- 同步路徑字串（只改路徑與參數欄）：
  - `docs/04-testing/test-scenarios.md`、`docs/04-testing/specification-by-example.md`
  - `docs/05-ui/ui-page-inventory.md`、UI-010、UI-012、UI-013、UI-014 頁面規格
  - `docs/06-frontend/ui-api-binding-matrix.md`、`frontend-design-roadmap.md`、`ui-view-model-spec.md`
- 更新路徑樣式的規則：`docs/06-frontend/frontend-test-scenarios.md` 的 G-01／G-02、`docs/07-design/ui-design-decisions.md` 的 O2-A；`docs/06-frontend/frontend-review-gate-pending-items.md` 的 O2 分析加註以 D-058 為準。
- 不改：`docs/superpowers/`、`docs/review/` 的舊計畫與報告（歷史紀錄）；`docs/06-frontend/` 的 `ready-pages-*`、`wave-backend-dependency-inventory.md`、`sampling-route-module-map-addendum.md` 等規劃與交接文件，其中多數路徑是當時提議、程式從未實作的端點，不屬於本次的路徑差異；UI-014 §11.3「可後補」的 compare API。
- 程式不變；第 6 點的回應格式與第 7 點的權限缺口由後續 PR 處理。（第 6 點已由 #85 處理，第 7 點已由 D-059 處理。）

---

## D-059 — 移除 `GET /review-cases/{caseId}/rereview-revisions`

### Status

`accepted`（2026-11-18，依負責人裁決：移除。處理 D-058 第 7 點）

### Decision

1. **移除端點。** 刪除 `GET /review-cases/{caseId}/rereview-revisions` 與其 use case（`GetRereviewRevisionHistoryUseCase`、`GetRereviewRevisionHistoryQuery`）。不提供轉址或別名；移除後呼叫該路徑視為不存在的資源。
2. **複審歷程一律經 `revision-history`。** `GET /review-cases/{caseId}/revision-history`（api-spec 13.2）已回傳初審與複審兩個階段的歷程，並經 `ReviewReadAccessPolicy` 檢查：角色、院區、指派範圍、多重角色拒絕、歷史複審醫師排除與讀取紀錄（D-055 第 5 點）、內容遮罩（`SYSTEM_ADMIN` 只取得 metadata；REREVIEWER 只看得到自己的複審內容）。
3. **以測試鎖定 `revision-history` 對複審資料的保護。** 建構 PR 須包含下列測試，且移除前先確認它們成立：
   - `SYSTEM_ADMIN` 讀到的複審 `totalScore`、`comment` 為 `null`（D-010）。
   - 同院、未被指派到本案的 REVIEWER 被拒絕。
   - 同院、不是本案複審醫師的 REREVIEWER 被拒絕。
   - 多重角色帳號被拒絕。
4. **不在本決策範圍。** `revision-history` 的 `hasExceptionEntry` 仍依 D-021「CLOSED 後原複審醫師可 revision」的例外計算，該例外已被 D-032 撤銷；如何處理此旗標另行決定。

### Relationship / Evidence

- **缺口**：`GetRereviewRevisionHistoryUseCase` 只檢查院區（`requireReadScope`），程式註解寫「Any authenticated role can query — visibility enforced at API/UI layer」，但 API 層沒有檢查；前端也沒有使用這支端點。
- **證據（2026-11-18，本機以 JDK 17 執行，測試未提交）**：以第 3 點的四個情境為預期，
  - 對 `rereview-revisions`：4 個全部失敗。`SYSTEM_ADMIN` 取得複審分數 3（預期 `null`）；未指派的 REVIEWER、其他 REREVIEWER、多重角色帳號都沒有被拒絕。
  - 對 `revision-history`：4 個全部通過。
- **來源**：B4 設計（`docs/superpowers/specs/2026-04-10-b4-rereview-operations-design.md` §6.9）要求「Apply visibility rules per permission matrix」，實作沒有做。B3c 設計的 `GetRevisionHistoryUseCase` 從第一版起就讀出案件所有階段的 submission，複審歷程一直是它的子集。2026-11-09（D-035、D-036）與 2026-11-16（D-055）的權限加固只套用在 `revision-history`；2026-11-12（D-042、D-047）只為 `rereview-revisions` 補了院區檢查。
- **權限矩陣**只有 `viewRevisionHistory (UI-014)` 一列，沒有複審歷程的獨立權限，這支端點的存取規則沒有出處。
- 另立一支複審專用端點的原因，設計文件沒有記載；若是為了 D-021 的 CLOSED 複審 revision 例外，該例外已被 D-032 撤銷。

### Mapping

- `docs/03-contracts/api-spec.md` 13.2：說明改為「已依 D-059 移除」。
- `docs/harness/05-current-state.md` 第五節第 4a 項、第七節第 1 項。
- 程式由後續建構 PR 落地：先寫「該路徑已不存在」與第 3 點的測試，再刪除 controller 方法、use case、query 與其測試，並更新 `RereviewApiTest`、`ResourceNotFoundErrorCodeApiTest` 中對這支端點的呼叫。

---

## D-060 — 未立法的問題側先停下來：問題側涵蓋清單

### Status

`accepted`（2026-11-18，依負責人裁決：採「擋新增」；問題側包含前端規格，但先完成後端 harness，前端之後再納入）

### Decision

1. **問題側涵蓋清單。** 新增 `law/coverage.txt`（屬於 `law/`，類別是 gate）。清單把問題側的程式路徑對應到兩種狀態：
   - `legislated`（已立法）：指向 `specs/` 底下的規格目錄，規格目錄必須存在。
   - `grandfathered`（未立法但暫准）：本裁決生效時已存在、但沒有可執行律法的範圍。
2. **問題側的邊界。** 目前只含後端：`domain`、`application`、`interfaces`（HTTP 契約）、`reporting`。`infrastructure` 與建置設定不算。前端頁面行為與前端規格也屬於問題側，但依負責人裁決，待後端 harness 完成後另行納入，納入時另立裁決或修訂本裁決。
3. **判決（擋新增）。** `law-check` 對每個 PR 判斷問題側裡新增或修改的檔案：
   - 符合 `legislated` 的範圍：照常判決。
   - 符合 `grandfathered` 的範圍：通過，但報告列為「未立法範圍的修改」。在 GitHub 上另外顯示為警告。
   - 不符合任何一行：**未通過**。這是未立法的新範圍，要先立法，或以修法把它列進清單（需要簽章）。
   - 刪除程式不擋。清單一律讀合併目標分支（base）上的版本，PR 不能在同一個 PR 裡替自己的新範圍開門。
4. **給 AI 的指示。** 動到 `grandfathered` 或清單以外的問題側之前，AI 先停下來，向負責人說明「這裡沒有可執行的律法」，並請負責人決定：先立法、以修法列為暫准，或在暫准範圍內照現有權威文件實作。寫在 `AGENTS.md` 與 `CLAUDE.md`。
5. **暫准範圍只減不增。** 每立法一個 aggregate，就把它從 `grandfathered` 改為 `legislated`。把新範圍加為 `grandfathered` 需要修法紀錄與簽章，並在紀錄的 `reason` 說明為什麼不先立法。

### Relationship / Evidence

- **起因**：2026-11-18 發現的 3 個漏網缺陷（`docs/harness/12-escaped-defects.md` E-01～E-03）都落在可執行律法照不到的地方。原本計畫先拿少量 aggregate 驗證 harness，之後的實作逐漸延伸到未立法的範圍，但沒有任何機制讓這件事被注意到。
- **為什麼不直接擋所有未立法範圍**：生效時問題側共 256 個檔案，已立法只有 50 個（review-project、score-sheet），全擋會讓所有工作停擺。做法與 ArchUnit 的凍結基線相同：既有的列為暫准，只擋新增。
- **擋不到的**：
  - 已立法 aggregate 的介面層缺口：範例只執行到 use case 層（E-03）。為了讓提醒照得到，這些 aggregate 的 controller 與 dto 列為暫准。
  - 修改裁決後，暫准範圍內的程式漂移（E-02）。這要靠擴大立法範圍。
  - 暫准範圍內的新增檔案只提醒、不擋。
- **實作**：判決程式 `harness-core/law_check.py` 0.4.0，以清冊的 `@coverage` 指示啟用；測試在 `harness-core/tests/test_law_check.py` 的 `CoverageTest`（13 個）。

### Mapping

- `law/coverage.txt`、`law/manifest.txt`（`@coverage`）、`law/README.md`
- `harness-core/law_check.py`、`harness-core/tests/test_law_check.py`、`harness-core/README.md`、`harness-core/VERSION`
- `AGENTS.md`、`CLAUDE.md`
- `docs/harness/03-harness-plan.md` 第六節、`docs/harness/12-escaped-defects.md`、`docs/harness/05-current-state.md` 第七節

---

## D-061 — HTTP 契約升格為律法：觀察式比對與閘門

### Status

`accepted`（2026-11-18，依負責人裁決：HTTP 契約採選項 B「另立機器可讀的契約」、比對採 B-1「觀察」、比對器放在 `acceptance/`；草案的 Q-1～Q-6 全部採建議選項。草案與裁決紀錄見 `docs/harness/14-d061-draft.md`）

### Decision

1. **契約的位置。** 共用層（回應外殼、錯誤分類對應的狀態碼、不屬於任何 use case 的錯誤代碼）放在 `specs/http-common.yaml`，跨 aggregate 只寫一次。aggregate 層（端點與回應的 data 形狀）放在 `specs/<aggregate>/http.yaml`。端點屬於它呼叫的 use case 所在的規格目錄，不看 URL 前綴。
2. **格式。** 規格格式 v1 第三節規則 6（不出現實作詞彙）只適用於 `model.yaml`、`usecases.yaml`、`examples.yaml`。`http.yaml` 與 `http-common.yaml` 用來寫 HTTP 契約，可以出現路徑與狀態碼。格式寫在 `specs/README.md` 第七節，由 `acceptance/http/` 的 `HttpContractFilesTest` 檢查，不重複寫進 `spec_lint`。
3. **比對方式（B-1 觀察）。** 測試期間經過 MockMvc 的每一個回應，都用契約比對：外殼、成功狀態碼、data 的形狀（物件是封閉的）、錯誤代碼的分類對應的狀態碼；本文必須是單一 JSON 文件。涵蓋的要求：
   - 每個端點至少觀察到一次成功回應。
   - 每個陣列至少觀察到一次非空。
   - data 形狀裡可為 null 的欄位，null 與非 null 都要觀察到（W-7）。共用層的外殼沒有可為 null 的欄位：錯誤回應的 `message` 一律要有值（api-spec §3.5）。
4. **閘門。** `check` 的 test 閘門在下列任一情況未通過：
   - `specs/` 的契約有任何問題：載入問題、回應不符，以及完整執行時的涵蓋不足。有篩選條件的執行只判每一筆回應，涵蓋不判。
   - 完整執行時，沒有本次執行產生的報告。報告第一行是 Gradle 這次給的執行識別碼，所以觀察器被關掉、或只留下舊報告，都算未通過。
   - `spec-draft/` 的契約只列出、不擋。`build.gradle` 把 `specs/` 與 `spec-draft/` 都宣告為 test 的輸入。
   - 本裁決生效時立刻擋（Q-6）：生效時現行程式的報告問題為 0，沒有要凍結的已知失敗。
5. **涵蓋清單。** 下列範圍由暫准改為已立法：
   - `dto/ApiResponse.java`、`GlobalExceptionHandler.java`，指向 `specs/http-common.yaml`。
   - score-sheet 的 5 個回應 dto，指向 `specs/score-sheet/`。

   修訂 D-060 第 1 點：`legislated` 可以指向規格目錄，也可以指向規格檔案（`law_check.py` 0.5.0）。
6. **不在本裁決範圍內的。**
   - **請求端**（Q-3）：`ScoreSheetController` 與請求 dto 仍列為暫准。請求端之後與律法擁有的 HTTP 請求（W-10）一起設計。
   - **操作者的傳遞**：`ActorContextArgumentResolver`、`CurrentActor` 不在契約內，仍列為暫准。
   - **其他 aggregate**（Q-1）：本裁決只做 score-sheet。review-project 另以修法補上 `http.yaml`，不必另立裁決。
7. **401。** 未認證一律回 401 與 `UNAUTHORIZED`（D-023、api-spec §4.1），缺少與無效的差別只寫在 `message`（Q-5，#96 已修正程式）。
8. **暫准只減不增**（D-060 第 5 點）。之後每立法一個 aggregate，就同時寫它的 `http.yaml`，並把它的回應 dto 改為已立法。

### Relationship / Evidence

- **起因**：E-03（`docs/harness/12-escaped-defects.md`）。score-sheet 已立法，範例全過，回應形狀卻不符 D-050 第 7 點達 7 個月。D-060 只能提醒，擋不到。
- **試做**：#93、#95（`docs/harness/13-http-contract-options.md` 第九節）：
  - 把 #85 之前的寫法放回去，列出 6 個問題。
  - 不打 HTTP 時，列出 7 個端點都沒有成功觀察。
  - 現行程式的報告問題為 0。
- **生效前的準備**：
  - #96：401 改回 `UNAUTHORIZED`。試做的報告在修正前就列出 `MISSING_API_KEY`、`INVALID_TOKEN` 沒有定義。
  - #97：補上建構者測試，讓 `scoreSheetVersionId`、`conditionExpression` 兩種值都被觀察到。
- **擋不到的**：
  - 不經過 MockMvc 的呼叫：會判為沒有觀察。
  - 值的正確性：由 use case 範例負責。
  - 請求端（W-9）、律法擁有的 HTTP 請求（W-10）。

### Mapping

- `specs/http-common.yaml`、`specs/score-sheet/http.yaml`、`specs/README.md`、`spec-draft/README.md`
- `services/quality-inspection-service/src/test/java/com/tzuchi/his/quality/inspection/acceptance/http/`、`services/quality-inspection-service/build.gradle`
- `law/coverage.txt`、`harness-core/law_check.py`、`harness-core/tests/test_law_check.py`、`harness-core/README.md`、`harness-core/VERSION`
- `docs/harness/13-http-contract-options.md`、`docs/harness/14-d061-draft.md`、`docs/harness/12-escaped-defects.md`

---

## D-062 — 專案列表與版本查詢：回應形狀與讀取角色

### Status

`accepted`（2026-11-19，依負責人裁決：列表改成 `{ items }`；查詢參數只寫 `hospitalId`；版本查詢加開 `AUDITOR`）

### Decision

1. **列表回傳 `{ items }`。** `GET /review-projects` 的 `data` 是 `{ items }`，每一項的欄位與專案詳情相同。與評分表列表（D-050 第 7 點）一致。
2. **列表的查詢參數只有 `hospitalId`。** 只有 `SYSTEM_ADMIN` 可用來縮小範圍；其他角色只列出自己院區的專案，輸入的 `hospitalId` 不採用（D-042、D-047）。api-spec §7.7 的 `status`、`keyword`、`page`、`size` 尚未實作，不寫進規格與契約，另立題目。
3. **版本查詢的讀取角色。** `GET /review-projects/{projectId}/version` 的讀取角色為 `SYSTEM_ADMIN`、`HOSPITAL_MANAGER`、`AUDITOR`，院區範圍依 D-042、D-047；`REVIEWER`／`REREVIEWER` 不開放（D-051）。與專案詳情（D-043）、評分表的版本查詢（D-050 第 7 點）一致。現行程式拒絕 `AUDITOR`，是程式缺口。
4. **版本查詢的輸出。** 規格的輸出依 `model.yaml` 的 `ProjectVersion`：`versionNo`、`published`。HTTP 回應的欄位名稱在補上 `http.yaml` 時決定。（負責人 2026-11-19 決定：HTTP 欄位維持程式現況 `versionNumber`、`published`，前端目前沒有使用，改名沒有效益。）
5. **順序。** 先以本修法寫入規格與範例（一開始紅的範例凍結進已知失敗清單），再以建構 PR 修改程式，最後以修法補上 `specs/review-project/http.yaml` 的兩個端點。列表的契約若在程式修改前寫入，D-061 的閘門會立刻擋下。

### Relationship / Evidence

- 起因：D-061 第 6 點補上 review-project 的 `http.yaml` 時，這兩支端點的 use case 不在 `usecases.yaml`，負責人 2026-11-19 決定另立題目（#100）。
- 現行程式：`ReviewProjectController` 的列表直接回傳陣列；`GetReviewProjectVersionUseCase` 只允許 `SYSTEM_ADMIN`、`HOSPITAL_MANAGER`，回傳的 `ProjectVersion` 屬性名稱是 `versionNumber`。
- 前端目前沒有呼叫這兩支端點（只有 sampling 使用 `/review-projects` 底下的路徑），改形狀不影響前端。

### Mapping

- `specs/review-project/usecases.yaml`：`ListReviewProjects`、`GetReviewProjectVersion`
- `specs/review-project/examples.yaml`、`services/quality-inspection-service/known-test-failures.txt`
- `docs/03-contracts/api-spec.md` §7.7、§7.9
- 後續：建構 PR 修改程式；修法補上 `specs/review-project/http.yaml` 與 `law/coverage.txt`

## D-063 — 規格格式 v1.1：封閉結構、分辨不了情境的範例、引用完整性

### Status

`accepted`（2026-11-20，依負責人對 Q-1、Q-2 的裁決：照現狀補完整的欄位表，另標出待改寫的項目；A 組直接套用 v1 的檔案）

### Decision

1. **適用範圍。**
   - 適用於 `specs/` 與 `--report-only` 草稿的 `model.yaml`、`usecases.yaml`、`examples.yaml`。
   - 檔案仍寫 `spec_version: 1`。
   - `http.yaml`、`http-common.yaml` 不變：它們的形狀已經是封閉的（D-061）。
2. **封閉結構。**
   - `specs/README.md` 第八節為三種檔案補完整的欄位表，列出每一層允許的欄位與型別。
   - 欄位表照現有規格的寫法收錄：現有規格用到的欄位全部列入，不因收錄而改寫任何規格。
   - 表上沒有的欄位、型別不符的值都是問題，擋下。
   - 沒寫的欄位不檢查；寫了但值是 null，也是問題。只有任意值的欄位（範例的輸入與預期輸出、屬性的 `initial`）可以是 null。
   - 任何一層都可以有 `note`。它是自由文字，不參與判決。
   - 欄位表內建在 `harness-core/spec_lint.py`，不讀專案的 README，以保持 `harness-core/` 可攜。README 的欄位表是給人看的同一份內容，由人工維持一致；不一致時以檢查程式為準。
3. **收錄但待改寫的四項。** 這四項列入欄位表並標為「待改寫」。v1.1 照樣接受，在下一次規格格式的修法中改寫：
   1. command 的 `success.output`（清單）與 query 的 `usecases[].output`（帶 `fields` 的物件）合併成一種寫法。
   2. `usecases[].input_note`、`invariants[].enforced_by` 併入 `note`。
   3. `attributes[].range` 改寫成有 id 的規則。它目前沒有任何範例或程式在驗證；範圍的依據待 D-046 確認。
   4. review-project 的 `not_covered` 寫了 `rules: [emits]`，`emits` 不是規則 id。改成 `item: emits`，與 score-sheet 一致。
4. **分辨不了情境的範例。**
   - 範例的 `given` 依 fixture 展開之後，若兩個範例的 `given`、`when` 完全相同：
     - `then` 不同，判為問題，擋下。
     - `then`、`observe` 也相同，只列出：可能是刻意的重複。
   - 比較時忽略 `note`。
   - `${名稱}` 依字面比較。變數名稱不同、實質相同的兩個範例，檢查不出來。
5. **引用完整性。** 下列引用都要核對，不符就擋下：
   - `guard_exceptions[].guard`：必須是同一支 use case `guards` 裡的 id。
   - `transitions[].by`：必須是同目錄 `usecases.yaml` 的 use case。
   - `transitions[].from`、`to`：都要有。
   - 轉移的狀態與 `terminal_states`：必須都是同一個列舉的值。有轉移或 `terminal_states`，就必須有 `enums`。
   - `not_covered[].rules`：等第 3 點第 4 項改寫後才核對。
6. **回歸樣本。** `docs/harness/10-spec-format.md` 第五節的兩份試寫草稿，放進 `harness-core/tests/fixtures/spec-format-trial/` 當測試資料：
   - 嚴格版：v1 判它零問題。v1.1 要以第 4 點擋下它的兩個空洞範例。
   - 擴充版：試寫結果二的前 7 列都要被擋下。
     - 第 1 列「一條規則兩個結果」，v1 已經擋下。
     - 其餘 6 列由第 2 點擋下。
     - 第 8 列（實作詞彙）不在本裁決的範圍，屬於格式 v2 候選第 8 項。
7. **順序。** 本裁決用一個修法 PR 完成：`decision-log.md`、`specs/README.md`、`harness-core/spec_lint.py` 與它的測試。
   - 執行器不動：v1.1 沒有新的語意。
   - 現有規格在這個 PR 上必須維持零問題。若出現問題，就是真的缺陷，另案處理，不在這個 PR 裡放寬欄位表。

### Relationship / Evidence

- **起因**：`docs/harness/10-spec-format.md` 第五節。
  - 試寫的擴充版用了 6 種不存在的欄位，`spec_lint` 一個也沒發現。
  - 嚴格版的兩個範例只差在 `then`，也檢查不出來。
- **盤點**：`docs/harness/15-spec-format-v2-draft.md` 第二節（2026-11-20）。README 描述了規則與範例，但 `model.yaml`、`usecases.yaml` 的結構沒有欄位表。
- **實作時的驗證**（2026-11-20）：
  - 現有兩份規格在 v1.1 下零問題。
  - 嚴格版另外被抓出 4 個 v1 靜默接受的結構錯誤：`enums`、`input` 寫成對應表，`success` 寫成清單。
  - 逐一拿掉三項新檢查，各有測試變紅。
  - #109 的獨立審查指出兩個漏洞：值是 null 的欄位繞過型別檢查；沒寫 `enums` 時，狀態的核對被靜默略過。修正在 #109 合併後才推上，所以另以後續的修法 PR 補上（修法紀錄 `2026-11-20-d063-review-fixes`）。
- **相關裁決**：本裁決是格式 v2 草案的 A 組。B 組（ReviewCase 需要的寫法）、C 組（外部資源協定）待 Q-3～Q-9 裁決後另立。

### Mapping

- `specs/README.md` 第六、八節
- `harness-core/spec_lint.py`、`harness-core/tests/test_spec_lint.py`、`harness-core/tests/fixtures/spec-format-trial/`
- 後續：第 3 點的四項改寫；格式 v2.0（B 組）、v2.1（C 組）另立裁決

## D-064 — 規格格式 v1.2：專案設定檔，harness-core 不再寫死本專案的操作者、錯誤分類與 guard 順序

### Status

`accepted`（2026-11-20，依負責人對格式 v2 草案第十二節三點的裁決：設定檔用 `specs/spec-profile.yaml`；沒有設定檔不給預設值；不核對 `status_by_category`）

### Decision

1. **專案設定檔。**
   - 新增 `specs/spec-profile.yaml`，寫下規格格式裡屬於專案的部分。`spec_lint` 從規格目錄讀它，與 `forbidden-vocabulary.txt` 相同。
   - 這個檔案在 `specs/` 底下，依律法清冊屬於規格類，修改要修法紀錄。
   - 檔案不存在、讀不進來、缺少下面任何一項或內容不合法，`spec_lint` 判為無法評估，不使用預設值。預設值會讓本專案的假設以另一種形式留在 `harness-core/`。
   - 設定檔本身也是封閉結構：`kind: spec-profile`、`profile_version: 1`，加上第 2～4 點的四項。
2. **操作者的欄位（G-07）。**
   - `actor_fields`：`examples.yaml` 的 `actors` 每一項允許的欄位與型別。
   - `usecase_actor_fields`：`usecases.yaml` 的 `actor` 允許的欄位與型別。
   - 型別只有 `str`（字串）、`str_list`（字串清單）兩種；兩項都不可以是空的。
   - 欄位表的其他部分不變，仍然封閉：設定檔沒列的欄位照樣擋下。
   - 本專案照現狀：`actor_fields` 是 `user`、`roles`（字串清單）、`hospital`；`usecase_actor_fields` 是 `roles`（字串清單）。
3. **錯誤分類（G-03）。**
   - `error_categories`：`error_codes[].category` 允許的值，不可以是空的，不可重複。
   - 本專案照現狀列五種：`denied`、`not_found`、`invalid_input`、`conflict`、`rule_violation`。
   - `specs/README.md` 規則 7 改寫成「`category` 只能是設定檔列出的值」；「分類對應 HTTP 狀態碼」的說明移到第七節（HTTP 契約）。
   - 不核對 `http-common.yaml` 的 `status_by_category` 是否涵蓋每一種分類：那是 D-061 的範圍。
4. **guard 的順序（G-04）。**
   - `specs/README.md` 規則 5 改寫成「`guards` 的順序就是檢查的順序」，順序的依據改由設定檔的 `guard_order` 引用，不再寫死 D-024。
   - `guard_order` 有 `text`（必填）與 `source`（`decision` 的清單）。`source` 的裁決必須存在於決策紀錄。
   - `spec_lint` 不檢查順序，與現狀相同；`guard_order` 只給人看。本專案寫「角色 → 載入 → 院區範圍 → 領域規則」，出處 D-024。
5. **不變的部分。**
   - 規格檔仍寫 `spec_version: 1`，現有規格一個字都不改。
   - 執行器（`acceptance/`）不動：它本來就是本專案的程式，依本專案的操作者建立使用者；它只讀含 `examples.yaml` 的目錄，不受新檔案影響。
   - 範例的語法、引用完整性、分辨不了情境的範例，都與 D-063 相同。
6. **驗證。**
   - 現有規格在 v1.2 下維持零問題。
   - 另一個專案的設定檔（操作者 `program`、`user`，分類含 `device_error`）接受自己的寫法，並擋下它沒列的欄位與分類；本專案的設定檔仍然擋下 `program`。
   - 拿掉設定檔、拿掉其中任何一項、或內容不合法，判為無法評估。
   - `harness-core/VERSION` 升為 0.7.0。
7. **順序。** 一個修法 PR：`decision-log.md`、`specs/README.md`、`specs/spec-profile.yaml`、`harness-core/spec_lint.py` 與它的測試、`harness-core/VERSION`、修法紀錄。不夾帶程式（P4）。

### Relationship / Evidence

- **起因**：`docs/harness/15-spec-format-v2-draft.md` 第十一節的缺口二。依 Q-9，卡片規格放在 iccard 的 repo 並安裝 `harness-core/`；G-07 不改，iccard 寫 `program` 就被擋。
- **起草時多查到的一處**：use case 的 `actor` 也寫死只能有 `roles`，一併納入第 2 點。
- **前例**：D-063 第 2 點要求欄位表內建在 `harness-core/` 以保持可攜。本裁決把欄位表裡屬於專案的部分移出來，其餘照舊內建。決策紀錄的位置讀律法清冊的 `@decision-log`、禁用詞彙讀 `specs/forbidden-vocabulary.txt`，都是同樣的做法。
- **實作時的驗證**（2026-11-20）：
  - 現有兩份規格零問題。
  - harness-core 測試 147 個全部通過（需要 PyYAML）。
  - 把錯誤分類改回寫死、或把操作者欄位改回寫死，新的測試各有 2 個變紅。
- **相關裁決**：D-024（guard 順序，內容不變，改由設定檔引用）、D-061（`status_by_category`）、D-063（欄位表）。

### Mapping

- `specs/spec-profile.yaml`、`specs/README.md` 第二、三、六、七、八、九節
- `harness-core/spec_lint.py`、`harness-core/tests/test_spec_lint.py`、`harness-core/VERSION`
- 後續：缺口一的語法（v2.1 前補進格式 v2 草案第四節）；格式 v2.0、v2.1

---

## D-065 — 規格格式 v2.0：輸出斷言、清單路徑、時鐘、矩陣、事件、轉移、跨目錄引用、最小的埠

### Status

`accepted`（2026-11-20，依負責人對格式 v2 草案 Q-6、Q-7、Q-8、Q-10～Q-20 的裁決，以及對 D-065 草案三點的裁決：`local_time_zone` 用 `Asia/Taipei`；現有兩份規格先不升版；`spec_lint` 與執行器分成兩個修法 PR）

### Decision

1. **版本。**
   - 本裁決的寫法只在 `spec_version: 2` 的目錄生效。同一個 `specs/` 裡，版本 1 與 2 的目錄可以並存。
   - 同一個目錄的檔案版本必須相同。
   - 版本 2 的目錄只有 `model.yaml` 是必要的：一個 aggregate 可以只有狀態機，改變它的 use case 定義在別的目錄。
   - 版本 1 的目錄照 D-063、D-064，一個字都不必改，判決結果也不變。現有的 `specs/review-project/`、`specs/score-sheet/` 這次不升版。
   - `http.yaml`、`http-common.yaml` 不變（D-061）。
2. **斷言的欄位。** `then`、`observe` 的 `expect`、具名斷言共用一組欄位：`result`、`code`、`output`、`absent`、`only`、`use_expect`；`then` 另外可以有 `emits`、`emits_include`。
   - `then` 比對 `when` 的輸出。
   - `result` 是 `REJECTED` 時，只能有 `code`。
   - `then.code` 必須定義在 `when` 那支 use case 所在目錄的 `error_codes`。
3. **路徑。** `.`、`a.b`、`a[*]`、`a[k=v]`（只有等於；多個條件用逗號；值可以是 `${名稱}`）、`a[0]`。
   - `output` 的鍵、`absent`、`only` 可以用 `a.b`、`a[*]`、`a[k=v]`；`only` 另外可以用 `.`。
   - `a[0]` 只能用在 `save`；`save` 不能用 `[*]`、`[k=v]`。
   - `[*]`、`[k=v]` 選不到任何一筆時，斷言不成立。
   - `output` 裡直接寫的清單維持版本 1 的語意：筆數相同、一對一配對。
4. **`absent` 與 `only`。**
   - `absent`：選到的屬性不存在或為 null。
   - `only`：選到的每一個物件，值不是 null 的屬性都必須在清單裡。
   - JSON 的鍵是否存在，仍由 HTTP 契約的封閉形狀負責（D-061）。
5. **時間。**
   - 型別詞彙加 `datetime`。範例裡寫 ISO 8601 加時區；沒有時區的時間是問題。比對的是時間點。
   - 範例可以寫 `clock: { start }`；步驟可以寫 `advance`（ISO 8601 期間，只能前進）。
   - `spec-profile.yaml` 的 `profile_version: 2` 多兩項必填：`clock_start`、`local_time_zone`。
   - `profile_version: 1` 仍然接受。但只要有版本 2 的規格而設定檔是版本 1，就判為無法評估，不使用預設值（D-064 第 1 點）。
   - 本專案：`local_time_zone` 是 `Asia/Taipei`，`clock_start` 是 `2026-11-19T17:00:00+08:00`。
   - 執行器提供固定的時鐘：起始值是範例的 `clock.start` 或設定檔的 `clock_start`，時區是 `local_time_zone`。
6. **具名斷言與矩陣。**
   - `examples.yaml` 加 `expectations`：名稱 → 第 2 點的欄位（不含事件）。具名斷言不能再引用具名斷言。
   - 範例可以有 `matrix`：`columns`、`key`、`rows`。`key` 必填。
   - 展開後的名稱是 `<name>.<key 的值，用 . 連接>`。`key` 那幾欄的值只能用英數字與 `_` `-`，組合不得重複。
   - 欄的值代入範例裡的 `${欄名}`。欄名與 `save` 的變數名稱不得相同。
   - 版本 2 的範例名稱在同一個檔案裡不得重複。
7. **事件。**
   - 事件 `X` 對到類別 `XEvent`。斷言的事件必須在 `when` 那支 use case 的 `success.emits` 有宣告。
   - `emits` 是完整的清單，不比順序；`emits_include` 是部分比對。`with` 依屬性名稱部分比對。
   - `then.result` 是 `REJECTED` 時，執行器一律確認沒有發出任何事件。
   - 範例斷言了宣告為 `proposed` 的事件，列為還不能當驗收依據。
8. **轉移。**
   - `transitions` 的每一條必須至少被一個範例的 `basis` 引用，否則擋下。其餘規則仍然只列出。
   - 轉移可以有 `when`。同一個 `from`、同一支 use case 的多條轉移，`when` 必須不同。`from` 可以等於 `to`。
   - 加 `deferred_transitions`：`from`、`to`、`by`、`when`、`note`。`from`、`to` 核對列舉；`by` 已經在規格裡的不得留在這裡。
9. **跨目錄的引用。**
   - fixture、use case、轉移的 `by`、埠，都可以寫 `<目錄>.<名稱>`。型別的列舉名稱也可以這樣寫；檢查程式不核對型別名稱，與版本 1 相同。
   - 別的目錄的 use case 寫 `<目錄>.<名稱>`，不必列在 `needs`。`needs` 只留給還沒立法的 use case。
   - 擋下的規格只能引用擋下的規格；草稿可以引用兩者。
10. **輸出的結構。**
    - 加 `output_types`。命令與查詢的輸出都寫 `output.fields`；`success.output` 不再接受。
    - 欄位對誰可見不寫進結構。
11. **最小的埠。**
    - `model.yaml` 可以宣告 `ports`：`name`、`term`、`operations`（`name`、`returns`）。埠與操作的名稱受禁用詞彙檢查。
    - 步驟可以寫 `port: <埠>.<操作>` 加 `returns`。其他的埠設定與斷言屬於 v2.1。
    - 埠 `X` 對到介面 `XPort`，操作對到同名的方法。只有規格宣告過的埠可以被替換。
    - 範例執行到的埠沒有設定 `returns`，範例未通過。
12. **情境相同的範例（部分取代 D-063 第 4 點）。**
    - 兩個範例的 `given`、`when`（與 `clock`）相同時，`result` 或 `code` 不同才擋下。
    - 其餘的斷言不同，只列出。
    - 版本 1 的目錄仍照 D-063 第 4 點的條文檢查；它的 `then` 只有 `result` 與 `code`，結果相同。
13. **用 use case 建立不出來的前提。** 不寫範例，列在 `not_covered`，由建構者的白箱測試負責。不提供直接寫入資料的寫法，也不把系統自己的儲存宣告成埠。
14. **D-063 第 3 點的四項待改寫。**
    - 版本 2 的目錄不接受 `success.output`、`input_note`、`invariants[].enforced_by`、`attributes[].range`；`not_covered[].rules` 核對是規則 id。
    - 現有的兩份規格仍是版本 1，照舊接受。它們在升到版本 2 時改寫。
15. **回歸樣本。** 格式 v2 草案第二輪的試寫放進 `harness-core/tests/fixtures/spec-format-v2-trial/`：
    - 原樣必須零問題。
    - 逐項改壞，每一種都要被擋下。
16. **順序。**
    - 本裁決與第一個修法 PR 一起生效：`decision-log.md`、`specs/README.md`、`specs/spec-profile.yaml`、`harness-core/spec_lint.py` 與測試、`harness-core/VERSION`（0.8.0）、修法紀錄。
    - 第二個修法 PR：執行器。要做到第 2～7、9、11 點：輸出斷言與路徑、時鐘、矩陣展開、事件擷取、跨目錄的 fixture、埠的替身。
    - **第二個修法 PR 合併之前，`specs/` 不得有版本 2 的規格**：檢查過得了，但沒有執行器能跑。
    - 之後才是規格的修法 PR（從抽選到初審提交的直向切片）與建構 PR。修法 PR 不夾帶程式（P4）。

### Relationship / Evidence

- **起因**：漏網紀錄 E-01、E-02 的根本回應是把 ReviewCase 立法，而格式版本 1 寫不出它的讀取遮罩、時間、狀態機與事件。
- **兩輪試寫**：`docs/harness/samples/reviewcase-v2-trial/`。第一輪照格式 v2 草案原本的第四節，找出 12 個缺口；第二輪用本裁決的寫法重寫成直向切片。經過與理由見 `docs/harness/15-spec-format-v2-draft.md` 第十三、十四節。
- **起草後補上的四處**（草案第十四節沒有，實作時加的）：
  - 第 1 點：版本 2 的目錄只有 `model.yaml` 是必要的。試寫的 `review-submission/` 就是這種目錄。
  - 第 2 點：`then.code` 要核對。版本 1 不核對 `then` 的代碼。
  - 第 5 點：`profile_version: 1` 仍然接受。這樣安裝 `harness-core/` 的其他專案不必為了升級而改設定檔，用到版本 2 才需要。
  - 第 6 點：版本 2 的範例名稱不得重複。矩陣展開後的名稱是身分，重複就分不出是哪一個。
- **部分取代** D-063 第 4 點（第 12 點）。D-063 第 3 點的四項待改寫由第 14 點處理。
- **D-064**：`spec-profile.yaml` 增加 `profile_version: 2`。本專案的設定檔升為 2。
- **實作時的驗證**（2026-11-20）：
  - 現有兩份規格零問題（82 條規則）。
  - 第二輪試寫用正式的 `spec_lint`（`--report-only`）檢查：三個目錄 37 條規則，零問題。
  - `test_spec_lint.py` 110 個測試全部通過，其中 41 個是這次新增的；原有的 69 個只改了一個（設定檔版本的訊息）。
  - 執行器沒有動，也還不能執行版本 2 的規格。
- **還沒有驗證的**：第 2～7、11 點的語意要等執行器實作才知道做不做得到。執行器做不到的部分，回頭修本裁決。
- **第二個修法 PR：執行器**（2026-11-20）。第 2～7、9、11 點都做得到，條文不必修。第 16 點「第二個修法 PR 合併之前，`specs/` 不得有版本 2 的規格」的限制，隨這個 PR 合併而解除。
  - 實作時補上的做法（條文沒有寫，寫在 `specs/README.md` 第十節「執行（版本 2）」）：
    - 別的目錄的 fixture，步驟用那個目錄的 `actors`。
    - `use_expect` 與直接寫的欄位並存時，直接寫的蓋過具名斷言。與 `spec_lint` 相同。
    - `when` 的 `save` 先存，`then` 才比對：`then` 的 `output` 與事件可以引用 `when` 存的變數。
    - 事件只算 `when` 執行期間發出的。`with` 比對事件類別的屬性（getter）。
    - 埠只在版本 2 的範例期間被替換；版本 1 的範例用原本的實作。被替換的埠，程式必須依介面注入。
    - 輸入的時間只在 `execute` 的參數本身是 `LocalDateTime` 時換算成當地時間；物件或清單裡面的時間、埠的 `returns` 裡的時間不換算。
  - 驗證：
    - 現有兩份規格（版本 1）的 82 個範例全部通過，與修改前相同。
    - 執行器的測試新增 49 個（`ExampleRunnerV2Test` 37 個、`AcceptanceWorldTest` 12 個），原有的 25 個沒有改。
    - 把執行器改壞七種（`absent`、`only`、被拒絕時的事件、`emits` 的筆數、時間點、沒設定的埠、選不到任何一筆），每一種都有測試變紅。
    - 把第二輪試寫與現有的 `review-project`、`score-sheet` 放在一起，對應用程式執行（不進 `specs/`）：應用程式帶著埠的替身啟動；`CandidateSource.queryCandidates` 回傳設定的值；`ExecuteSampling` 的四個事件都擷取到。35 個版本 2 的範例通過 4 個，其餘未通過的原因是程式與試寫的規格對不上，不是執行器。
  - 那次執行看到、要由規格的修法 PR 或建構 PR 處理的：
    - `ListReviewCasesUseCase.execute` 的參數是 `criteria`，規格寫 `batchId`（試寫紀錄的 P-2）。29 個範例停在這裡，所以時鐘與矩陣只有執行器自己的測試驗過，還沒有對應用程式驗過。
    - 抽選的四個事件類別沒有 `batchId`、`projectId` 屬性，只有 `DomainEvent` 的 `entityId` 與 `detail`（JSON 字串）。規格的 `with` 寫不到它們。
    - `ExecuteSampling` 找不到專案時丟 `IllegalArgumentException`，沒有錯誤代碼。
  - 還管不到的：`DomainEvent.occurredAt` 直接取系統時間（第 5 點留下的那一處），`clock`、`advance` 影響不到它。

### Mapping

- `specs/README.md` 第二、五、六、九、十節；`specs/spec-profile.yaml`
- `harness-core/spec_lint.py`、`harness-core/tests/test_spec_lint.py`、`harness-core/tests/fixtures/spec-format-v2-trial/`、`harness-core/README.md`、`harness-core/VERSION`
- 執行器：`services/quality-inspection-service/src/test/java/.../acceptance/`（`ExampleRunner`、`TreePath`、`ExampleWorld`、`SpringExampleWorld`、`AcceptanceClock`、`AcceptancePorts`、`AcceptanceWorldConfiguration`、`SpecFiles`）
- 後續：直向切片的規格；格式 v2.1（C 組）

## D-066 — 直向切片（抽選到初審提交）立法；程式與規格對不上的三處依規格修正

### Status

`accepted`（2026-11-21，依負責人對 `docs/harness/16-vertical-slice-draft.md` M-0～M-3 的裁決：全部照草案的建議；以及對規格修法 PR 兩點的裁決：試寫 Q-01 的前三列照 `api-spec.md`，涵蓋清單逐檔列出）

### Decision

1. **立法的範圍。** 從抽選到初審提交的直向切片，以格式 v2.0（D-065）寫成三個目錄：
   - `specs/sampling-batch/`：`ExecuteSampling`。
   - `specs/review-case/`：`ListReviewCases`、`AssignReviewCase`、`StartInitialReview`、`SaveInitialReviewDraft`、`SubmitInitialReview`、`GetRevisionHistory`。
   - `specs/review-submission/`：提交的狀態機，改變它的 use case 定義在 `review-case/`。
   - 內容來自格式 v2 草案第二輪試寫（`docs/harness/samples/reviewcase-v2-trial/round-2/`），依第 2～4、6 點修改。試寫列出的內容問題（Q-01 的後三列、Q-02、Q-03、Q-05）不在本裁決，對應的規則仍是 `proposed`，題目留在各目錄的 `OPEN-QUESTIONS.md`。
   - `law/coverage.txt`：只把範例直接執行的程式列為 `legislated`，用逐檔的列寫在目錄那一列之後：上面七支 use case 的類別，以及第 2 點的八個事件類別。aggregate 本身（`domain/sampling/`、`domain/reviewcase/`）與其他 use case 仍是 `grandfathered`：它們的其他轉移還沒有立法。
2. **事件的欄位（M-2）。**
   - 規格的 `with` 只用該事件在 `docs/02-ddd/domain-events.md` 寫到的欄位名稱。
   - `domain-events.md` 有「最低必要欄位」的事件，斷言列為 `decided`：`SamplingBatchStarted`、`SamplingBatchCompleted`（`batchId`、`projectId`）、`ReviewCaseAssigned`（`caseId`、`assignedReviewerId`）、`ReviewSubmissionSubmitted`（`caseId`、`submissionId`）。
   - 沒有「最低必要欄位」的事件，只斷言發出者的 identity，標 `proposed`：`SamplingCandidatesPrepared`、`ReviewCasesSelected`（`batchId`，Q-06）、`InitialReviewStarted`（`caseId`，Q-07）、`ReviewDraftSaved`（`submissionId`，Q-07）。不必等 `domain-events.md` 補齊。
   - 建構 PR：切片的八個事件類別加上規格用到的欄位與取得方法；`detail` 改由這些欄位產生，只有一個來源。稽核紀錄的內容必須逐字不變，由測試確認。`DomainEvent` 的建構式與其他 22 個事件類別不動。
3. **抽選時專案不存在（M-3）。**
   - 錯誤代碼是 `PROJECT_NOT_FOUND`，`decided`。代碼、意義與分類和 `specs/review-project/` 的 `RP-G-02` 相同。
   - `docs/03-contracts/api-spec.md` §9.3 補上檢查的錯誤表（`ROLE_DENIED`、`PROJECT_NOT_FOUND`、`HOSPITAL_SCOPE_MISMATCH`、`PROJECT_NOT_ACTIVE`）。
   - 建構 PR：`ExecuteSamplingUseCase` 找不到專案時丟出帶 `PROJECT_NOT_FOUND` 的 `ResourceNotFoundException`。現在丟的 `IllegalArgumentException` 被共用的例外處理當成程式錯誤，回 500。
4. **use case 的輸入（M-1）。**
   - 規格的輸入名稱照 `api-spec.md`，攤平成個別的參數。`ListReviewCases` 只列切片需要的 `batchId`、`status`。這是既有規則「程式要使用規格的名稱」（`specs/README.md` 第四節）的結果，格式與執行器不改。
   - 建構 PR：切片裡收物件的 `execute` 依規格的輸入名稱攤平，controller 跟著改。`ListReviewCases` 規格沒列的參數照樣保留，沒給時是 null；`page`、`size` 沒給時用現在的預設值（第 0 頁、每頁 20、上限 100）。
   - 切片以外仍收物件的 `execute`（複審、結案、修正等）這次不動，等各自立法時再攤平。
5. **一開始是紅的範例（M-0）。**
   - 本裁決與規格一起生效時，程式還沒照第 2～4 點修改，對應的範例是紅的。這些範例在同一個修法 PR 加進 `known-test-failures.txt`，對應的決策是本裁決。
   - 建構 PR 每修好一處，就把變綠的範例從清單刪除（只刪行免修法）。
   - 不採「先改程式、讓規格一進來就是綠的」：那是在 `grandfathered` 範圍、沒有律法的情況下先改程式，與「先立法」相反。
6. **錯誤代碼照 `api-spec.md`（試寫 Q-01 的前三列）。** 指派時案件不是待指派是 `CASE_NOT_ASSIGNABLE`；開始初審時案件不是待初審是 `CASE_NOT_IN_INITIAL_REVIEW_STAGE`；保存草稿或提交初審的人不是草稿的醫師是 `SUBMISSION_NOT_OWNED_BY_ACTOR`。建構 PR 把程式的 `CASE_NOT_PENDING_ASSIGNMENT`、`CASE_NOT_PENDING_INITIAL_REVIEW`、`NOT_SUBMISSION_OWNER` 改成這三個。`NOT_SUBMISSION_OWNER` 在 D-054 第 6 點（固定初審）的用法不變。`api-spec.md` 沒有代碼的另外三種情況仍是 Q-01，`proposed`。
7. **涵蓋清單的粒度。** 照第 1 點：逐檔列出範例直接執行的程式，aggregate 目錄仍是 `grandfathered`。不把整個目錄列為 `legislated`，那會誇大涵蓋的範圍。
8. **順序。** 本裁決、三個規格目錄、`law/coverage.txt`、`known-test-failures.txt`、`api-spec.md` §9.3、`specs/README.md` 在同一個修法 PR。之後才是建構 PR（第 2～4、6 點）。修法 PR 不夾帶程式（P4）。

### Relationship / Evidence

- **起因**：D-065 的執行器修法 PR（#118）把第二輪試寫對應用程式執行，35 個版本 2 的範例通過 4 個；三個原因（M-1～M-3）見 D-065 的 Evidence。
- **草案與查證**：`docs/harness/16-vertical-slice-draft.md`。三處的程式現況、權威文件、選項與理由都在那裡。
- **與試寫的差別**：試寫的 Q-04 由第 3 點裁決；`InitialReviewStarted` 試寫斷言 `caseId` 與 `submissionId`、`ReviewDraftSaved` 試寫斷言 `caseId`，依第 2 點改成只有發出者的 identity；新增 `SB-EXE-S3`、`SB-EXE-S4`、`RC-ASG-S3`、`RC-STI-S3`、`RC-DRF-S2`、`RC-SUB-S3` 六條規則承接事件的斷言；跨目錄的 fixture 改用真的 `specs/review-project/`（試寫用的是簡化版）。
- **D-060**：本裁決把切片列為已立法。沒列進來的範圍照舊是暫准。
- **D-065**：不必修。第 2～4 點都在現有格式與執行器能表達的範圍內。
- **立法時的驗證**（2026-11-21，本機，JDK 17）：
  - `spec_lint`（與 CI 相同的參數）：五個目錄零問題。
  - 後端完整測試：1095 個測試方法，失敗 34 個，與已知失敗清單完全相同，建置通過。修改前是 1057 個、失敗 0；新增的 38 個都是驗收範例（抽選 6 個、審查案件 32 個）。
  - 34 個紅的範例：M-1 有 31 個（全部停在準備步驟的 `ListReviewCases`）、M-2 有 2 個、M-3 有 1 個。
  - 為了知道 M-1 後面還有什麼，在本機暫時把 `ListReviewCases` 攤平再執行一次（實驗，未提交，已還原）：34 個裡剩 15 個紅。原因：M-2 有 6 個、M-2 加 Q-03 有 1 個、D-066 第 6 點有 4 個、Q-01 有 1 個、Q-02 有 1 個、Q-05 有 1 個、M-3 有 1 個；每一個的原因寫在 `known-test-failures.txt`。矩陣的 10 列全部通過，所以矩陣已經對應用程式驗過。
  - 還沒有對應用程式驗過的：時鐘。斷言 `assignedAt`、`submittedAt` 的兩個範例在 `then` 的事件就停了，沒有走到 `observe`。
- **第 6 點的影響**：已知失敗清單裡「M-1 之後還有 Q-01」的 5 個範例，有 4 個由第 6 點的建構 PR 修好；`rejects_submit_of_a_review_already_submitted` 要等 Q-01 第二列裁決。

### Mapping

- `specs/sampling-batch/`、`specs/review-case/`、`specs/review-submission/`、`specs/README.md` 第一節
- `law/coverage.txt`、`services/quality-inspection-service/known-test-failures.txt`
- `docs/03-contracts/api-spec.md` §9.3
- 後續：建構 PR（第 2～4、6 點）；Q-01（後三列）、Q-02、Q-03、Q-05～Q-07 的裁決

## D-067 — 直向切片的六題待裁決：錯誤代碼、指派的輸入檢查、初審完成事件、SYSTEM_ADMIN 的歷程欄位、四個事件的欄位

### Status

`accepted`（2026-11-22，負責人對 `docs/harness/17-slice-open-questions-draft.md` 十項待決全部照建議裁決）

### Decision

1. **錯誤代碼（試寫 Q-01 的後三列）。**
   - 開始初審的人不是受指派的醫師：`NOT_ASSIGNED_REVIEWER`，分類 `denied`（403），照程式。
   - 提交初審時案件不是初審中：`CASE_NOT_IN_INITIAL_REVIEW_STAGE`，分類 `rule_violation`（422），與開始初審共用。`api-spec.md` §4.2 的說明放寬為「案件不在該初審操作要求的狀態」。建構 PR 把 `SubmitInitialReviewUseCase` 的 `CASE_NOT_IN_PROGRESS`（409）改成這個代碼。
   - 提交初審時必答題沒有作答：`REQUIRED_ITEMS_NOT_ANSWERED`，分類 `rule_violation`（422），照程式。
   - 三個代碼都補進 `api-spec.md` §4.2。
   - 不在本裁決：保存草稿時案件不是初審中（程式回 `CASE_NOT_IN_PROGRESS`，規格沒有這條規則），以及複審的 `NOT_ASSIGNED_REREVIEWER` 是 422、初審的 `NOT_ASSIGNED_REVIEWER` 是 403 的不一致。
2. **指派時沒有給 `reviewerId` 或 `dueAt`（Q-02）。**
   - 回 `VALIDATION_ERROR`（400），由 domain 檢查，不依賴 HTTP 層的註記。依據 `api-spec.md` §10.3（`dueAt` 必填）、`state-machine.md` §3.2（要有 reviewer），先例是 `ReviewProject` 的 `DomainValidationException("VALIDATION_ERROR")`。
   - 建構 PR：`ReviewCase.assignReviewer` 在狀態檢查之前，對 null 的 `reviewerId`、`dueAt` 丟 `DomainValidationException("VALIDATION_ERROR")`。`reassignReviewer` 不在切片內，不動。
3. **提交初審發出 `InitialReviewCompleted`（Q-03）。**
   - 照 `domain-events.md` §6.4、§9.1、§9.2：提交初審成功後，除了 `ReviewSubmissionSubmitted`，再發出 `InitialReviewCompleted`。前者是 submission 的事實，後者是案件的事實。
   - 欄位照 §6.4：`caseId`、`projectId`、`submissionId`、`reviewerId`、`totalScore`、`qualityThreshold`。`qualityThreshold` 取自專案目前的版本，沒有品質線時是 null（D-019）。規格斷言 `caseId`、`submissionId`（`RC-SUB-S4`）。
   - 建構 PR：新增 `domain/reviewcase/event/InitialReviewCompletedEvent.java`，由 `SubmitInitialReviewUseCase` 在 `completeInitialReview` 之後發出。稽核的 `detail` 帶分數，已由 D-033 的遮罩涵蓋。`law/coverage.txt` 在本裁決的修法 PR 先把這個檔案列為 `legislated`。
   - 建構 PR 同時確認稽核頁與案件生命週期頁多出「初審完成」一筆的顯示，只確認，不改設計。
4. **SYSTEM_ADMIN 的 revision 歷程欄位（Q-05）。**
   - 照 `permission-matrix.md` §5.1 的白名單（共用欄位加 UI-014 的延伸欄位）。程式現有的七個欄位都在範圍內：`submissionId`、`stage`、`revisionNo`、`status`、`submittedAt`、`reviewerId`、`supersededBySubmissionId`。對應：`submittedBy` 是 `reviewerId`；`isCurrentEffective` 由 `status` 與 `supersededBySubmissionId` 表示；`submissionId` 是每一筆的 identity。
   - `api-spec.md` §13.2 的回應是不分角色的範例，不是 SYSTEM_ADMIN 的白名單；補一句 SYSTEM_ADMIN 看到的欄位。程式不改。
5. **`SamplingCandidatesPrepared`、`ReviewCasesSelected` 的欄位（Q-06）。**
   - `SamplingCandidatesPrepared`：`batchId`、`populationCount`、`eligibleCount`、`excludedCount`。`ReviewCasesSelected`：`batchId`、`selectedCount`。補進 `domain-events.md` §5.2、§5.3。
   - 建構 PR：照 D-066 第 2 點的做法加欄位與取得方法，`detail` 逐字不變。
6. **`InitialReviewStarted`、`ReviewDraftSaved` 的欄位（Q-07）。**
   - `InitialReviewStarted`：`caseId`、`submissionId`、`reviewerId`。`ReviewDraftSaved`：`submissionId`、`caseId`。草稿分數不列為必要欄位：它會一直變，又是要遮罩的資料；程式的 `detail` 照舊帶它，稽核不變。補進 `domain-events.md` §6.3、§7.1。
   - 建構 PR：同第 5 點。
7. **一開始是紅的範例。** 照 D-066 第 5 點：本裁決與規格一起生效時，第 1～3、5、6 點的程式還沒改，對應的範例在同一個修法 PR 加進 `known-test-failures.txt`，由建構 PR 逐一移除。第 4 點的範例在修法 PR 就變綠，從清單刪除。
8. **順序。** 本裁決、規格、`domain-events.md`、`api-spec.md`、`law/coverage.txt`、`known-test-failures.txt` 在同一個修法 PR；之後是建構 PR（第 1～3、5、6 點）。修法 PR 不夾帶程式（P4）。

### Relationship / Evidence

- **起因**：D-066 的建構 PR（#121）之後，已知失敗清單剩 4 個範例，各在等 Q-01（第二列）、Q-02、Q-03、Q-05 的裁決；Q-06、Q-07 決定四個事件的斷言能不能升為 `decided`。
- **草案與查證**：`docs/harness/17-slice-open-questions-draft.md`（main = `922f256` 的程式現況、權威文件、選項與理由）。
- **D-066**：第 2 點的「沒有最低必要欄位的事件只斷言 identity」，本裁決第 5、6 點補上欄位後不再適用於這四個事件。
- **D-033**：第 3、6 點的分數由既有的稽核遮罩涵蓋。

### Mapping

- `specs/review-case/`、`specs/sampling-batch/`（規則改為 `decided`，`OPEN-QUESTIONS.md` 清空）
- `docs/02-ddd/domain-events.md` §5.2、§5.3、§6.3、§7.1
- `docs/03-contracts/api-spec.md` §4.2、§13.2
- `law/coverage.txt`、`services/quality-inspection-service/known-test-failures.txt`
- 後續：建構 PR（第 1～3、5、6 點）

---

## D-068 — 直向切片的後續四題：草稿的狀態錯誤、複審的指派錯誤、批次完成事件的計數、未發布版本的抽選

### Status

`accepted`（2026-11-22，負責人對 `docs/harness/18-slice-followup-questions-draft.md` 四題全部照建議裁決）

### Decision

1. **保存初審草稿時案件不是初審中（F-1）。**
   - 回 `CASE_NOT_IN_INITIAL_REVIEW_STAGE`，分類 `rule_violation`（422），與開始初審、提交初審共用（理由同 D-067 第 1 點）。`api-spec.md` §4.2 的說明加上「保存初審草稿」。
   - 規格：新增 `RC-DRF-03` 與範例 `rejects_draft_before_review_started`（已指派、還沒開始初審）。
   - 建構 PR：`SaveInitialReviewDraftUseCase` 的 `CASE_NOT_IN_PROGRESS`（409）改成這個代碼與 `DomainRuleViolationException`。退回（`ReviewCase.returnToInitialReview`）的 `CASE_NOT_IN_PROGRESS` 不在本裁決，等退回立法。
2. **複審的 `NOT_ASSIGNED_REREVIEWER`（F-2）。**
   - 改成分類 `denied`（403），與 D-067 第 1 點的 `NOT_ASSIGNED_REVIEWER` 一致。依據 `permission-matrix.md` §6、§10（actor = assigned rereviewer 是權限條件）與 `test-scenarios.md` TS-RR-004（期望 403）。補進 `api-spec.md` §4.2。
   - 範圍是暫准（`application/reviewcase/`、`domain/reviewcase/` 的複審部分），沒有規格。負責人裁決在暫准範圍內照上述權威文件修改，由單元測試確認。
   - 建構 PR：`SaveRereviewDraftUseCase`、`SubmitRereviewUseCase`、`ReviseRereviewUseCase` 改丟 `AccessDeniedException("NOT_ASSIGNED_REREVIEWER")`；`StartRereviewUseCase` 在呼叫 `ReviewCase.startRereview` 之前做同樣的檢查（照 `StartInitialReviewUseCase` 的做法），domain 的檢查保留為防線。
   - 不在本裁決：修正已提交的複審要不要改用 `REVISION_ACTOR_MISMATCH`（`test-scenarios.md` TS-RV-004），等複審立法。
3. **`SamplingBatchCompleted` 的計數（F-3）。**
   - 照 `domain-events.md` §5.4：事件帶 `populationCount`、`eligibleCount`、`excludedCount`、`selectedCount`。
   - 規格：新增 `SB-EXE-S5` 與範例 `completed_event_carries_the_counts`。
   - 建構 PR：`SamplingBatchCompletedEvent` 加 `eligibleCount`、`excludedCount` 參數與四個計數的取得方法，兩個發出者（`ExecuteSamplingUseCase`、`RetrySamplingBatchUseCase`）傳入。`detail` 仍由欄位產生，改成五個鍵：原有的 `projectId`、`selectedCount`、`populationCount` 順序不變，`eligibleCount`、`excludedCount` 接在後面。這是 D-066 第 2 點「`detail` 逐字不變」對這個事件的例外；舊的稽核紀錄不動，`detail` 沒有程式解析。
4. **專案沒有已發布的版本時執行抽選（F-4）。**
   - 不立規則。`ReviewProject.activate` 要求已發布的版本，唯一能讓啟用中的專案出現未發布版本的 `prepareDraftVersion` 沒有呼叫者，這個情況現在走不到，範例也做不出來。
   - `ExecuteSamplingUseCase` 的 `INVALID_STATE_TRANSITION` 檢查保留為防線。啟用中的專案準備新版本之後，抽選要拒絕還是用最後一個已發布的版本（`api-spec.md` §9.3「採用 published version」），等 `prepareDraftVersion` 立法時一起決定。
5. **一開始是紅的範例。** 照 D-066 第 5 點：第 1、3 點的範例在本裁決的修法 PR 加進 `known-test-failures.txt`，由建構 PR 移除。
6. **順序。** 本裁決、規格、`api-spec.md`、`known-test-failures.txt` 在同一個修法 PR；之後是建構 PR（第 1～3 點）。修法 PR 不夾帶程式（P4）。

### Relationship / Evidence

- **起因**：D-067 第 1 點明列不在該裁決的兩件事（第 1、2 點），以及 D-067 建構 PR 時查到的兩件事（第 3、4 點）。
- **草案與查證**：`docs/harness/18-slice-followup-questions-draft.md`（main = `e14d6aa` 的程式現況、權威文件、選項與理由）。
- **D-066**：第 3 點是其第 2 點「`detail` 逐字不變」對 `SamplingBatchCompleted` 的例外。
- **D-060**：第 2 點在暫准範圍內照權威文件修改，由負責人裁決。

### Mapping

- `specs/review-case/`（`RC-DRF-03`）、`specs/sampling-batch/`（`SB-EXE-S5`）
- `docs/03-contracts/api-spec.md` §4.2
- `services/quality-inspection-service/known-test-failures.txt`
- 後續：建構 PR（第 1～3 點）

---

## D-069 — 複審切片：初審固定到複審結案的立法範圍、狀態錯誤代碼、事件名稱

### Status

`accepted`（2026-11-22，負責人對 `docs/harness/19-rereview-slice-draft.md` 裁決：S-1、S-2、S-4～S-6 照建議；S-3 不照建議，改成 422 並修 D-053）

### Decision

1. **範圍（S-1）。** 立法七支 use case：`FixInitialReview`（含分數大於品質線時自動進複審）、`SendToRereview`、`AssignRereviewer`、`StartRereview`、`SaveRereviewDraft`、`SubmitRereview`、`CloseRereview`。送複審前必須固定初審（D-054），開始複審前必須指派複審醫師，所以前兩支與指派一起納入。
   - 不納入，維持暫准：改派複審醫師、修正已提交的初審與複審、不經複審結案、取消、退回與重開、讀取遮罩。
   - `law/coverage.txt` 把七支 use case 與它們發出的事件類別列為 `legislated`。
2. **指派複審醫師、開始複審的狀態錯誤（S-2）。**
   - 指派複審醫師時案件不是 `PENDING_REREVIEW`：`CASE_NOT_ASSIGNABLE`，分類 `rule_violation`（422），與指派初審醫師相同。`api-spec.md` §4.2 的說明加上「指派複審醫師」。
   - 開始複審時案件不是 `PENDING_REREVIEW`：`CASE_NOT_IN_REREVIEW_STAGE`（422，見第 3 點）。
   - 開始複審時還沒有指派：`NO_REREVIEWER_ASSIGNED`（422）；指派的複審醫師是本案初審醫師：`REREVIEWER_SAME_AS_REVIEWER`（422，D-017）。兩者照程式，補進 §4.2。
   - 指派複審醫師時 `rereviewerId` 或 `dueAt` 沒有給：`VALIDATION_ERROR`（`api-spec.md` §10.5「`dueAt` 為必填」），與指派初審醫師（D-067）相同。
   - 建構 PR：`ReviewCase.assignRereviewer`、`reassignRereviewer`、`startRereview` 的 `CASE_NOT_PENDING_REREVIEW`（409）改成上述代碼與 `DomainRuleViolationException`。改派不在立法範圍，但共用同一個檢查，代碼一起變，行為不變；`CASE_NOT_PENDING_REREVIEW` 停用。指派複審醫師補上輸入的必填檢查。
3. **草稿、提交、結案的狀態錯誤（S-3）。**
   - 開始複審、保存複審草稿、提交複審、複審結案時案件不在該操作要求的狀態，共用 `CASE_NOT_IN_REREVIEW_STAGE`，分類 `rule_violation`（422）。§4.2 的說明放寬為「案件不在該複審操作要求的狀態」，與初審的 `CASE_NOT_IN_INITIAL_REVIEW_STAGE`（D-067、D-068）對稱。
   - 修 D-053 第 5 點：原本的 `CASE_NOT_REREVIEW_IN_PROGRESS`（409）停用。`api-spec.md` 結案端點的錯誤表一併改。
   - 建構 PR：`SaveRereviewDraftUseCase`、`SubmitRereviewUseCase`、`CloseRereviewUseCase`，以及 `ReviewCase.completeRereview`、`closeAfterRereview` 改成這個代碼與 `DomainRuleViolationException`。
   - 不變：`SUBMISSION_NOT_DRAFT`、`SUBMISSION_NOT_SUBMITTED`、`CONFLICT`、`NOT_SUBMISSION_OWNER`、`CASE_TERMINAL` 照 D-053、D-054。`SUBMISSION_NOT_DRAFT`、`SUBMISSION_NOT_SUBMITTED`（409）補進 §4.2。
4. **事件的名稱與欄位（S-4）。**
   - 規格用 `domain-events.md` 的名稱，程式改類別名稱：`CaseEscalatedToRereviewEvent` → `ReviewCaseEscalatedToRereviewEvent`、`RereviewSubmittedEvent` → `RereviewCompletedEvent`、`RereviewCaseClosedEvent` → `ReviewCaseClosedEvent`。不經複審結案的 `CaseClosedWithoutRereviewEvent` 不在範圍，不動。
   - 稽核紀錄不變：稽核存的是建構式寫死的 `action` 與 `detail`，不存類別名稱（2026-11-22 查證，見草案第六節）。改名時 `action` 與 `detail` 逐字不變，照 D-066 第 2 點由測試確認。`GET /audit-trails` 的 `eventName` 實際比對 `action`，它的值要不要對齊 `domain-events.md`，等稽核查詢立法。
   - `ReviewCaseEscalatedToRereview` 照 §6.5 的最低必要欄位：`caseId`、`projectId`、`triggeredBySubmissionId`、`initialScore`、`qualityThreshold`。§6.5 補上「管理者手工送複審也發布本事件」；手工時 `triggeredBySubmissionId`、`qualityThreshold` 是 null。
   - `InitialReviewFixed` 補進 `domain-events.md`（§6.12）：`caseId`、`submissionId`，不帶分數（D-054 第 8 點）。
   - 其他四個事件（`RereviewerAssigned`、`RereviewStarted`、`RereviewCompleted`、`ReviewCaseClosed`）文件沒有最低必要欄位：規格只斷言 `caseId`，標 `proposed`（`OPEN-QUESTIONS.md` Q-08）。
   - 建構 PR：三個類別改名；`ReviewCaseEscalatedToRereviewEvent`、`InitialReviewFixedEvent` 加上述欄位與取得方法；其他四個事件加 `caseId` 的取得方法。
5. **盲審與讀過初審的人（S-5）。**
   - 提交複審、複審結案的輸出不得有 `finalScore` 與初審分數（D-033、D-053 第 2 點），規格以 `absent` 斷言。
   - 讀過完整初審的人不得受派（D-055 第 5 點）延後到讀取遮罩立法：範例做不出「讀過、之後才受派」的狀態。`REREVIEWER_SAME_AS_REVIEWER`（D-017）納入。
6. **品質線與權重取自專案目前的版本（S-6）。** 不立規則，併入 D-068 第 4 點，等專案版本管理立法時一起決定（案件要不要記專案版本）。
7. **輸入。** 七支 use case 的輸入照規格的名稱攤平（D-066 M-1-2）。保存複審草稿的輸入沒有分數：分數在提交時由系統依評分表計算，與初審相同。
8. **一開始是紅的範例。** 照 D-066 第 5 點，本裁決的修法 PR 把紅的範例加進 `known-test-failures.txt`，由建構 PR 移除。
9. **順序。** 本裁決、規格、`api-spec.md`、`domain-events.md`、`law/coverage.txt`、`known-test-failures.txt` 在同一個修法 PR；之後是建構 PR。修法 PR 不夾帶程式（P4）。

### Relationship / Evidence

- **起因**：D-066～D-068 立法了抽選到初審提交；負責人 2026-11-22 同意下一個切片是送複審到結案。
- **草案與查證**：`docs/harness/19-rereview-slice-draft.md`（main = `b351b03` 的程式現況、權威文件、選項與理由；含事件類別與稽核的查證）。
- **D-053**：第 3 點修改其第 5 點的一個代碼。
- **D-066**：第 4 點照其第 2 點（事件欄位、`detail` 逐字不變）；第 7 點照其 M-1-2（攤平輸入）。
- **D-068**：第 6 點併入其第 4 點。
- **不在本裁決**：`domain-events.md` §7.1、§7.2 的 `ReviewDraftSaved`、`ReviewSubmissionSubmitted` 寫的是提交（不分階段）的事件，程式在複審沒有發出；規格的提交複審範例用 `emits_include`，不斷言完整的事件清單。提交複審沒有必答題檢查（初審有，D-067）。兩者等複審的後續題裁決。

### Mapping

- `specs/review-case/`（`RC-T-04`～`RC-T-09`、`RC-G-04`、`RC-FIX-*`、`RC-SND-*`、`RC-ARR-*`、`RC-STR-*`、`RC-RDR-*`、`RC-SRR-*`、`RC-CLR-*`、`OPEN-QUESTIONS.md` Q-08）、`specs/review-submission/`（`RS-T-03`、`RS-T-04`）
- `docs/03-contracts/api-spec.md` §4.2、D-034 複審獨立 Close Command 對齊
- `docs/02-ddd/domain-events.md` §6.5、§6.12
- `law/coverage.txt`、`services/quality-inspection-service/known-test-failures.txt`
- 後續：建構 PR

---

## D-070 — 四個複審事件的最低必要欄位（Q-08）

### Status

`accepted`（2026-11-22，負責人對 `docs/harness/20-q08-rereview-event-fields-draft.md` 的 E-1～E-4（含 E-3-2）全部照建議裁決）

### Decision

1. **`RereviewerAssigned`（E-1）**：`caseId`、`rereviewerId`、`dueAt`。名稱用 `rereviewerId`，與指派的輸入、`CaseSummary` 一致。改派也發這個事件、傳入同樣的三個欄位；改派要不要另帶 `reassignment`，等改派立法。
2. **`RereviewStarted`（E-2）**：`caseId`、`submissionId`、`rereviewerId`，照 `InitialReviewStarted`（D-067）。
3. **`RereviewCompleted`（E-3）**：`caseId`、`submissionId`、`rereviewerId`、`rereviewScore`、`finalScore`。`finalScore` 依 D-012／D-020 加權；它與 `rereviewScore`、權重可以反推初審分數，靠既有的稽核遮罩保護（持有 `REREVIEWER` 的人拿不到 `detail`），與 `domain-events.md` §14 一致。複審醫師的命令輸出仍不得有 `finalScore`（D-033、`RC-SRR-S4`）。
   - 規格以範例斷言加權（E-3-2）：RANGE 題目的專案，初審 5 分、手工送複審、複審 15 分，權重預設 0.50／0.50，`finalScore` = 10.00。`deferred_behaviors` 與 `not_covered` 的「`finalScore` 加權沒有範例」刪除。
4. **`ReviewCaseClosed`（E-4，複審路徑）**：`caseId`、`submissionId`（結案時固定的複審提交，D-053 第 3 點）。不加結案路徑欄位；兩條結案路徑要不要合成一個類別，等不經複審結案立法。
5. **作法**：照 D-066 第 2 點與 D-069 第 4 點，事件類別以取得方法提供欄位，`action` 與 `detail` 逐字不變，稽核紀錄不變。
6. **一開始是紅的範例**：照 D-066 第 5 點列進 `known-test-failures.txt`，由建構 PR 移除。
7. **順序**：本裁決、`domain-events.md`、規格、`known-test-failures.txt` 在同一個修法 PR；之後是建構 PR（四個事件類別加欄位，發出者與改派傳入）。修法 PR 不夾帶程式（P4）。

### Relationship / Evidence

- **起因**：D-069 第 4 點把四個事件的欄位列為 `proposed`（`specs/review-case/OPEN-QUESTIONS.md` Q-08）。
- **草案與查證**：`docs/harness/20-q08-rereview-event-fields-draft.md`（main = `9766a59`；含稽核讀取遮罩的查證：`GetCaseLifecycleUseCase`、`ListAuditTrailsUseCase`）。
- **不在本裁決**：稽核的 `detail` 帶初審分數，卻不算 D-055 第 5 點的「讀過完整初審」，不留下讀取者紀錄（草案第七節）；另案處理。D-069 留下的兩件（複審不發 `ReviewDraftSaved`、`ReviewSubmissionSubmitted`；提交複審沒有必答題檢查）也不在本裁決。

### Mapping

- `docs/02-ddd/domain-events.md` §6.6～§6.9
- `specs/review-case/`（`RC-ARR-S2`、`RC-STR-S3`、`RC-SRR-S3`、`RC-CLR-S2` 改為 `decided`；fixture `weighted_rereview_answered`；`OPEN-QUESTIONS.md` 刪除 Q-08）
- `services/quality-inspection-service/known-test-failures.txt`
- 後續：建構 PR

---

## D-071 — 稽核的 `detail` 依 D-055 第 6 點遮罩

### Status

`accepted`（2026-11-22，負責人對 `docs/harness/21-audit-detail-initial-reader-draft.md` 的 A-1～A-3 全部照建議裁決）

### Decision

1. **帶分數的 action**：`ReviewCase` 的稽核紀錄中，下列 action 的 `detail` 帶有初審分數或可反推的值：`INITIAL_REVIEW_COMPLETED`（`totalScore`、`qualityThreshold`）、`CASE_ESCALATED_TO_REREVIEW`（修正初審路徑的 `score`、`threshold`）、`REREVIEW_SUBMITTED`、`REREVIEW_REVISED`（`rereviewScore`、`finalScore`）、`CASE_CLOSED_WITHOUT_REREVIEW`（`finalScore`）。之後新增會帶分數的 action 必須加進這份清單，並以測試檢查。
2. **遮罩（A-1 選 B）**：`GET /review-cases/{caseId}/lifecycle` 與 `GET /audit-trails` 是 D-055 第 6 點所說的出口，套用遮罩，不記錄讀取者。只要符合下列任一條件，帶分數的那一列 `detail` 輸出 `null`：
   - 案件**目前**的狀態不是 `REREVIEW_IN_PROGRESS`、`CLOSED`、`CANCELLED`。判斷看的是讀取當下，不是事件發生時。
   - 讀者是該案目前的複審醫師，或出現在該案的複審指派歷史中。這條看使用者，不看當下持有的角色。
   - 該案的複審指派歷史不完整。

   三個條件都不成立時照常輸出。其他 action 的 `detail` 不受影響。讀取不寫入初審讀取者紀錄，也不遞增案件版本。在指派之前要看分數，從案件詳情讀（會留下紀錄）。
3. **粒度（A-2 選 A）**：遮罩時整個 `detail` 輸出 `null`，不只拿掉分數鍵，也不加 `maskedFields`。
4. **沿用的規則**：持有 `REREVIEWER` 的人（不論同時持有哪些角色），在兩個出口都拿不到任何 `detail`（D-033）。
5. **`SYSTEM_ADMIN`（A-3）**：在 `/audit-trails` 也拿不到任何 `detail`，與生命週期查詢一致，依 D-033 與 api-spec 15.2 的「只看 metadata」。
6. **規格的輸入與輸出**：`ListAuditTrails` 的輸入改成平的參數（`aggregateType`、`aggregateId`、`hospitalId`、`eventName`、`from`、`to`、`page`、`size`），照 D-069 的作法。`GetCaseLifecycle` 的輸出以 `entries` 包住清單，因為範例的路徑不能選取最外層的清單。HTTP 回應的格式不變，由 controller 展開。
7. **一開始是紅的範例**：照 D-066 第 5 點列進 `known-test-failures.txt`，由建構 PR 移除。
8. **順序**：本裁決、api-spec、規格、`law/coverage.txt`（`application/audit/` 改成 `legislated`）、`known-test-failures.txt` 在同一個修法 PR，之後才是建構 PR。修法 PR 不夾帶程式（P4）。

### Relationship / Evidence

- **起因**：D-070 草稿第七節。`GetCaseLifecycleUseCase` 與 `ListAuditTrailsUseCase` 會把帶分數的 `detail` 交給 `HOSPITAL_MANAGER`、`AUDITOR`、`REVIEWER`，卻不留下讀取者紀錄。讀者若之後才取得 `REREVIEWER` 角色並受派，就繞過了 D-055 第 5 點。
- **草案與查證**：`docs/harness/21-audit-detail-initial-reader-draft.md`（main = `956bfe3`）。
- 補足 D-055 第 6 點最後一項（「之後新增任何會輸出逐案初審分數或可反推值的出口，必須擇一套用」）。這兩個出口在 D-055 之前就已存在，當時沒有列入。
- **不在本裁決**：D-069 留下的兩件（複審不發 `ReviewDraftSaved`、`ReviewSubmissionSubmitted`；提交複審沒有必答題檢查）；生命週期查詢找不到案件時的行為（現在回空清單）。

### Mapping

- `docs/03-contracts/api-spec.md` §14.1、§14.2
- `specs/review-case/`（`GetCaseLifecycle`：`RC-LCY-01`～`RC-LCY-04`；`ListAuditTrails`：`RC-AUD-01`～`RC-AUD-03`；output type `AuditEntry`；actor `rr1_as_auditor_h1`）
- `law/coverage.txt`：`application/audit/` → `legislated specs/review-case/`
- `services/quality-inspection-service/known-test-failures.txt`
- 後續：建構 PR

---

## D-072 — 頒布憲法草案第一條：日期時間的表示

### Status

`accepted`（2026-11-22，負責人對 `docs/harness/22-constitution-datetime-draft.md` 的 T-1～T-5 全部照建議裁決）

### Decision

1. **憲法草案（T-2）**：在本檔「4. 決策清單」之前新增「憲法草案」一節。該節位階高於所有個案裁決，後續裁決不得牴觸，要牴觸必須先修改條文。該節預定提升為獨立的憲法文件。
2. **第一條（T-1 選 A）**：條文見「憲法草案」第一條。輸出一律是 UTC `Z`，不帶時區的輸入一律拒絕。
3. **`dueAt` 的意思**：負責人確認，需求中的 `dueAt` 是一個確切的時刻，不是日期。所以它適用第一條第 1～3 點，不適用第 4 點。
4. **違憲清單（T-3 選 A）**：下列是頒布時已知的違憲處。修正之前暫時容許，但不得擴大；新寫的程式與規格必須合憲；每修正一處，就在本條註明修正的 PR。建議依下列順序修正，各項的細節由各自的裁決或建構 PR 決定：
   1. 稽核 `detail`：`ASSIGNED`（`ReviewCaseAssignedEvent`）、`REASSIGNED`（`ReviewCaseReassignedEvent`）的 `dueAt` 以 `LocalDateTime.toString()` 寫入，不帶時區，秒數是 0 時還會省略。
   2. HTTP 的輸入：指派、改派初審醫師與複審醫師的 `dueAt` 接受不帶時區的值。修正前要先確認前端送出的格式。
   3. HTTP 的輸出：案件列表、詳情、指派畫面的 view，以及匯出的 `closedAt`，時間以 `LocalDateTime` 輸出，不帶時區。
   4. domain 與 persistence：`ReviewCase` 的 `dueAt`、`assignedAt`、`closedAt`、`cancelledAt`、`rereviewerDueAt`、`rereviewerAssignedAt` 是 `LocalDateTime`。這六個值代表台北的牆上時刻，改成 `Instant` 時以 `Asia/Taipei` 換算。正式資料庫還沒有資料（D-045）。
   5. `specs/spec-profile.yaml` 的 `local_time_zone`：用來解讀不帶時區的時間。改成只用於第一條第 3、4 點的業務換算。
   6. 文件：`domain-events.md` 的時間範例帶 `+08:00`，改成 UTC `Z`。`api-spec.md` 其他章節的時間範例也一樣，隨相關的 PR 修改。
5. **稽核 `detail`（T-4）**：為了合憲而修改 `detail` 的時間表示，不受 D-066 第 2 點、D-069 第 4 點「`detail` 逐字不變」的限制；其他內容仍然逐字不變。已寫入的稽核紀錄只增不改，不補改，同一種 action 會有新舊兩種格式並存。
6. **D-071 的建構 PR（T-5 選 A）**：
   - 一併修正違憲清單第 1 項的 `ASSIGNED`：`dueAt` 以 `Asia/Taipei` 換成時間點，輸出 UTC，例如 `"dueAt":"2026-11-26T23:59:59Z"`。
   - D-071 規格的兩個範例已經是這個值，不用修改。
   - `REASSIGNED` 屬於改派，還沒有立法，留在清單上。
7. **本次的修改**：只改文件，包括本檔、`api-spec.md` §3.3、`api-spec.md` 14.1，以及 `docs/harness/22`。程式不動（P4）。

### Relationship / Evidence

- **起因**：D-071 建構 PR 的兩個範例，預期 `ASSIGNED` 的 `detail` 帶 `Z`，程式寫出的不帶時區。查證後發現，專案沒有全專案層級的時間規定。`api-spec.md` §3.3 只寫「ISO-8601」，`spec-profile.yaml` 的 `local_time_zone` 反而容許不帶時區的時間。
- **草案與查證**：`docs/harness/22-constitution-datetime-draft.md`（main = `ee21979`）。共有 42 個檔案使用 `LocalDateTime`，沒有任何檔案使用 `OffsetDateTime` 或 `ZonedDateTime`。
- **與既有裁決的關係**：
  - D-037、D-054、D-057 的 UTC 時間點已經合憲。
  - D-066、D-069 的「`detail` 不變」由第 5 點加上例外。
- **還沒有查證的**：前端送出 `dueAt` 的格式（違憲清單第 2 項）。

### Mapping

- `docs/01-requirements/decision-log.md`「憲法草案」第一條
- `docs/03-contracts/api-spec.md` §3.3（改成引用第一條）、14.1（新舊格式並存）
- 後續：D-071 建構 PR（違憲清單第 1 項的 `ASSIGNED`）；違憲清單其餘各項

---

## D-073 — 違憲清單第 2 項：HTTP 收進來的 `dueAt` 必須帶時區

### Status

`accepted`（2026-11-22，負責人對 `docs/harness/23-dueat-input-timezone-draft.md` 的 I-1～I-5 全部照建議裁決）

### Decision

1. **範圍**：指派與改派初審醫師、複審醫師的四個端點（`assign-reviewer`、`reassign-reviewer`、`assign-rereviewer`、`reassign-rereviewer`），請求本文中的 `dueAt`。
2. **後端（I-2 選 A）**：四個 request DTO 的 `dueAt` 改成帶時區的型別（`OffsetDateTime`）。controller 以 `Asia/Taipei` 換成牆上時刻（`LocalDateTime`）再交給 use case，use case 的簽名不變，因此 `specs/review-case/` 不用改。這個換算的位置依憲法第一條第 3 點寫明於此；等違憲清單第 4 項把 domain 改成 `Instant` 時，再一起移除。
3. **拒絕（I-3）**：請求本文中的時間不帶時區、無法讀成時間點時，回 400 `VALIDATION_ERROR`，外殼依 `specs/http-common.yaml`。其他無法讀取的請求本文怎麼處理，本裁決不決定，維持現狀。`VALIDATION_ERROR` 加進 `http-common.yaml` 的 `transport_codes`，因為這個拒絕發生在進入 use case 之前。
4. **前端（I-1 選 A）**：指派頁面把 `datetime-local` 的牆上時刻當成台北時間，送出時加上 `+08:00`，例如 `"2026-11-26T23:59:00+08:00"`；不依賴瀏覽器的時區。前端必須與後端在同一個建構 PR 修改，否則指派會失敗。
5. **未立法的範圍（I-4）**：`ReviewCaseController`、四個 DTO，以及改派的兩個 use case 都是 `grandfathered`（D-060）。依負責人裁決，本項在暫准範圍內照憲法第一條實作。本項只改輸入格式，不改業務規則；改派的業務規則等改派立法時處理。
6. **前端顯示（I-5）**：不在本裁決，屬於違憲清單第 3 項。
7. **可執行性**：HTTP 契約只比對回應形狀，不涵蓋請求端（`specs/README.md` 第七節第 8 點）；use case 範例也看不到 JSON 的讀取。因此第 3 點目前沒有規格範例，由建構 PR 的 API 測試保證（含「不帶時區的值回 400 `VALIDATION_ERROR`」）。要讓規格能表達請求端，屬於另一個題目。
8. **違憲清單的註記**：D-072 第 4 點第 1 項的 `ASSIGNED` 已由 PR #134 修正（`REASSIGNED` 仍在清單上）；第 2 項由本裁決的建構 PR 修正。D-072 的條文不改，以本點為註記。
9. **順序**：本裁決、`http-common.yaml`、`api-spec.md`、草稿在同一個修法 PR；之後是前後端一起改的建構 PR。修法 PR 不夾帶程式（P4）。

### Relationship / Evidence

- **依據**：憲法草案第一條第 2、3 點；D-072 第 3 點（`dueAt` 是確切的時刻）、第 4 點第 2 項。
- **草案與查證**：`docs/harness/23-dueat-input-timezone-draft.md`（main = `f94254a`）。前端的 `normalizeDueAtInput` 只補秒數，送出不帶時區的值；`GlobalExceptionHandler` 沒有處理 `HttpMessageNotReadableException`。
- **與草案不同**：草案 I-3 寫「在 `http-common.yaml` 補規則與範例」。查證後發現 HTTP 契約不涵蓋請求端，只能補 `transport_codes`，所以改由第 7 點處理。
- **還沒有查證的**：Jackson 遇到不帶時區的字串時丟出的確切例外；前端測試與 demo 資料是否依賴不帶時區的格式。

### Mapping

- `specs/http-common.yaml`（`transport_codes` 加 `VALIDATION_ERROR`）
- `docs/03-contracts/api-spec.md` §10.3、§10.5（`dueAt` 必須帶時區）
- 後續：建構 PR（四個 DTO、`ReviewCaseController`、`GlobalExceptionHandler`、前端指派頁面、API 測試）

---

## D-074 — 規格格式 v2.1：請求端的範例

### Status

`accepted`（2026-11-22，負責人對 `docs/harness/24-request-side-examples-draft.md` 的 R-1～R-8 全部照建議裁決，並同意第 7 點新增的院區覆寫檢查）

### Decision

1. **範圍（R-1 選 A）**：請求端的範例只寫 use case 範例看不到的行為：
   - 請求本文的讀取（格式、型別、時區）；
   - 認證；
   - 錯誤代碼對到的 HTTP 狀態碼與外殼。

   業務規則仍只寫在 use case 範例，同一條規則不在兩層重複。
2. **寫法（R-2 選 A）**：寫在同一份 `examples.yaml`，`when` 新增 `http` 步驟（`method`、`path`、`body`、`body_raw`、`query`）。`given` 沿用 fixture。目錄有 `http.yaml` 時，`method` 與 `path` 必須是其中的端點。
3. **請求本文（R-3）**：
   - `body` 照常檢查，包括 D-065 第 5 點「時間要帶時區」；
   - `body_raw` 原封不動送出，不受該條約束，也不檢查內容，只能用在被拒絕的範例，或沒有外殼的回應；
   - `body` 與 `body_raw` 擇一。
4. **`then`（R-4）**：
   - 寫法沿用 use case 範例。`code` 必須在本目錄的 `error_codes` 或 `http-common.yaml` 的 `transport_codes`。
   - 狀態碼不寫，由執行器依 `http-common.yaml` 推得並檢查。
   - 沒有外殼的回應寫成 `then: { status, body: empty }`，只能與 `body_raw` 一起用。
5. **操作者（R-5）**：
   - 執行器依操作者產生 `api-key`（JWT）。角色經 `spec-profile.yaml` 新增的 `role_claims` 轉換。
   - 查證：程式以 `DomainRole.valueOf(role_name.toUpperCase())` 轉換，五個角色一對一；`user_role` 是清單，可以表示多個角色。
   - 新增 `as: anonymous`，只能用在 `http` 步驟。
6. **版本與 `spec_lint`（R-6）**：
   - 版本是格式 v2.1，檔案仍是 `spec_version: 2`，說明在 `specs/README.md` 第十一節。
   - `given`、`observe`、fixture 不允許 `http` 步驟。
   - `http` 步驟納入「情境相同的範例」的比較。
7. **院區覆寫（查證後新增，負責人同意）**：
   - `TzJwtParser` 在 `quality-inspection.hospital-id`（環境變數 `QUALITY_INSPECTION_HOSPITAL_ID`）有值時，會忽略 JWT 的院區。
   - 執行器在跑 `http` 範例之前必須確認這個設定是空的；有值就停下來（執行器的問題，不是範例失敗），不讓操作者的院區被悄悄換掉。
   - 查證時本機與 CI 都沒有設定。
8. **執行器（R-7）**：
   - `AcceptanceExamplesTest` 加上 MockMvc，`http` 步驟以 MockMvc 送出。
   - 查證：
     - 加上 MockMvc 之後，現有 174 個範例的名稱與結果不變，執行時間在量測誤差內（約 3.7～4.0 秒）。
     - 這個測試本來就有獨立的 Spring context，不會多建一個。
   - 事件沿用同步擷取：回應不是 2xx 就算被拒絕，被拒絕時不得有事件（D-065 第 7 點）。
   - 以 MockMvc 實測：
     - 不帶時區回 400，沒有事件；
     - 成功回 200，有 `ReviewCaseAssigned`；
     - 業務規則拒絕回 422，沒有事件。
9. **順序（比照 D-065）**：
   1. 修法 PR 一：本裁決、`specs/README.md` 第十一節、`spec_lint` 與它的測試、`spec-profile.yaml` 的 `role_claims`。這個 PR 合併之後、修法 PR 二合併之前，`specs/` 不得出現 `http` 步驟。
   2. 修法 PR 二：執行器與它的測試，以及 `specs/review-case/` 的第一批範例（D-073 的四個端點不帶時區回 `VALIDATION_ERROR`、其他讀不進來的本文維持現狀）。範例應該直接是綠的。
   3. 建構 PR：依 R-8 刪除 `DueAtTimeZoneApiTest` 中與範例重複的部分；換算結果要看資料庫，這一部分保留。
10. **D-072 違憲清單的註記**：第 2 項已由 PR #136 修正（D-073 的建構 PR）。D-072 的條文不改，以本點為註記。

### Relationship / Evidence

- **起因**：D-073 第 7 點。「不帶時區回 400」沒有可以執行的規格，由不在律法清冊的 JUnit 測試保證，而且 `given` 是手工存 entity。
- **草案與查證**：`docs/harness/24-request-side-examples-draft.md`（main = `04bbdb0`），第十二節是三項查證的紀錄。
- **與既有裁決的關係**：
  - 延伸 D-065（格式 v2.0）與 D-061（HTTP 契約）。HTTP 契約仍只比對回應形狀；`http` 步驟的回應也會被它觀察到。
  - `role_claims` 依 D-064，專案的部分放在設定檔。

### Mapping

- `specs/README.md` 第十一節；`specs/spec-profile.yaml` 的 `role_claims`
- `harness-core/spec_lint.py`（`http` 步驟、`body_raw`、沒有外殼的 `then`、`transport_codes`、`role_claims`），`harness-core/tests/test_spec_lint.py`（`SpecLintHttpStepTest`）
- `docs/harness/25-topic-backlog.md`（題目清單）
- 後續：修法 PR 二（執行器與範例）、建構 PR

---

## D-075 — 違憲清單第 3～6 項：時間改成時間點（`Instant`）

### Status

`accepted`（2026-11-23，負責人對 `docs/harness/26-datetime-instant-draft.md` 的 N-1～N-8 全部照建議裁決；並說明目前沒有正式環境，也沒有需要保留資料的環境）

### Decision

1. **範圍與順序（N-1 選 A）**：違憲清單第 3 項（HTTP 的輸出）與第 4 項（domain 與 persistence）一起做，從 domain 改起。domain、persistence、use case、view、匯出的時間全部改成 `Instant`，HTTP 輸出因此是 UTC `Z`。D-073 第 2 點放在 controller 的換算（以 `Asia/Taipei` 換成牆上時刻）一併移除：DTO 的 `OffsetDateTime` 直接換成 `Instant` 交給 use case。
2. **補充違憲清單（N-2 選 A）**：D-072 第 4 點第 4 項漏列 `ReviewSubmission` 的 `createdAt`、`submittedAt`、`updatedAt`。這三個值同樣是 `LocalDateTime`，也以不帶時區的格式輸出（`submittedAt`、`initialSubmittedAt`）。補進清單，這次一起改。
3. **更正 D-072 第 4 點第 4 項的說法**：
   - 該項寫「這六個值代表台北的牆上時刻」。查證後只有 `dueAt`、`rereviewerDueAt` 是（由 controller 以 `Asia/Taipei` 換算）。
   - `assignedAt`、`rereviewerAssignedAt`、`closedAt`、`cancelledAt`，以及第 2 點的三個值，是 `LocalDateTime.now(clock)`，而時鐘是 `Clock.systemDefaultZone()`，所以是伺服器 JVM 時區的牆上時刻。
   - D-072 的條文不改，以本點為更正。
4. **既有資料與時鐘（N-3）**：
   - 不轉換既有資料，不新增 migration。欄位型別（`timestamp`）不改，`hibernate.jdbc.time_zone: UTC` 不改；改成 `Instant` 之後，同一欄存的是 UTC。
   - 負責人說明：目前沒有正式環境，也沒有需要保留資料的環境。本機與 demo 的資料庫重建。
   - 時鐘改成 `Clock.systemUTC()`。「現在」一律以 `Instant.now(clock)` 取得。
5. **前端顯示（N-4 選 A；D-073 第 6 點留下的題目）**：
   - 畫面上的時間固定以 `Asia/Taipei` 顯示，輸入框也以台北時間填入；送出時照 D-073 第 4 點加上 `+08:00`。不依賴瀏覽器的時區。
   - 換算的位置（憲法第一條第 3 點）：前端一個共用的函式，所有時間的顯示與輸入框都經過它。
   - 報表匯出頁的 `createdAt` 原本寫「以使用者瀏覽器的本地時間顯示」，一併改成固定 `Asia/Taipei`。
   - 前端必須與後端在同一個建構 PR 修改，否則畫面上的時間會差 8 小時。
6. **匯出的 `closedAt`（N-5 選 A）**：
   - `POST /reports/export` 回應的 `closedAt` 改成 `Instant`，輸出 UTC `Z`，與同一列的 `createdAt` 一致。
   - CSV 由前端產生：`closedAt` 與 `createdAt` 一樣寫入 ISO-8601 UTC，欄位標題從「結案時間（伺服器時間）」改成「結案時間」。
7. **`local_time_zone` 與執行器（N-6 選 A；違憲清單第 5 項）**：建構 PR 合併之後，另開修法 PR 收緊：
   - 執行器移除替不帶時區的時間所做的兩處換算（輸入的 `SpringUseCaseInvoker.localTime`、輸出的 `ExampleRunner.instantOf`）；程式輸出不帶時區的時間時，範例直接失敗。
   - `local_time_zone` 只用來決定範例時鐘的時區，`specs/README.md` 第九、十節照改。
   - 順序必須在建構 PR 之後，否則現有範例會全部失敗。
8. **文件（N-7；違憲清單第 6 項）**：
   - `domain-events.md`、`api-spec.md`、`docs/05-ui/` 的事件與回應範例改成 UTC `Z`，換算成同一個時刻。
   - 請求的範例保留 `+08:00`：輸入接受任何位移（第一條第 2 點），前端依 D-073 以台北時間送出。
   - `ui-page-spec-ui017` 依第 5、6 點修改 `createdAt`、`closedAt` 的呈現。
9. **未立法的範圍與 `REASSIGNED`（N-8）**：
   - 改派、修正、不經複審結案、取消、退回都是 `grandfathered`（D-060）。依負責人裁決，在暫准範圍內照憲法第一條實作。只改時間的型別與格式，不改業務規則。
   - `ReviewCaseReassignedEvent` 的 `dueAt` 改成 `Instant` 之後，稽核 `detail` 的 `dueAt` 是 UTC `Z`，違憲清單第 1 項的 `REASSIGNED` 一併修正（D-072 第 5 點已容許）。
10. **規格**：`specs/` 的時間型別是 `datetime`，範例都已經寫帶時區的值，預期不用修改，建構之後應維持通過。這是推論，建構 PR 驗證；若有範例需要修改，另開修法 PR，不在建構 PR 裡改。
11. **順序**：
    1. 修法 PR 一：本裁決、文件範例、`docs/harness/26` 標為已裁決、更新題目清單。程式不動（P4）。
    2. 建構 PR：後端與前端一起改。
    3. 修法 PR 二：第 7 點的收緊。
12. **違憲清單的註記**：建構 PR 合併後，D-072 第 4 點第 1 項的 `REASSIGNED`、第 3 項、第 4 項（含第 2 點補充的三個值）、第 6 項修正完成；第 5 項由修法 PR 二完成。D-072 的條文不改，以本點為註記，PR 編號於合併後補記在題目清單。

### Relationship / Evidence

- **依據**：憲法草案第一條；D-072 第 4 點的違憲清單；D-073 第 2、6 點。
- **草案與查證**：`docs/harness/26-datetime-instant-draft.md`（main = `edb7f61`）。`src/main` 有 39 個檔案使用 `LocalDateTime`；時鐘是 `Clock.systemDefaultZone()`；前端把時間當成字串顯示（取前 16 個字元），沒有換算時區；匯出是 JSON 回應，CSV 由前端產生。
- **與草案不同**：草案 N-5 寫「匯出檔的格式還沒有查證」。查證後 CSV 由前端產生（`ui-page-spec-ui017` §5.2），所以第 6 點多了 CSV 的欄位標題；報表匯出頁 `createdAt` 的顯示方式併入第 5 點。
- **與既有裁決的關係**：
  - 更正並補充 D-072 第 4 點第 4 項（第 2、3 點）。
  - 取代 D-073 第 2 點中「controller 換成牆上時刻、use case 的簽名不變」的做法；D-073 其餘各點不變。
  - D-045（正式資料庫沒有資料）是第 4 點不轉換資料的前提。
- **還沒有查證的**：`Instant` 經 Jackson 輸出時的小數位數；demo 資料與前端測試是否依賴不帶時區的格式。

### Mapping

- `docs/02-ddd/domain-events.md`、`docs/03-contracts/api-spec.md`（§3.3 與各回應範例）、`docs/05-ui/` 六份頁面規格
- `docs/harness/26-datetime-instant-draft.md`、`docs/harness/25-topic-backlog.md`
- 後續：建構 PR（`domain/reviewcase/`、`application/reviewcase/`、`infrastructure/persistence/`、`interfaces/rest/`、`reporting/`、`SystemClockConfig`、前端的時間顯示與 CSV）；修法 PR 二（`acceptance/`、`specs/README.md`、`specs/spec-profile.yaml` 的註解）

---

## D-076 — 複審的提交事件與必答題檢查（D-069 留下的兩件）

### Status

`accepted`（2026-11-23，負責人對 `docs/harness/27-rereview-submission-events-draft.md` 的 V-1～V-5 全部照建議裁決）

### Decision

1. **保存複審草稿發 `ReviewDraftSaved`（V-1 選 A）**：
   - 與初審一致，照 `domain-events.md` §7.1「某一審查階段」的字面。欄位是 `submissionId`、`caseId`。
   - 稽核 `detail` 的格式不變（`{"caseId":"…","totalScore":…}`）；複審草稿沒有有意義的分數（D-069 第 7 點），`totalScore` 寫 `null`，不寫舊值或 0。
2. **提交複審發 `ReviewSubmissionSubmitted`（V-2 選 A）**：
   - 提交複審發兩個事件：`ReviewSubmissionSubmitted` 與 `RereviewCompleted`，與提交初審（`ReviewSubmissionSubmitted` 與 `InitialReviewCompleted`）對稱。
   - 事件補上 §7.2 要求的 `stage`（`INITIAL`／`REREVIEW`），初審一併補。稽核的 `action`、`detail` 逐字不變（D-066 第 2 點）。
   - 規格把 `SubmitRereview` 的事件清單寫完整；D-069 留下的 `not_covered` 項目移除。
3. **`ReviewSubmission` 的稽核紀錄沒有遮罩（V-3 選 A）**：
   - 查證時發現：`DRAFT_SAVED`、`SUBMITTED` 的 `detail` 帶 `totalScore`，`entityType` 是 `ReviewSubmission`，不在 D-071 的遮罩範圍（D-071 只列 `ReviewCase` 的 action）。
   - 另開一題，排在本題之後：先查證兩個查詢出口會不會回傳這些紀錄，再決定要不要擴大遮罩。本題不擴大遮罩。
   - 第 1、2 點實作之後，複審也會寫入這兩種紀錄，`SUBMITTED` 帶複審的分數。負責人知悉並同意先照本裁決進行。
4. **提交複審的必答題檢查（V-4 選 A）**：
   - 評分表有 `ALWAYS_REQUIRED` 的題目沒有作答時，回 `REQUIRED_ITEMS_NOT_ANSWERED`（422，`rule_violation`），與初審（D-067）相同。
   - 檢查的是這次提交採用的答案：輸入有 `answers` 就看它（包括空的清單），沒有帶就看草稿。
   - 順序在狀態、指派、提交歸屬的檢查之後，計分之前。
5. **不在本裁決（V-5）**：
   - `CONDITIONAL` 的必答規則：初審與複審都沒有檢查，屬於評分表規則的題目。
   - 修正已提交的初審與複審（`ReviseInitialReview`、`ReviseRereview`）還沒有立法；它們發不發這兩個事件、有沒有必答題檢查，等修正立法時處理。
6. **一開始是紅的範例**：照 D-066 第 5 點，本裁決的修法 PR 把紅的範例加進 `known-test-failures.txt`，由建構 PR 移除。
7. **順序**：本裁決、規格、`domain-events.md`、`api-spec.md`、`known-test-failures.txt` 在同一個修法 PR；之後是建構 PR。修法 PR 不夾帶程式（P4）。

### Relationship / Evidence

- **起因**：D-069「不在本裁決」留下的兩件；題目清單的下一題。
- **草案與查證**：`docs/harness/27-rereview-submission-events-draft.md`（main = `3411657`）。程式現況：保存複審草稿不發事件；提交複審只發 `RereviewCompleted`，沒有必答題檢查；兩個事件類別都沒有 `stage`。
- **與既有裁決的關係**：
  - 補完 D-069（複審切片）；必答題檢查比照 D-067。
  - 第 2 點照 D-066 第 2 點（`detail` 逐字不變）。
  - 第 3 點是 D-071 的後續題，D-071 的條文不改。
- **還沒有查證的**：`ListAuditTrails` 與 `GetCaseLifecycle` 會不會回傳 `ReviewSubmission` 的紀錄；D-071 當時是刻意不納入還是漏掉。

### Mapping

- `specs/review-case/usecases.yaml`（`RC-SUB-S5`、`RC-RDR-S2`、`RC-SRR-09`、`RC-SRR-S5`，`SaveRereviewDraft` 與 `SubmitRereview` 的 `emits`）、`specs/review-case/examples.yaml`（6 個新範例，移除一項 `not_covered`）
- `docs/02-ddd/domain-events.md` §7.1、§7.2；`docs/03-contracts/api-spec.md` §4.2
- `services/quality-inspection-service/known-test-failures.txt`（5 個）
- `docs/harness/25-topic-backlog.md`（新增「`ReviewSubmission` 稽核紀錄的遮罩」「報表的日期篩選固定以台北解讀」）
- 後續：建構 PR（`SaveRereviewDraftUseCase`、`SubmitRereviewUseCase`、`ReviewDraftSavedEvent`、`ReviewSubmissionSubmittedEvent`）

## D-077 — 報表的日期篩選固定以台北解讀

### Status

`accepted`（2026-11-24，負責人對 `docs/harness/28-report-date-filter-taipei-draft.md` 的 V-1～V-5 全部照建議裁決；V-4 的測試時區用 `UTC`）

### Decision

1. **日期欄位的意義與送出轉換（V-1 選 A）**：
   - 報表匯出頁（UI-017）與儀表板（UI-015）的起日、迄日是 `Asia/Taipei` 的日曆日期（`YYYY-MM-DD`），不依瀏覽器的時區。這是憲法草案第一條第 4 點要求的時區指定。
   - `from` ＝ 起日 00:00 `+08:00`；`to` ＝ 迄日**次日** 00:00 `+08:00`。兩者以 UTC（`Z`）送出，維持 D-057 的含起不含迄，畫面上的迄日含當天。
   - 例：起日 2026-10-01、迄日 2026-10-31 → `from=2026-09-30T16:00:00Z`、`to=2026-10-31T16:00:00Z`。
   - 換算的位置（憲法草案第一條第 3 點）：前端的 `features/reports/report-export/export-date-range.ts`。後端只收時間點，不做日期換算；HTTP 契約不變。
2. **預設區間（V-2）**：「上一個整月」以台北的今天計算。例：瀏覽器在 UTC、時間是 2026-11-30T17:00:00Z（台北已是 2026-12-01 01:00）時，預設區間是 2026-11-01～2026-11-30。
3. **範圍（V-3）**：
   - UI-015 與 UI-017 共用同一個換算。
   - CSV 檔名的日期是畫面上的台北日期，檔名格式不變。
   - 後端不改；`reporting/` 與 `ReportController.java` 在 `law/coverage.txt` 維持 `grandfathered`。
   - 建構 PR 一併修正 `report-export.service.ts` 中 `closedAt` 過時的註解（D-075 之後是 `Instant`）。
4. **測試（V-4）**：
   - 單元測試的預期值寫死 UTC 字串，不再以瀏覽器時區的 `new Date(...)` 計算；加上第 2 點的跨月例子，以注入的時鐘固定「今天」。
   - 單元測試與 e2e 在 `UTC` 時區執行（Karma 以 `TZ=UTC`，Playwright 以 `timezoneId: 'UTC'`），使不在 UTC+8 的瀏覽器也被測到。具體作法在建構 PR 決定，以 Windows 與 Linux 的 CI 都能跑為準。
5. **不在本裁決（V-5）**：
   - 後端 `reporting` 的立法。
   - `ReviewSubmission` 稽核紀錄的遮罩（D-076 第 3 點），照題目清單排在本題之後。
   - 其他頁面沒有只有日期的輸入（查證：前端只有這兩頁共四個 `type="date"` 欄位）；指派頁的 `dueAt` 是時刻，已由 D-073 處理。
6. **順序**：本裁決與 UI 文件在同一個修法 PR；之後是建構 PR。修法 PR 不夾帶程式（P4）。

### Relationship / Evidence

- **起因**：題目清單待辦第 1 項；負責人 2026-11-23 決定固定成 `Asia/Taipei`。
- **草案與查證**：`docs/harness/28-report-date-filter-taipei-draft.md`（main = `a18fbb7`）。程式現況：`toExportRange` 與 `previousFullMonth` 以瀏覽器本地時間換算；後端 `from`、`to` 已是 `Instant`，以 `from ≤ createdAt < to` 過濾。
- **與既有裁決的關係**：
  - 補上 D-057 沒有寫的畫面日期時區；D-057 的條文不改。
  - 依憲法草案第一條第 3、4 點；前端以固定 `+08:00` 換算，與 D-073 第 4 點、D-075 第 5 點相同（台北沒有日光節約時間）。
- **還沒有查證的**：無。

### Mapping

- `docs/05-ui/ui-page-spec-ui017報表匯出頁.md` §4、§5 檔名、§8 第 1 項；`docs/05-ui/ui-page-spec-ui015儀表板頁.md` §4、§8 第 1 項
- `docs/harness/25-topic-backlog.md`（本題移到進行中；D-075 修法 PR 二補上 #142；D-076 移到已完成）
- 後續：建構 PR（`export-date-range.ts` 與其單元測試、Karma 與 Playwright 的時區設定、`report-export.service.ts` 的註解）

## D-078 — `ReviewSubmission` 稽核紀錄的遮罩

### Status

`accepted`（2026-11-24，負責人對 `docs/harness/29-review-submission-audit-mask-draft.md` 的 V-1～V-5 全部照建議裁決；V-2 選 A；並要求立法前掃過其他種類的 `detail`）

### Decision

1. **範圍（V-1）**：`ReviewSubmission` 的 `DRAFT_SAVED`、`SUBMITTED` 列為帶分數的紀錄，加進 D-071 第 1 點的清單；初審與複審一律套用（複審的 `DRAFT_SAVED` 是 `null`，一併套用）。`REVISED` 不帶分數，不列。
2. **找到所屬案件（V-2 選 A）**：由提交編號查案件編號，一次查一頁；查不到就遮罩（D-035 fail-closed）。不解析 `detail` 的字串。
3. **遮罩條件（V-3）**：與 RC-LCY-02 相同，以所屬案件判斷；初審與複審的分數都照這個條件。遮罩的方式與 D-071 相同：整個 `detail` 變成 `null`，其他欄位照常。
4. **生命週期（V-4）**：`GetCaseLifecycle` 維持只回傳 `ReviewCase` 的紀錄。本裁決只影響 `ListAuditTrails`。
5. **不在本裁決（V-5）**：
   - `AuditController` 的立法（`grandfathered`）；HTTP 介面不變。
   - 稽核的其他 `entityType`：立法前已掃過全部事件類別，不帶分數（草稿 29 第七節的表）。`CANCELLED`、`RETURNED` 的 `reason` 是自由文字，不屬於遮罩的範圍。
   - 已寫入的紀錄不改；遮罩在讀取時套用。正式資料庫還沒有資料（D-045）。
6. **一開始是紅的範例**：照 D-066 第 5 點加進 `known-test-failures.txt`，由建構 PR 移除。
7. **順序**：本裁決、規格、`known-test-failures.txt` 在同一個修法 PR；之後是建構 PR。修法 PR 不夾帶程式（P4）。

### Relationship / Evidence

- **起因**：D-076 第 3 點另開的一題。
- **草案與查證**：`docs/harness/29-review-submission-audit-mask-draft.md`（main = `2fd49e6`）。
  - `GetCaseLifecycle` 只查 `entityType = ReviewCase`，不會回傳提交紀錄；`ListAuditTrails` 會回傳，`ScoredDetailMask` 只看 `ReviewCase`。
  - 2026-11-24 以暫時的單元測試實測：`AUDITOR`、`HOSPITAL_MANAGER` 讀到 `SUBMITTED`、`DRAFT_SAVED` 的 `totalScore` 沒有遮罩（同一頁的 `ReviewCase` 帶分數紀錄有遮罩）。
  - D-071 判斷是漏掉：草稿 21 只列了專案與評分表不帶分數。
- **與既有裁決的關係**：擴大 D-071 第 1 點的清單，D-071 其他條文不改；遮罩條件沿用 D-055 第 6 點、D-071 第 2 點。

### Mapping

- `specs/review-case/usecases.yaml`（RC-AUD-02 的條件）、`specs/review-case/examples.yaml`（3 個新範例）
- `services/quality-inspection-service/known-test-failures.txt`（2 個）
- `docs/harness/25-topic-backlog.md`（本題移到進行中；D-077 移到已完成）
- 後續：建構 PR（`ScoredDetailMask`、提交編號 → 案件編號的查詢）

## D-079 — 初審草稿的稽核紀錄帶院區

### Status

`accepted`（2026-11-24，負責人表示補院區、已寫入的紀錄不回填，並指示範圍不大就直接開修法 PR；`docs/harness/30-initial-draft-audit-hospital-draft.md` 的 W-1～W-3 照建議，W-3 選 A）

### Decision

1. **補院區（W-1）**：初審保存草稿的 `ReviewDraftSaved` 帶所屬案件的院區，與複審草稿相同。院區人員以 `ListAuditTrails` 讀得到這類紀錄；`detail` 的分數照 D-078 遮罩。
2. **一般規則（W-3 選 A）**：稽核紀錄的院區一律是所屬案件（或專案、批次）的院區，不得是空字串或 `null`；之後新增的事件也適用。本裁決時只有初審草稿不符合（草稿 30 的掃描）。
3. **已寫入的紀錄（W-2）**：不回填。正式資料庫沒有資料（D-045，負責人確認）。
4. **規格**：D-078 的兩個範例（`audit_trails_mask_submission_rows_before_rereview_for_an_auditor`／`_for_a_manager`）恢復檢查 `DRAFT_SAVED`。它們一開始是紅的，照 D-066 第 5 點加進 `known-test-failures.txt`，由建構 PR 移除。
5. **順序**：本裁決、規格、`known-test-failures.txt`、`domain-events.md` 在同一個修法 PR；之後是建構 PR。修法 PR 不夾帶程式（P4）。

### Relationship / Evidence

- **起因**：D-078 建構時發現（草稿 29 的更正、#148）。
- **查證**：`docs/harness/30-initial-draft-audit-hospital-draft.md`（main = `2eb643d`）。`SaveInitialReviewDraftUseCase` 兩處傳 `""`；`src/main/java` 其他 `publish(new …)` 都有院區。
- **與既有裁決的關係**：補足 D-078 第 1 點在初審草稿上的實際效果；D-078 條文不改。

### Mapping

- `specs/review-case/examples.yaml`（2 個範例恢復檢查 `DRAFT_SAVED`）
- `services/quality-inspection-service/known-test-failures.txt`（2 個）
- `docs/02-ddd/domain-events.md`（7.1 的最低必要欄位）
- 後續：建構 PR（`SaveInitialReviewDraftUseCase` 改傳 `reviewCase.getHospitalId()`）

## D-080 — ReviewCase 切片：退回、重開、取消、不經複審結案

### Status

`accepted`（2026-11-24，負責人對 `docs/harness/31-case-return-cancel-close-draft.md` 的 X-1～X-8 全部照建議裁決）

### Decision

1. **可取消的狀態（X-1 選 A）**：除了 `CLOSED`、`CANCELLED` 以外的狀態都可以取消，包括 `RETURNED`、`INITIAL_REVIEW_COMPLETED`、`REREVIEW_IN_PROGRESS`。取消已終止的案件回 409 `CASE_TERMINAL`。取消不處理進行中的提交；案件終止後不得再審、不得 revision（D-006）。
2. **重開的事件（X-2 選 A）**：重開發 `ReviewCaseReopened`（稽核 action `REOPENED`），帶 `caseId`、`reviewerId`、`dueAt`；不再發 `ReviewCaseAssigned`。不帶分數，不列入 D-071 的遮罩清單。
3. **退回後的草稿（X-3 選 A）**：退回時進行中的初審提交維持 `DRAFT`。重開後開始初審，案件已有初審提交且它是 `DRAFT` 時沿用這份提交，不建立新的；作答與評語保留，`InitialReviewStarted` 帶的是原本的 `submissionId`。這一點修改已立法的 `StartInitialReview`（RC-STI-S2 限定為還沒有初審提交時，新增 RC-STI-S4）。
4. **重開前不要求改派（X-4 選 A）**：重開沿用原本的初審醫師與期限；要換人或改期限，重開後以改派處理。`state-machine.md` 第 7 節待確認第 2 點以此結案。
5. **理由（X-5）**：退回與取消的稽核 `detail` 以 JSON 序列化產生，格式維持 `{"reason":"…"}`，理由含引號、反斜線、換行時仍是合法 JSON。use case 拒絕空白的理由（400 `VALIDATION_ERROR`），與 HTTP 的 `@NotBlank` 一致。
6. **授權（X-6）**：退回、重開、取消、不經複審結案都限 `HOSPITAL_MANAGER`，且案件為本院。`decision-log.md` 第 7 節「退回初審的最終授權角色」以此結案。
7. **不經複審結案的事件（X-7 選 A）**：維持獨立的事件 `CaseClosedWithoutRereview`（稽核 action `CASE_CLOSED_WITHOUT_REREVIEW`，`detail` 是 `{"finalScore":…}`，D-071 遮罩），以 action 區分結案路徑；不發 `ReviewCaseClosed`。
8. **錯誤代碼（X-8）**：退回時不是初審中回 409 `CASE_NOT_IN_PROGRESS`；重開時不是 `RETURNED` 回 409 `CASE_NOT_RETURNED`；不經複審結案沿用 `CASE_NOT_INITIAL_REVIEW_COMPLETED`、`INVALID_STATE_TRANSITION`。D-068 第 1 點留給退回立法的 `CASE_NOT_IN_PROGRESS` 以此結案（維持 409）。
9. **事件欄位**：`ReviewCaseReturned`、`ReviewCaseCancelled` 帶 `caseId`、`reason`；`CaseClosedWithoutRereview` 帶 `caseId`。
10. **一開始是紅的範例**：照 D-066 第 5 點加進 `known-test-failures.txt`，由建構 PR 移除。
11. **順序**：本裁決、規格、`law/coverage.txt`、`known-test-failures.txt`、文件在同一個修法 PR；之後是建構 PR。修法 PR 不夾帶程式（P4）。

### Relationship / Evidence

- **起因**：題目清單「還沒立法的 ReviewCase 範圍」。負責人 2026-11-24 同意切成五個切片（C → B → A → D → E，C 與 B 合併為本切片）；共用元件跟著第一個用到它的切片，`ReviewCase.java`、`ReviewSubmission.java` 最後處理。
- **草案與查證**：`docs/harness/31-case-return-cancel-close-draft.md`（main = `4b768bd`）。2026-11-24 以暫時的規格範例實測：重開記成 `ASSIGNED`、理由 `a"b` 寫成 `{"reason":"a"b"}`、退回後重開再開始初審留下兩筆 `DRAFT`（都是 `revisionNo = 1`）。
- **與既有裁決的關係**：沿用 D-006（`CANCELLED` 終止）、D-031／D-054（不經複審結案須初審已固定）、D-071（`CASE_CLOSED_WITHOUT_REREVIEW` 的遮罩）。修改已立法的 `StartInitialReview`（第 3 點）。

### Mapping

- `specs/review-case/usecases.yaml`（四個 use case、`RC-STI-S4`、兩個錯誤代碼）、`model.yaml`（`RC-T-10`～`RC-T-19`，原本的 `deferred_transitions` 移除）、`examples.yaml`（兩個 fixture、16 個範例）
- `law/coverage.txt`（四個 use case、`CloseWithoutRereviewCommand`、三個既有事件；`ReviewCaseReopenedEvent` 由建構 PR 新增，修法 PR 先登記路徑）
- `services/quality-inspection-service/known-test-failures.txt`
- `docs/02-ddd/state-machine.md`（§3.2、§3.5、第 7 節）、`docs/02-ddd/domain-events.md`（§6.9～§6.11、新增 §6.13、§6.14）、`docs/02-ddd/permission-matrix.md`（§6）、`docs/03-contracts/api-spec.md`（§10.7、§10.8、§10.11）
- 後續：建構 PR。除了第 2、3、5、9 點，`CloseWithoutRereviewUseCase.execute` 改收 `caseId`（規格範例以參數名稱呼叫 use case），`CloseWithoutRereviewCommand` 隨之移除

## D-081 — 重開後改派，新醫師開始初審建立新的提交（D-080 第 3 點的更正）

### Status

`accepted`（2026-11-24，負責人裁決：先單獨修，只有同一位醫師才沿用草稿；`docs/harness/32-restart-draft-owner-draft.md` 的 Y-1 照建議）

### Decision

1. **沿用的條件（Y-1）**：開始初審時，案件已有初審提交且它是 `DRAFT`，**而且它的醫師是操作者**，才沿用這份提交（RC-STI-S4 加上醫師條件）。
2. **醫師不同時**：建立一份新的初審提交（同 RC-STI-S2），案件改指新提交；原本的提交維持 `DRAFT`、留在修正歷史，不作廢、不刪除（RC-STI-S5）。這與 D-080 之前的行為相同。
3. **D-080 的其餘點不變**：第 3 點「退回時進行中的初審提交維持 `DRAFT`」、第 4 點「重開不要求改派」照舊。
4. **一開始是紅的範例**：`restarts_with_a_new_draft_after_reopen_and_reassign` 照 D-066 第 5 點加進 `known-test-failures.txt`。它以未立法的改派製造前提，列在 `needs`，所以在切片 A 立法 `ReassignReviewCase` 之前不會執行，由切片 A 的建構 PR 移除。本裁決的建構 PR 另以整合測試驗證「重開後改派，新醫師開始初審並保存草稿」。
5. **順序**：本裁決、規格、`known-test-failures.txt`、文件在同一個修法 PR；之後是建構 PR。修法 PR 不夾帶程式（P4）。

### Relationship / Evidence

- **起因**：切片 A（改派）起草前的實測。D-080 的建構 PR（#153）照 RC-STI-S4 實作後，「作答 → 退回 → 重開 → 改派給 u-r2 → u-r2 開始初審」拿到 u-r1 的 `DRAFT`（`reviewerId = u-r1`，作答與評語是 u-r1 的），u-r2 保存草稿回 `SUBMISSION_NOT_OWNED_BY_ACTOR`。初審中不能改派、也不能重開，案件只能取消。
- **查證**：`docs/harness/32-restart-draft-owner-draft.md`（main = `ce5eae1`）。以暫時的規格範例走真實寫入路徑實測，跑完還原，沒有提交。
- **與既有裁決的關係**：更正 D-080 第 3 點與 RC-STI-S4 的適用範圍；D-080 條文不改，以本裁決為註記。`ReassignReviewCase` 仍未立法（切片 A），範例只用它製造前提。

### Mapping

- `specs/review-case/usecases.yaml`（RC-STI-S4 加上醫師條件、新增 RC-STI-S5）、`examples.yaml`（1 個範例）
- `services/quality-inspection-service/known-test-failures.txt`（1 個）
- `docs/03-contracts/api-spec.md`（§10.8）、`docs/02-ddd/domain-events.md`（§6.10）
- 後續：建構 PR（`StartInitialReviewUseCase` 沿用前比對提交的醫師與操作者，加整合測試）；範例由切片 A 的建構 PR 轉綠

## D-082 — ReviewCase 切片 A：改派初審醫師、改派複審醫師

### Status

`accepted`（2026-11-24，負責人對 `docs/harness/33-reassign-draft.md` 的 Z-1～Z-7 全部照建議裁決，並表示日後有必要再調整）

### Decision

1. **改派初審醫師的狀態錯誤（Z-1 選 A）**：案件不是 `PENDING_INITIAL_REVIEW` 時回 422 `CASE_NOT_ASSIGNABLE`，與指派初審醫師、指派／改派複審醫師一致；`CASE_NOT_PENDING_INITIAL_REVIEW` 停用。
2. **輸入檢查（Z-2 選 A）**：兩個改派都在狀態檢查之前檢查醫師與 `dueAt` 必填，空白也算沒給，回 400 `VALIDATION_ERROR`（同 D-067、D-069）。
3. **改派給同一個人（Z-3 選 A）**：允許，用來只改期限；照樣發出事件，改派複審醫師照樣寫入複審指派歷史（D-055）。
4. **還沒指派複審醫師就改派（Z-4 選 A）**：拒絕，422 `NO_REREVIEWER_ASSIGNED`。
5. **改派複審醫師的事件（Z-5 選 A）**：沿用 `RereviewerAssigned`（`REREVIEWER_ASSIGNED`），帶 `caseId`、`rereviewerId`、`dueAt`，另帶 `reassignment`（改派為 `true`，指派為 `false`）；稽核 `detail` 照舊是 `{"rereviewerId":…,"reassignment":true}`。D-070 第 1 點留下的問題以此結案。
6. **改派初審醫師的事件（Z-6）**：`ReviewCaseReassigned`（`REASSIGNED`）帶 `caseId`、`previousReviewerId`、`newReviewerId`、`dueAt`；稽核 `detail` 以 JSON 序列化產生，格式維持 `{"previousReviewerId":…,"newReviewerId":…,"dueAt":…}`。不帶分數，不列入 D-071 的遮罩清單。
7. **檢查順序與輸入名稱（Z-7）**：
   - 改派複審醫師依序檢查：輸入 → 狀態 → 尚未指派 → 與初審醫師相同 → 讀過初審（D-055 第 5 點）。指派複審醫師（已立法）一併改成「輸入 → 狀態 → 與初審醫師相同 → 讀過初審」，狀態不對時先回 `CASE_NOT_ASSIGNABLE`。讀過初審的範例仍等讀取遮罩立法（`model.yaml` 的 `deferred_behaviors`）。
   - use case 的輸入名稱用 `reviewerId`、`rereviewerId`，與指派和 HTTP 一致；`ReassignRereviewer` 改收參數，`ReassignRereviewerCommand` 移除。
   - D-081 的範例 `restarts_with_a_new_draft_after_reopen_and_reassign` 改用 `reviewerId`、移除 `needs`，由本裁決的建構 PR 轉綠。
8. **複審中不得改派複審醫師**：D-055 已決定；`permission-matrix.md` 第 9 節待確認第 2 點以此結案。
9. **一開始是紅的範例**：照 D-066 第 5 點加進 `known-test-failures.txt`，由建構 PR 移除。
10. **順序**：本裁決、規格、`law/coverage.txt`、`known-test-failures.txt`、文件在同一個修法 PR；之後是建構 PR。修法 PR 不夾帶程式（P4）。

### Relationship / Evidence

- **起因**：題目清單「還沒立法的 ReviewCase 範圍」切片 A。
- **草案與查證**：`docs/harness/33-reassign-draft.md`（main = `bfd9cf8`）。以暫時的規格範例走真實寫入與查詢路徑實測：空白的初審醫師會被接受；還沒指派複審醫師也能改派並記成改派；改派初審醫師的狀態錯誤是 409 `CASE_NOT_PENDING_INITIAL_REVIEW`。
- **與既有裁決的關係**：沿用 D-017、D-055、D-067、D-069、D-070、D-073、D-075；修改已立法的 `AssignRereviewer` 檢查順序（第 7 點）。

### Mapping

- `specs/review-case/usecases.yaml`（兩個 use case）、`model.yaml`（`RC-T-20`、`RC-T-21`）、`examples.yaml`（改派的範例；D-081 範例改輸入名稱、移除 `needs`）
- `law/coverage.txt`（兩個 use case、`ReviewCaseReassignedEvent`、`ReassignRereviewerCommand`）
- `services/quality-inspection-service/known-test-failures.txt`
- `docs/02-ddd/state-machine.md`（§3.2）、`docs/02-ddd/domain-events.md`（§6.6、新增 §6.15）、`docs/02-ddd/permission-matrix.md`（第 9 節）、`docs/03-contracts/api-spec.md`（§10.4、§10.6）
- 後續：建構 PR

## D-083 — ReviewCase 切片 D：修正已提交的初審與複審，並立法 `ReviewCase.java`

### Status

`accepted`（2026-11-24，負責人決定把 `ReviewCase.java` 提早到本切片立法；對 `docs/harness/34-revise-and-reviewcase-draft.md` 的 U-1～U-10 全部照建議裁決）

### Decision

1. **必答題（U-1 選 A）**：修正與提交相同，輸入的 `answers` 裡評分表有必答的題目沒有作答時，回 422 `REQUIRED_ITEMS_NOT_ANSWERED`（D-067、D-076）。
2. **沒有變更（U-2 選 A）**：`answers` 與 `comment` 都和被修正的提交相同時，回 409 `NO_CHANGES`（比照 D-038）。
3. **稽核紀錄（U-3 選 A）**：修正複審也發 `ReviewSubmissionRevised`（`ReviewSubmission` 的 `REVISED`，不帶分數），與修正初審對稱；`RereviewRevised`（`REREVIEW_REVISED`，帶分數，D-071 遮罩）照舊。修正初審不另寫 `ReviewCase` 的紀錄。
4. **目標不對（U-4）**：提交不屬於本案或階段不對，兩個修正一律回 409 `CONFLICT`（D-054 第 6 點）；`SUBMISSION_NOT_INITIAL` 與修正初審的 400 請求錯誤停用。
5. **事件與輸出（U-5）**：
   - `ReviewSubmissionRevised` 帶 `caseId`、`oldSubmissionId`、`newSubmissionId`、`stage`、`revisionNo`；`RereviewRevised` 帶 `caseId`、`oldSubmissionId`、`newSubmissionId`、`rereviewScore`、`finalScore`。兩者稽核 `detail` 格式不變，以 JSON 序列化產生。
   - 輸出 `{ newSubmissionId, oldSubmissionId, revisionNo, totalScore, status, stage, caseId }`；修正的人只看得到自己階段的分數（D-033），修正複審的輸出沒有 `finalScore` 與初審分數。
6. **輸入與 ID（U-6）**：`ReviseRereview` 改收參數（`caseId`、`submissionId`、`answers`、`comment`），`answers` 與修正初審同型別；`ReviseRereviewCommand` 移除。新提交 ID 一律是 UUID。
7. **檢查順序**：
   - 修正初審：角色 → 載入 → 院區 → 案件未終止 → 提交存在 → 屬於本案且是初審 → 操作者是提交者 → `SUBMITTED` → 目前有效 → 未固定 → 必答題 → 有變更。
   - 修正複審：角色 → 載入 → 院區 → 案件未終止 → 受指派的複審醫師 → 提交存在 → 屬於本案且是複審 → 操作者是提交者 → `SUBMITTED` → 目前有效 → 必答題 → 有變更。
8. **`ReviewCase.java` 立法（U-7、U-8）**：`ReviewCase.java`、`CaseStatus.java`、`ReviewerAssignment.java`、`ReviewCaseRepository.java` 登記為已立法（`specs/review-case/`）。`model.yaml` 補上不變式 RC-INV-03（`finalScore` 的計算，D-012、D-020、D-032）、RC-INV-04（固定後不得修正初審；終止後不得修正、提交或再審）、RC-INV-05（初審醫師與複審醫師不同人，D-017）。`domain/reviewcase/` 目錄那一列仍是 grandfathered（`submission/` 等最後處理）。
9. **目前有效的複審提交（U-9）**：記錄複審修正改由 domain 方法檢查與執行（舊提交是目前有效的、重算 `finalScore`、改指新提交），對應修正初審的 `recordInitialReviewRevision`；`setLatestRereviewSubmissionId`、`updateFinalScore` 不再公開。行為不變。
10. **沒有被寫入的欄位（U-10 選 A）**：`rereviewRequired`、`finalConclusion`、`ruleSnapshotRef` 不在本次立法範圍，列進 `deferred_behaviors`，等讀取（切片 E）決定是否移除。
11. **加權取專案目前的版本**：維持 D-068 第 4 點的已知問題（`deferred_behaviors`），修正複審與提交複審相同。
12. **一開始是紅的範例**：照 D-066 第 5 點加進 `known-test-failures.txt`，由建構 PR 移除。
13. **順序**：本裁決、規格、`law/coverage.txt`、`known-test-failures.txt`、文件在同一個修法 PR；之後是建構 PR。修法 PR 不夾帶程式（P4）。

### Relationship / Evidence

- **起因**：題目清單「還沒立法的 ReviewCase 範圍」切片 D；負責人 2026-11-24 在 #157 合併後決定 `ReviewCase.java` 提早到本切片，避免建構 PR 一再依先例修改未立法的檔案。
- **草案與查證**：`docs/harness/34-revise-and-reviewcase-draft.md`（main = `623552a`）。以暫時的規格範例走真實寫入與查詢路徑實測：必答題沒答、沒有變更都能修正成功；修正複審沒有 `REVISED` 紀錄；分數重算正確。
- **與既有裁決的關係**：沿用 D-006、D-012、D-017、D-020、D-031、D-032、D-033、D-038、D-053、D-054、D-067、D-068、D-071、D-076。

### Mapping

- `specs/review-case/usecases.yaml`（`ReviseInitialReview`、`ReviseRereview`）、`model.yaml`（RC-INV-03～05、`deferred_behaviors`）、`examples.yaml`（修正的範例；`not_covered` 的理由更新）
- `law/coverage.txt`（兩個 use case、`ReviseRereviewCommand`、`RevisionResult`、兩個事件、`ReviewCase.java`、`CaseStatus.java`、`ReviewerAssignment.java`、`ReviewCaseRepository.java`）
- `services/quality-inspection-service/known-test-failures.txt`
- `docs/02-ddd/domain-events.md`（§8.1、新增 §8.2）、`docs/03-contracts/api-spec.md`（§11.4、§12.4）
- 後續：建構 PR

## D-084 — ReviewCase 切片 E：讀取（案件詳情、提交明細、讀取授權、分派頁查詢）

### Status

`accepted`（2026-11-25，負責人對 `docs/harness/35-read-draft.md` 的 V-1～V-11 全部照建議裁決）

### Decision

1. **多角色與院區的順序（V-1 選 A）**：照 D-024 的順序（角色 → 載入 → 院區 → 規則），院區先於多角色。別院的雙角色使用者回 `HOSPITAL_SCOPE_MISMATCH`。案件詳情、提交明細與已立法的修正歷史（RC-RVH-01）共用這個順序；修正歷史的程式由建構 PR 改成符合它的規格。
2. **初審醫師看得到複審的內容（V-2 選 A）**：照程式。初審醫師在案件詳情看得到複審分數與 `finalScore`，也能讀複審提交的分數與評語。D-033 只保護複審醫師。
3. **複審醫師看得到初審醫師是誰（V-3 選 A）**：照程式。複審醫師的案件詳情有 `reviewerId`、`rereviewContext.initialReviewerId`，以及初審提交的 ID、版本、提交時間；沒有初審的答案、分數、評語，也沒有 `finalScore`（D-033）。
4. **SYSTEM_ADMIN 的提交明細（V-4 選 A）**：只輸出 permission-matrix §5.1 白名單裡有的欄位：`submissionId`、`caseId`、`stage`、`revisionNo`、`status`、`reviewerId`（`submittedBy`）、`submittedAt`，以及 `maskedFields`；拿掉 `createdAt`。
5. **退回的案件（V-5）**：分派頁在 `RETURNED` 是 `READONLY_BLOCKED`、`blockedReason = CASE_NOT_ASSIGNABLE_IN_CURRENT_STATUS`、`allowedActions` 是空的；候選人清單相同（`INITIAL_ASSIGNMENT_NOT_ALLOWED`）。退回的案件要先重開（D-080），才能改派（D-082）。候選人與分派頁共用同一份可執行動作的判斷。
6. **讀過完整初審的候選人（V-6 選 A）**：複審醫師的候選人若在本案的初審讀取者紀錄中，`selectable = false`、`blockedReason = REREVIEWER_HAS_READ_INITIAL`，與指派的 422 一致。候選人查詢只讀，不寫入紀錄。
7. **讀過完整初審就不得受派（V-7）**：`AssignRereviewer`、`ReassignRereviewer` 立法 `REREVIEWER_HAS_READ_INITIAL`（422，D-055 第 5 點），在其他檢查都通過之後（D-082 第 7 點）。以另一個角色登入的同一個使用者先讀、後受派，做為範例；案件詳情、提交明細、修正歷史的讀取都會留下紀錄。
8. **輸出欄位（V-8）**：
   - 案件詳情：完整投影（HOSPITAL_MANAGER、AUDITOR、REVIEWER）照程式的欄位；複審醫師的盲審投影沒有 `initialReviewScore`、`finalScore`、初審提交的 `totalScore`、`rereviewContext.initialTotalScore`、`rereviewContext.finalScore`；SYSTEM_ADMIN 只有 metadata 白名單（`caseId`、`caseStatus`、`projectName`、`hospitalId`、`reviewerId`、`rereviewerId`、`updatedAt`、`latestRevisionSummary`）。
   - 兩個 context（`initialReviewContext`、`rereviewContext`）的 `pageMode`、`blockedReason`、`allowedActions` 照程式立法（D-054 第 9 點的 `FIX_INITIAL_REVIEW`、D-032 結案後唯讀）。
   - 提交明細：遮罩時 `answers`、`comment`、`totalScore`、`attachmentRefsJson` 是 `null`，`maskedFields` 依序列出這四個。
   - `updatedAt`（D-037）：只有 SYSTEM_ADMIN 的案件詳情輸出它；其他角色不輸出。
9. **沒有被寫入的欄位（V-9 選 A，接 D-083 第 10 點）**：移除 `rereviewRequired`、`finalConclusion`、`ruleSnapshotRef`：domain、讀取模型、HTTP 回應（提交初審的回應、案件詳情、複審頁 bootstrap），並以新的 Flyway migration 刪除三個欄位（D-045：正式環境還沒上線）。前端型別與案件詳情頁的 `finalConclusion` 顯示另開前端題目處理。
10. **登記範圍（V-10）**：`GetReviewCaseDetailUseCase`、`GetSubmissionDetailUseCase`、`GetCaseAssignmentContextUseCase`、`ListCaseAssignmentCandidatesUseCase`、`ReviewReadAccessPolicy`、`CaseDetailMetadataMapper`、`InitialReviewReaderPort`、`RereviewerAssignmentHistoryPort`、`RereviewerAssignmentRecord`，以及 `query/` 裡這四個查詢用到的 view 與 port，登記為已立法（`specs/review-case/`）。`ReviewCaseController.java` 仍是 grandfathered（留給 HTTP 介面的切片）。
11. **`RevisionChecks.java`（V-11）**：D-083 建構 PR（#159）新增的共用檢查（RC-RVI-08/09、RC-RVR-08/09），登記為已立法。
12. **範例做不到的部分**：候選人清單（人員目錄的埠無法在範例裡替換，輸出是最外層的清單）、複審醫師讀別人的複審提交（做不出前提）、三個欄位的移除（執行器把 `null` 與沒有欄位視為相同），列進 `not_covered`，由建構 PR 以單元測試驗證。
13. **一開始是紅的範例**：照 D-066 第 5 點加進 `known-test-failures.txt`，由建構 PR 移除。
14. **順序**：本裁決、規格、`law/coverage.txt`、`known-test-failures.txt`、文件在同一個修法 PR；之後是建構 PR。修法 PR 不夾帶程式（P4）。

### Relationship / Evidence

- **起因**：題目清單「還沒立法的 ReviewCase 範圍」的最後一個切片 E。
- **草案與查證**：`docs/harness/35-read-draft.md`（main = `5cbc209`）。以暫時的規格範例走真實寫入與查詢路徑實測：退回的案件分派頁可改派而改派本身拒絕、讀過初審的候選人仍可選、「先讀、後受派」做得出範例、別院的雙角色使用者拿到 `ACCESS_DENIED`、SYSTEM_ADMIN 的提交明細多出 `createdAt`。
- **與既有裁決的關係**：沿用 D-010、D-017、D-024、D-032、D-033、D-035、D-037、D-045、D-047、D-054、D-055、D-058、D-080、D-082、D-083。第 9 點完成 D-083 第 10 點留下的題目。

### Mapping

- `specs/review-case/usecases.yaml`（`GetReviewCaseDetail`、`GetSubmissionDetail`、`GetCaseAssignmentContext`、`ListCaseAssignmentCandidates`；RC-ARR-04、RC-RRR-05；RC-RVH-01 的順序；錯誤代碼 `REREVIEWER_HAS_READ_INITIAL`）、`model.yaml`（RC-INV-06、`deferred_behaviors`）、`examples.yaml`（讀取的範例、兩個 actor；`not_covered` 更新）
- `law/coverage.txt`（第 10、11 點的檔案）
- `services/quality-inspection-service/known-test-failures.txt`
- `docs/03-contracts/api-spec.md`（§10.2、§10.3、§13.1）、`docs/02-ddd/domain-model.md`（ReviewCase 的欄位）
- 後續：建構 PR；前端移除 `finalConclusion`、`rereviewRequired` 的型別與顯示另列題目

## D-085 — 切片 C：`ReviewSubmission` 本體、計分，以及 ReviewCase 的收尾

### Status

`accepted`（2026-11-25，負責人對 `docs/harness/36-review-submission-draft.md` 的 T-1～T-14 全部照建議裁決）

### Decision

**計分（作答的檢查，RC-INV-07；題目分數，RC-INV-08）**

1. **RANGE 的作答不是數字或小於 0（T-1 選 A）**：400 `VALIDATION_ERROR`，不寫入。
2. **作答沒有 `answerValue` 或 `itemId`（T-2 選 A）**：400 `VALIDATION_ERROR`。
3. **RANGE 的作答大於滿分（T-3 選 A）**：400 `VALIDATION_ERROR`，不默默截斷。
4. **小數位數（T-4 選 A）**：RANGE 的作答最多兩位小數，超過回 400 `VALIDATION_ERROR`。題目分數（作答 × 權重）與總分四捨五入到兩位小數（HALF_UP），與 `finalScore` 相同，輸出與保存一致。
5. **評分表沒有的題目（T-5 選 A）**：400 `VALIDATION_ERROR`。
6. **同一題作答兩次（T-6 選 A）**：400 `VALIDATION_ERROR`。
7. **三種題目的計分（T-7）**：BOOLEAN 的作答只能是 `true` 或 `false`，`true` 得 滿分 × 權重、`false` 得 0；FIXED 作答就得 滿分 × 權重，作答內容不檢查也不影響分數；RANGE 得 作答 × 權重。總分是各題分數相加，沒有作答的題目不計分。`CONDITIONAL` 的必答與 `conditionExpression` 的求值不在本次範圍（D-014），列進 `deferred_behaviors`。
8. **檢查的位置**：第 1～7 點的作答檢查在每一個計分的地方執行：保存初審草稿（RC-DRF-04）、提交初審（RC-SUB-04）、提交複審（RC-SRR-10）、修正初審（RC-RVI-10）、修正複審（RC-RVR-10）。位置在狀態、指派、提交歸屬的檢查之後，必答題（與沒有變更）的檢查之前。複審草稿保存時不計分（D-069 第 7 點），所以不合法的作答在提交複審時才擋下。

**`ReviewSubmission`**

9. **狀態轉移與不變式（T-8）**：`specs/review-submission/model.yaml` 立法。修正造成的 `SUBMITTED → SUPERSEDED`（RS-T-05、RS-T-06）改為轉移；`SUPERSEDED` 是終點；不變式 RS-INV-01～06：建立、只有 `DRAFT` 能保存與提交、append-only、修正的 `revisionNo` 與照舊的欄位、`SUPERSEDED` 一定指向取代它的提交、評分表版本、草稿的分數。
10. **草稿的分數（T-9 選 A）**：照程式。初審草稿保存時計分（建立時 0）；複審草稿不計分，是 `null`。
11. **複審提交的評分表版本（T-10 選 A）**：開始複審時把案件的 `scoreSheetVersionRef` 記到複審草稿的 `basedOnScoreSheetVersionId`，修正照舊帶過去；計分仍用案件的版本，行為不變。
12. **附件（T-11）**：`attachmentRefsJson` 不移除（附件是規劃中的功能，D-008、permission-matrix §5），列進 `deferred_behaviors`，等附件的上傳與儲存策略裁決；修正時是否帶到新的提交一併延後。

**ReviewCase 的收尾**

13. **修正歷史的可見規則（T-12）**：`GetRevisionHistory` 補上 RC-VIS-02（複審醫師看不到初審的 `totalScore`、`comment`，自己的複審完整，D-033）與 RC-VIS-04（初審醫師看得到複審的分數與評語，D-084 第 2 點）。照程式。
14. **補得出來的範例（T-13）**：補 RC-FIX-04、RC-CLR-07 的範例。實測後其餘幾條仍做不出前提：修正過的舊提交是 `SUPERSEDED`，先被 `SUBMISSION_NOT_SUBMITTED` 擋下；複審草稿只有開始複審時的那一份。RC-FIX-05、RC-RVI-06、RC-RVR-07、RC-RDR-08、RC-SRR-08 留在 `not_covered`，理由逐項更新。
15. **登記範圍（T-14）**：`domain/reviewcase/submission/` 的六個檔案登記到 `specs/review-submission/`；`ScoreCalculationService`、`ScoreResult`、六個結果類別、`dto/AnswerInput`、`query/` 的 `ReviewCaseQueryCriteria`、`ReviewCaseSummary`、`RevisionHistoryEntry`、`RevisionHistoryView` 登記到 `specs/review-case/`。`domain/reviewcase/`、`application/reviewcase/` 的目錄列保留。
16. **範例做不到的部分**：BOOLEAN 的作答與計分、權重不是 1 時的四捨五入、提交初審時草稿的答案不合法、複審草稿的評分表版本，列進 `not_covered`，由建構 PR 以單元測試驗證。
17. **一開始是紅的範例**：照 D-066 第 5 點加進 `known-test-failures.txt`（15 個），由建構 PR 移除。其中兩個（`samples_the_same_records_again_in_a_second_batch`、`lists_the_newest_batch_first`）紅的原因不是規則：範例在同一個交易裡抽選兩次，抽中病歷的資料列先以沒有批次的狀態寫入，兩個批次同樣的 `sourceCaseKey` 撞到 `(batch_id, source_case_key)` 的唯一約束。分開的交易（正式環境的每一次請求）不會遇到；兩次抽選之間有寫入資料庫時範例通過，已實測。建構 PR 修正保存的方式（資料列寫入時就帶批次），屬於 `infrastructure/`。
18. **題目清單**：D-084 與第 20 點移到已完成；負責人 2026-11-25 同意的順序寫進待辦。
19. **順序**：本裁決、規格、`law/coverage.txt`、`known-test-failures.txt`、文件在同一個修法 PR；之後是建構 PR。修法 PR 不夾帶程式（P4）。
20. **更正 D-083 第 10 點與 D-084 第 9 點的事實描述**（題目清單的待辦，負責人 2026-11-25 同意列入）：兩者說 `rereviewRequired`、`finalConclusion`、`ruleSnapshotRef`「沒有任何行為寫入」；實際上 `rereviewRequired` 在固定初審、分數超過品質線時被 `fixInitialReview` 寫成 `true`（D-084 建構 PR #161 查到）。沒有任何地方讀它做判斷（是否進複審由狀態 `PENDING_REREVIEW` 表示），所以移除的理由應為「沒有任何行為讀取」；D-084 第 9 點的決定與結果不變。D-083、D-084 的條文不改，以本點為註記。

### Relationship / Evidence

- **起因**：負責人 2026-11-25 同意的問題側立法順序的第一個切片（C）。
- **草案與查證**：`docs/harness/36-review-submission-draft.md`（main = `d80939e`）。以暫時的規格範例走真實寫入與查詢路徑實測：RANGE 的錯誤作答與缺少作答值回 500、大於滿分默默截斷、三位小數的輸出與保存不一致、未知題目默默丟掉、重複作答重複計分、FIXED 不看作答。
- **權威文件的空白**：decision-log 只有權重（D-020）與題目設定的欄位驗證；「未知的題目忽略」出自實作計畫 `docs/superpowers/plans/2026-04-08-b3b-initial-review.md`，不是權威文件。本裁決補上計分的條文。
- **與既有裁決的關係**：沿用 D-008、D-012、D-014、D-020、D-033、D-044、D-054、D-066、D-067、D-069、D-076、D-083、D-084。第 1～6 點是行為變更：原本默默接受或回 500 的作答改為 400。

### Mapping

- `specs/review-case/usecases.yaml`（RC-DRF-04、RC-SUB-04、RC-SRR-10、RC-RVI-10、RC-RVR-10、RC-STR-S4、RC-VIS-02、RC-VIS-04）、`model.yaml`（RC-INV-07、RC-INV-08、`deferred_behaviors`）、`examples.yaml`（作答與計分、修正歷史、FIX-04、CLR-07 的範例；`not_covered` 更新）
- `specs/review-submission/model.yaml`（RS-T-05、RS-T-06、`terminal_states`、RS-INV-01～06、`deferred_behaviors`）
- `law/coverage.txt`（第 15 點的檔案）
- `services/quality-inspection-service/known-test-failures.txt`
- `docs/03-contracts/api-spec.md`（作答的錯誤）、`docs/harness/25-topic-backlog.md`
- 後續：建構 PR
---

## D-086 — 切片 A：SamplingBatch 其餘部分（重跑、預覽、執行頁、查詢與匯出、批次本體、規則快照）

### Status

`accepted`（2026-11-25，負責人對 `docs/harness/37-sampling-batch-draft.md` 的 S-1～S-16 裁決：S-5 改為加大替身母體，其餘照建議）

### Decision

點號對應草稿的題號（第 n 點是 S-n）。

**失敗與重跑**

1. **失敗的批次（S-1 選 A）**：不立失敗的規則。抽選中途出錯時不留下批次。`FAILED`、`SamplingBatchFailed`、`failureReason` 列進 `deferred_behaviors`，等母體來源的介接定案時一起決定失敗怎麼記錄。
2. **D-013 與重跑的成功路徑（S-2 選 A）**：D-013 不改。成功路徑（`FAILED` 的批次重跑出新的批次、`retryOfBatchId`、沿用原批次的快照）跟著第 1 點延後；程式保留。註記：快照目前不影響母體的查詢，「沿用快照」只影響新批次上記錄的版本。
3. **重跑走得到的檢查（S-3 選 A）**：角色 → 批次不存在 `SAMPLING_BATCH_NOT_FOUND`（404，原本 500）→ 批次所屬專案的院區 `HOSPITAL_SCOPE_MISMATCH`（原本沒有檢查）→ 批次不是 `FAILED` `BATCH_NOT_RETRYABLE`（422）。專案不存在改為 `PROJECT_NOT_FOUND`（防線）。輸入的名稱是 `batchId`。

**執行抽選的補齊**

4. **母體 0 筆（S-4 選 A）**：批次 `COMPLETED`，四個計數都是 0，不建立案件，四個事件照發。
5. **重複（S-5）**：
   - 母體回傳同一個 `sourceCaseKey` 兩次以上：`DUPLICATE_SELECTED_CASE_IN_BATCH`（409），不留下批次與案件。
   - 跨批次不排重（D-007 不改）：同一個專案再執行一次，母體回傳的病歷即使抽過，仍然各建立一個案件。
   - 負責人裁決：重複抽到同樣的病歷是替身母體太小造成的，不改抽選的規則。**替身的母體來源加大**：每次回傳 20 筆，而且每次回傳的 `sourceCaseKey` 與先前回傳的不同，讓多次抽選看得出效果。替身在 `infrastructure/`，不是問題側，由建構 PR 修改。
6. **抽樣與排除條件（S-6 選 A）**：母體來源回傳的每一筆都選中；`excludedCount = 0`，`eligibleCount`、`selectedCount` 等於 `populationCount`。抽樣比例、排除條件、分層列進 `deferred_behaviors`，等母體來源的介接與專案版本管理。
7. **`SamplingBatch` 的不變式（S-7）**：計數不得為負、`selectedCount ≤ eligibleCount`；`COMPLETED`、`FAILED` 是終點，內容不再改變；同一批次內 `sourceCaseKey` 不重複；只有 `RETRY` 的批次有 `retryOfBatchId`。內部的三個轉移留在 `deferred_transitions`。`ExecutionMode.SCHEDULED` 保留，列進 `deferred_behaviors`。
8. **規則快照（S-8 選 A）**：批次記下執行當時專案的版本號與評分表版本，完成後不變（D-011）。`projectVersionId` 照程式保留，是版本號的另一種寫法。`samplingPolicy`（固定 `MANUAL`）、`snapshotSummary`（固定 `null`）不移除，列進 `deferred_behaviors`。快照沒有被任何行為使用，是專案版本管理的題目。

**預覽與執行頁**

9. **預覽（S-9 選 A）**：角色 → `PROJECT_NOT_FOUND`（原本 500）→ 院區 → `PROJECT_NOT_ACTIVE`；回傳三個計數；不建立批次、不發事件。
10. **執行頁（S-10 選 A）**：立法專案的摘要欄位、`blockedReason`（版本未發布 `PROJECT_VERSION_NOT_PUBLISHED`，否則專案不是 `ACTIVE` 時 `PROJECT_NOT_ACTIVE`，否則 `null`）、`executedBatchId`（開始時間最新的批次是 `COMPLETED` 時）。固定值的 `previewReady`、`previewStats`、`executing`、`executeFailed` 與顯示文字 `ruleSummary`、`postExecuteSummary` 列進 `deferred_behaviors`，程式不動。

**查詢與匯出**

11. **列表（S-11 選 A）**：`HOSPITAL_MANAGER`、`AUDITOR`、`SYSTEM_ADMIN`。不是 `SYSTEM_ADMIN` 只看本院，輸入的 `hospitalId` 不採用；`SYSTEM_ADMIN` 看所有院區，可用 `hospitalId` 縮小。篩選 `projectId`、`status`、`executionMode`；依開始時間由新到舊；`size` 預設 20、上限 100。`api-spec.md` §9.5 補上 `executionMode`，`startedFrom`、`startedTo` 改列為尚未實作。規格的輸入是一個一個的欄位，建構 PR 配合調整 use case 的參數。
12. **`SYSTEM_ADMIN` 看到的內容（S-12 選 A）**：`SYSTEM_ADMIN` 的批次詳情沒有 `selectedCases`；計數、執行方式、狀態、時間、規則快照照給。
13. **詳情（S-13）**：角色 → `SAMPLING_BATCH_NOT_FOUND` → 院區（`SYSTEM_ADMIN` 不受院區限制）。
14. **匯出（S-14 選 A）**：只有 `HOSPITAL_MANAGER`、本院；內容與詳情相同；不發事件。檔案格式列進 `deferred_behaviors`。

**登記與其他**

15. **架構基線（S-15）**：建構 PR 把抽選與重跑的 ID 改由 `IdGenerator` 產生，`IllegalArgumentException` 改成對應的例外；ARCH-02、ARCH-03 的基線縮短。
16. **登記範圍（S-16）**：`domain/sampling/` 與 `application/sampling/` 的檔案全部登記到 `specs/sampling-batch/`，包含 `SamplingBatchFailedEvent`（條文在 `deferred_behaviors`）。兩個目錄列保留。
17. **一開始是紅的範例**：照 D-066 第 5 點加進 `known-test-failures.txt`（15 個），由建構 PR 移除。其中兩個（`samples_the_same_records_again_in_a_second_batch`、`lists_the_newest_batch_first`）紅的原因不是規則：範例在同一個交易裡抽選兩次，抽中病歷的資料列先以沒有批次的狀態寫入，兩個批次同樣的 `sourceCaseKey` 撞到 `(batch_id, source_case_key)` 的唯一約束。分開的交易（正式環境的每一次請求）不會遇到；兩次抽選之間有寫入資料庫時範例通過，已實測。建構 PR 修正保存的方式（資料列寫入時就帶批次），屬於 `infrastructure/`。
18. **題目清單**：D-085 移到已完成；本切片標為進行中；新增延後的題目「母體來源的介接」（第 1、2、6 點）。
19. **順序**：本裁決、規格、`law/coverage.txt`、`known-test-failures.txt`、文件在同一個修法 PR；之後是建構 PR。修法 PR 不夾帶程式（P4）。
20. **不在本裁決**：`SamplingController` 與 HTTP 的請求、回應格式（D、E 切片）。查到的落差記在草稿第七節。

### Relationship / Evidence

- **起因**：負責人 2026-11-25 同意的問題側立法順序的第二個切片（A）。
- **草案與查證**：`docs/harness/37-sampling-batch-draft.md`（main = `42fa5fe`）。事實是讀程式與既有測試確認的，沒有實測：沒有任何程式會產生 `FAILED` 的批次；重跑沒有院區檢查、批次不存在回 500；預覽的專案不存在回 500；母體回傳的每一筆都選中；`SYSTEM_ADMIN` 的詳情與其他角色相同；快照沒有被任何行為使用。
- **與既有裁決的關係**：沿用 D-007、D-011、D-013、D-024、D-042、D-047、D-051、D-066、D-067、D-068。第 3、9、12 點是行為變更。

### Mapping

- `specs/sampling-batch/model.yaml`（`ExecutionMode`、`terminal_states`、SB-INV-01～05、`deferred_behaviors`）、`usecases.yaml`（SB-G-04、SB-G-05、SB-EXE-02、SB-EXE-S6～S9、`RetrySamplingBatch`、`PreviewSamplingPopulation`、`GetSamplingExecuteContext`、`ListSamplingBatches`、`GetSamplingBatchDetail`、`ExportSamplingBatchResult`）、`examples.yaml`
- `law/coverage.txt`（第 16 點的檔案）
- `services/quality-inspection-service/known-test-failures.txt`
- `docs/03-contracts/api-spec.md` §9、`docs/harness/25-topic-backlog.md`
- 後續：建構 PR

---

## D-087 — 切片 B：報表與儀表板（`reporting/`）

### Status

`accepted`（2026-11-25，負責人對 `docs/harness/38-reporting-draft.md` 的 R-1～R-10 裁決：R-4 改為不包含已取消的案件，其餘照建議）

### Decision

點號對應草稿的題號（第 n 點是 R-n）。

1. **入口與範例（R-1 選 A）**：報表的兩個入口改成範例執行器叫得到的形狀，留在 `reporting/`：`GetDashboardSummaryUseCase`（輸入 `hospitalId`、`projectId`、`from`、`to`）、`ExportReportUseCase`（輸入 `reportType`、`hospitalId`、`from`、`to`、`page`、`size`）。規格寫成兩支查詢 use case，範例走真實的查詢。
2. **時間區間的檢查與錯誤代碼（R-2 選 A）**：檢查從 `ReportController` 移到問題側，順序依 D-024：角色 → 輸入的檢查。錯誤代碼維持 `BAD_REQUEST`（400）。問題側丟自己的例外，不再依賴 HTTP 層；ARCH-01 的基線縮短。行為變更：沒有權限的角色帶錯誤的輸入，從 400 變成 403 `ROLE_DENIED`。
3. **規格的位置（R-3 選 A）**：寫進 `specs/review-case/`，規則前綴 `RC-DSH`（儀表板）、`RC-RPT`（匯出）。
4. **件數的定義（R-4，負責人裁決）**：**已取消（`CANCELLED`）的案件不計入任何件數。**
   - `totalCases`：範圍內不是 `CANCELLED` 的案件數。
   - `closedCases`：其中 `status = CLOSED` 的。
   - `rereviewedCases`：其中已指派複審醫師的（不代表複審已完成）。
   - 這是行為變更：原本 `totalCases` 與 `rereviewedCases` 包含已取消的案件。比率的分母跟著改變。UI-015 的說明跟著修改。
   - 匯出的逐案資料列仍然包含已取消的案件（它們是資料），所以 `totalElements` 可以大於 `summary.totalCases`。D-057 第 3 點「`summary` 與 `totalElements` 對應同一個母體」改為：同一個院區與時間區間，`summary` 另外排除已取消的案件。
5. **逾期（R-5 選 A）**：本裁決不立逾期的規則。`overdueCases`、`overdueRate` 保留在輸出，列進 `deferred_behaviors`，程式不動。現況：只看初審期限（不看複審期限）；初審準時提交但期限已過、還沒結案也算；「現在」取資料庫的時間。等逾期的題目一起裁決。
6. **比率（R-6 選 A）**：件數 ÷ `totalCases`，`totalCases` 是 0 時是 0，不四捨五入。
7. **篩選與院區（R-7）**：`HOSPITAL_MANAGER`、`AUDITOR`、`SYSTEM_ADMIN`。不是 `SYSTEM_ADMIN` 只統計本院，輸入的 `hospitalId` 不採用；`SYSTEM_ADMIN` 統計所有院區，可用 `hospitalId` 縮小。`projectId` 不檢查是否存在。`from`、`to` 兩個都給才依建立時間篩選（含起不含迄）；只給一個，或 `from` 不早於 `to`，`BAD_REQUEST`。
8. **匯出的規則（R-8）**：照 D-055 第 6 點、D-056、D-057 立法：只支援 `REVIEW_COMPLETION`；`from`、`to` 必填；依 `caseId` 遞增分頁（`size` 預設 100、上限 1000）；四種遮罩（`SYSTEM_ADMIN`、之後還可能指派複審醫師的狀態、匯出者是目前或歷史的複審醫師、複審指派歷史不完整）；`summary` 是同一個範圍的儀表板摘要。一致讀取的作法不寫進規格，由既有的整合測試保護。
9. **匯出的稽核紀錄（R-9 選 A）**：與 D-086 第 14 點一致，不發事件。
10. **登記範圍（R-10）**：`reporting/` 的檔案（改名後）與 `application/common/` 的 `ExportCaseQuery.java`、`ExportCaseRecord.java`、`RereviewerHistoryQuery.java` 登記到 `specs/review-case/`。`reporting/` 的目錄列保留。
11. **一開始是紅的範例**：兩支 use case 的類別還不存在，範例全部是紅的，照 D-066 第 5 點加進 `known-test-failures.txt`，由建構 PR 移除。
12. **做不出範例的規則**：複審指派歷史不完整（RC-RPT-10）、匯出不寫入讀取者紀錄與不遞增版本（RC-RPT-13），由既有的整合測試驗證。
13. **題目清單**：D-086 移到已完成；本切片標為進行中；逾期的題目補上第 5 點的現況。
14. **順序**：本裁決、規格、`law/coverage.txt`、`known-test-failures.txt`、文件在同一個修法 PR；之後是建構 PR。修法 PR 不夾帶程式（P4）。

### Relationship / Evidence

- **起因**：負責人 2026-11-25 同意的問題側立法順序的第三個切片（B）。
- **草案與查證**：`docs/harness/38-reporting-draft.md`（main = `e04d782`）。事實是讀程式與既有測試確認的，沒有實測（報表的入口在本裁決之前寫不出能執行的範例）。
- **與既有裁決的關係**：沿用 D-033、D-035、D-042、D-047、D-055 第 6 點、D-056、D-057、D-077。第 2、4 點是行為變更；第 4 點修改 D-057 第 3 點關於母體的描述。

### Mapping

- `specs/review-case/usecases.yaml`（`BAD_REQUEST`、`GetDashboardSummary` 的 RC-DSH-01～08、`ExportReport` 的 RC-RPT-01～13）、`model.yaml`（`deferred_behaviors`）、`examples.yaml`
- `law/coverage.txt`（第 10 點的檔案）
- `services/quality-inspection-service/known-test-failures.txt`
- `docs/03-contracts/api-spec.md` §15、`docs/05-ui/` 的 UI-015、`docs/harness/25-topic-backlog.md`
- 後續：建構 PR

---

## D-088 — 切片 D、E：HTTP 介面與共用元件（第一批 D-1：回應契約）

### Status

`accepted`（2026-11-25，負責人對 `docs/harness/39-http-interfaces-common-draft.md` 的 H-1～H-12 全部照建議裁決；實測後追加的三題（第 3、5、6 點）也照建議）

### Decision

1. **分批（H-1 選 A）**：一份裁決，分三批建構，每批一組修法 PR 與建構 PR：D-1 回應契約、D-2 請求端（controller、請求 dto、HTTP 共用）、E 共用元件（`application/common/`、`domain/common/`）。D-2、E 的內容照草稿 H-5～H-12 的建議，見第 11 點。
2. **回應形狀照程式（H-2 選 A）**：`specs/review-case/http.yaml`（29 個端點）、`specs/sampling-batch/http.yaml`（7 個）照 2026-11-25 實測的程式現況寫。程式目前一律輸出 null 的欄位寫成字面值 `'null'`：案件詳情的 `latestRevisionSummary`（未裁決事項）、`rereviewContext.initialReviewerName`、`initialReviewContext.editableSubmission.submittedAt`（一定是草稿），抽選執行頁的 `previewStats`。與 `api-spec.md` 不同的地方（執行抽選、重跑的回應欄位，預覽、執行沒有讀取 `mode`）記在題目清單；`OPEN-QUESTIONS.md` 只收 proposed 規則指向的題目，所以不放那裡。
3. **案件的建立時間（實測追加，負責人選 A）**：`ReviewCaseQueryAdapter` 沒有把資料表的建立時間接到案件列表與案件詳情，`createdAt` 一律是 null。建構 PR 接上。規格：`CaseSummary` 補上 `createdAt`；新增兩個範例（`lists_the_creation_time_of_a_case`、`shows_the_creation_time_in_the_case_detail`）。
4. **涵蓋要求的缺口（H-4 選 A）**：可為 null 的欄位只觀察到 null 的，用 `http` 步驟的範例補成功的回應（review-case 7 個、sampling-batch 1 個，都直接是綠的）。例外：失敗與重跑的批次沒有任何 use case 做得出來（D-086 第 1、2 點），`failureReason`、`retryOfBatchId` 有值的回應由建構 PR 補 JUnit 的 HTTP 測試觀察。
5. **格式：可為 null 的物件（實測追加，負責人選 A）**：修訂 D-061 第 3 點與 `specs/README.md` 第七節。對應表的鍵結尾加 `?`，表示這個欄位的值可以是 null，值可以是對應表、清單或純量；欄位名稱不含 `?`。涵蓋要求與純量的 `?` 相同（null 與非 null 都要觀察到）。不能與純量的 `?`、字面值、`$data` 一起用。
6. **格式：一個端點有幾種形狀（實測追加，負責人選 A）**：`success` 可以用 `variants`（至少兩項，每項有 `name` 與 `data`）取代 `data`。每筆成功回應必須剛好符合其中一種；一種都不符合時列出最接近的那一種的問題，符合不只一種也算問題。每一種都至少要觀察到一次，陣列與可為 null 的欄位依形狀分開計算。用在：
   - 案件詳情：`full`、`metadata`（`CaseDetailMetadataView`）。
   - 提交明細：`full`（RC-SBV-03）、`masked`（RC-SBV-01）、`whitelist`（RC-SBV-02）。建構 PR 拿掉 `SubmissionDetailView` 的 `@JsonInclude(NON_NULL)`，值是 null 的欄位照常輸出；白名單另外輸出只有白名單欄位的形狀，D-084 的規則不變。
   - 另外，比對器改為也讀得進格式 v2 的 `usecases.yaml`、`model.yaml`（原本只接受 `spec_version: 1`，review-case、sampling-batch 的錯誤代碼與列舉讀不到）；`http.yaml`、`http-common.yaml` 仍是 1。
7. **其他讀不進來的本文（H-7 選 A，提前到 D-1）**：修訂 D-073 第 3 點。不是時間格式的問題、本文讀不進來時，回 400 `BAD_REQUEST`，有外殼（原本是框架預設的 400、沒有本文）。review-case 的契約生效時，原本的範例會被契約擋下，所以這一項提前到 D-1。範例改為 `rejects_an_unreadable_body_as_a_bad_request`。查詢參數型別不符、少了必填的查詢參數，仍在 D-2。
8. **application 物件直接輸出（H-3 選 A）**：程式不動，由封閉的形狀保護。
9. **`Page` 與 `{ items }` 並存（H-11 選 A）**：兩種都照現況。`Page` 的形狀在每個 `http.yaml` 各寫一次（共用層沒有共用形狀的寫法）；要不要統一另立題目。
10. **順序（照 D-062 第 5 點）**：HTTP 契約沒有已知失敗清單，程式改好之前寫進 `specs/` 會被閘門擋下。
    1. 修法 PR 一：本裁決、第 5、6 點的格式與比對器、範例與規格、`known-test-failures.txt`；兩份契約放在 `spec-draft/`（只列出、不擋）。
    2. 建構 PR：第 3、6、7 點的程式，第 4 點的 JUnit 觀察；三個紅的範例轉綠並移出清單。
    3. 修法 PR 二：兩份契約移到 `specs/`，回應 dto 依端點所在的規格目錄登記為已立法。
11. **D-2 與 E（H-5、H-6、H-8～H-10、H-12，照建議）**：
    - 查詢參數列舉的轉換移進 use case，順序依 D-024，代碼維持 `BAD_REQUEST`（H-5）。
    - 請求 dto 的必填檢查逐一確認後交給 use case，use case 沒有的補上（H-6）。
    - 查詢參數型別不符、少了必填的查詢參數，回 400 `BAD_REQUEST`，有外殼（H-7 其餘部分）。
    - 有本文或查詢參數的端點至少一個 `http` 步驟的成功範例（H-8）。
    - `ActorContextArgumentResolver`、`CurrentActor`、`WebMvcConfig`、`BadRequestException`、`interfaces/package-info.java` 登記到 `specs/http-common.yaml`，補一個 `as: anonymous` 的範例；controller 依端點所在的規格目錄登記（H-9）。
    - `application/common/`、`domain/common/` 直接登記，不新增規則（H-10）。
    - 每批的修法 PR 把該批的檔案改成已立法；E 做完後沒有 `grandfathered` 的列（H-12）。
12. **題目清單**：D-087 移到已完成；D、E 標為進行中；第 2 點的落差記為待辦。
13. **D-2 的實測與範圍（2026-11-25 追記，負責人選 A）**：
    - **必填的輸入（H-6）**：dto 的 20 個必填欄位逐一以 use case 範例確認。use case 已經會拒絕的 9 個，範例直接是綠的；6 個 use case 沒有檢查：初審草稿、修正初審沒給 `answers`，複審草稿沒給 `submissionId`、`answers`，提交複審沒給 `submissionId`，綁定評分表沒給 `scoreSheetVersionId`。新增規則 RC-RDR-10、RC-SRR-11、RP-BND-04，都在狀態檢查之前。`ExportReport` 沒給 `reportType` 時依 RC-RPT-01 回 `BAD_REQUEST`（原本由 dto 回 `VALIDATION_ERROR`）。
    - **查詢參數的列舉（H-5）**：新增 RC-LST-02、RC-ACD-05、SB-LST-05，不認得的值回 `BAD_REQUEST`，在角色檢查之後；sampling-batch 的錯誤代碼新增 `BAD_REQUEST`。規格的輸入型別不改，行為以 `http` 步驟的範例表達。
    - **讀不進來的查詢參數（H-7）**：實測是 500 `INTERNAL_ERROR`（草稿事實 8 推測是沒有外殼的 400，更正）。少了必填的 `role` 是沒有外殼的 400。這三個範例產生的回應會被 `specs/` 的 HTTP 契約擋下，所以照第 10 點的作法：建構 PR 修好之後，由 D-2 的修法 PR 二加入，連同第 11 點的登記。
    - **review-project、score-sheet 的請求端**：這兩個目錄的範例是格式 v1，不能寫 `http` 步驟。D-2 只做 review-case、sampling-batch；`ReviewProjectController`、`ScoreSheetController` 與它們的請求 dto 維持暫准，「這兩個目錄的範例升級到格式 v2」另立題目，排在 E 之後。第 11 點 H-12「E 做完後沒有暫准的列」改為：除了這兩個 controller 與它們的請求 dto。
    - 紅的範例 8 個加進 `known-test-failures.txt`，由建構 PR 移除。

### Relationship / Evidence

- **起因**：負責人 2026-11-25 同意的問題側立法順序的第四個切片（D、E）。D-061 第 8 點要求立法時一併寫 `http.yaml`，review-case（D-066～D-084）、sampling-batch（D-086）立法時沒有寫。
- **草案與實測**：`docs/harness/39-http-interfaces-common-draft.md`（main = `69a90a8`）。第九節是實測：本機臨時把每一筆回應記下來（用完已還原），跑完整的 `./gradlew test`。第 3、5、6 點是實測發現的。
- **與既有裁決的關係**：修訂 D-061 第 3 點（第 5、6 點）、D-073 第 3 點（第 7 點）；延伸 D-058、D-074；D-084 的提交明細規則不變。

### Mapping

- `specs/README.md` 第七節；`services/quality-inspection-service/src/test/java/com/tzuchi/his/quality/inspection/acceptance/http/`（`JsonShape`、`HttpContract`、`HttpContractEvaluator` 與測試）
- `spec-draft/review-case/http.yaml`、`spec-draft/sampling-batch/http.yaml`、`spec-draft/README.md`
- `specs/review-case/usecases.yaml`（`CaseSummary.createdAt`）、`specs/review-case/examples.yaml`、`specs/sampling-batch/examples.yaml`
- `services/quality-inspection-service/known-test-failures.txt`
- `docs/harness/25-topic-backlog.md`、`docs/harness/39-http-interfaces-common-draft.md`、`docs/harness/README.md`
- 後續：建構 PR、修法 PR 二（契約移到 `specs/`）、D-2、E

---

## D-089 — review-project、score-sheet 的格式 v2 與請求端

### Status

`accepted`（2026-11-25，負責人對 `docs/harness/40-project-scoresheet-request-side-draft.md` 的 V-1～V-8 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 V-n）。

1. **分批（V-1 選 A）**：第 3 點是行為變更，所以分三個 PR：修法 PR 一（升級、規則、範例；紅的凍結）→ 建構 PR → 修法 PR 二（登記）。
2. **升級到格式 v2（V-2）**：`specs/review-project/`、`specs/score-sheet/` 的三個檔案改成 `spec_version: 2`，只改 `spec_lint` 要求的 7 處：
   - `ProjectVersion.qualityThreshold` 的 `range` 刪除，RP-CRT-03 已經涵蓋。
   - `RP-INV-04` 的 `enforced_by` 刪除，內容移到註解。
   - `success.output` 改成 use case 的 `output.fields`。
   - `input_note` 移到註解。
   - `not_covered` 的 `rules: [emits]` 改成 `item: 事件`。

   範例的寫法與行為不變。實測：兩個目錄 84 個範例照 v2 執行全部通過。
3. **本文的列舉（V-3 選 A）**：比照 D-088 第 13 點（H-5），`medicalRecordTypes`、`scoreType`、`requiredRule` 的轉換從 controller 移進 use case，順序依 D-024。代碼維持 `BAD_REQUEST`，兩個 `usecases.yaml` 新增這個錯誤代碼。
   - 新增 RP-CRT-04、RP-UPD-05、SS-UPD-13。SS-UPD-13 與 SS-UPD-04 同一步（六相位命令裡驗證輸入的那一步）。
   - RP-CRT-04、RP-UPD-05 排在各自的狀態與其他輸入的檢查之前（在角色、載入、院區範圍之後）：那些檢查在 domain 裡，use case 要先把字串轉成列舉才能交給 domain。草稿沒有寫位置，這是實作時確認的。
   - 行為變更：沒有權限的角色帶不認得的值，從 400 變成 403。
   - 規格的輸入型別不改，行為以 `http` 步驟的範例表達。
4. **經過 HTTP 的成功範例（V-4）**：review-project 4 個（建立、更新、綁定、列表）、score-sheet 3 個（建立、更新、列表）。
5. **建立專案的回應（V-5）**：照程式。controller 建立後以 `GetReviewProjectDetail` 取得 `status`，不改。
6. **登記（V-6）**：修法 PR 二把 `ReviewProjectController`、`ScoreSheetController` 與 5 個請求 dto 登記為已立法，問題側不再有 `grandfathered` 的列。`law/coverage.txt` 裡已刪除的兩個 dto（#175）的註解一併刪除。
   - 追記（2026-11-25，負責人決定）：暫准的目錄列一律刪除，不改成已立法。之後不在清單內的問題側新檔案由 `law-check` 判為未通過，要先以修法列進清單。指向已不存在檔案的列一併刪除。
7. **事件的驗證（V-7 選 A）**：本裁決不補。兩個目錄的 `not_covered` 維持「事件不由範例驗證」，另立題目。程式在綁定評分表時發出 `ScoreSheetBoundToProject`，規格沒有宣告，一併列進該題。
8. **題目清單（V-8）**：D-088 與本題移到已完成；新增「review-project、score-sheet 的事件驗證」。

### Relationship / Evidence

- **起因**：D-088 第 13 點。這兩個目錄的範例是格式 v1，不能寫 `http` 步驟，請求端無法立法。
- **草案與實測**：`docs/harness/40-project-scoresheet-request-side-draft.md`（main = `f1d332e`）。格式升級是實測的：本機改成 v2，跑 `spec_lint` 與完整測試，用完還原。
- **與既有裁決的關係**：延伸 D-065（格式 v2.0）、D-074（格式 v2.1）、D-088 第 13 點；第 3 點是行為變更。

### Mapping

- `specs/review-project/`、`specs/score-sheet/` 的 `model.yaml`、`usecases.yaml`、`examples.yaml`
- `services/quality-inspection-service/known-test-failures.txt`
- `law/coverage.txt`（修法 PR 二）
- `docs/harness/40-project-scoresheet-request-side-draft.md`、`docs/harness/25-topic-backlog.md`、`docs/harness/README.md`
- 後續：建構 PR、修法 PR 二

---

## D-090 — review-project、score-sheet 的事件驗證

### Status

`accepted`（2026-11-25，負責人對 `docs/harness/41-project-scoresheet-events-draft.md` 的 E-1～E-7 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 E-n）。

1. **驗證到什麼程度（E-1 選 A）**：每支會發事件的 use case 至少一個成功的範例寫 `emits`，`with` 驗證事件屬於哪一筆資料、哪個院區。兩個目錄 `not_covered` 的「事件不由範例驗證」刪除。
2. **事件的屬性（E-2 選 A）**：比照 review-case，事件類別補上規格詞彙的 getter，事件的內容與稽核紀錄不變。
   - 專案的五個事件：`projectId`（即 `entityId`）。
   - 評分表的三個事件：`scoreSheetId`（即 `entityId`）、`projectId`。
3. **沒有變更的成功也發事件（E-3 選 A）**：照程式立法。啟用已啟用的專案、停用已停用的專案、空的評分表更新，都發出對應的事件；範例寫 `emits`。`no_change: true` 指的是資料沒有變更，不是不發事件。
4. **綁定評分表的事件（E-4 選 A）**：`BindScoreSheetToProject` 的 `success.emits` 宣告 `ScoreSheetBoundToProject`。事件類別補上 `projectId`、`scoreSheetVersionId` 的 getter（後者是現在 `detail` 裡 `scoreSheetId` 的值）；`detail` 的鍵名照舊。
5. **`domain-events.md`（E-5）**：補上 `ReviewProjectDraftUpdated`、`ScoreSheetBoundToProject` 兩節；九個事件的「最低必要欄位」照第 2、4 點寫。
6. **`occurredAt`（E-6 選 A）**：本裁決不處理。所有事件的 `occurredAt` 取系統時間，範例的時鐘控制不到，跨所有 aggregate，另立題目。
7. **分批與題目清單（E-7）**：修法 PR（規格、範例、`domain-events.md`；用到新 getter 的範例一開始是紅的，凍結）→ 建構 PR（getter）。題目清單：本題移到已完成，新增「事件的發生時間」。

### Relationship / Evidence

- **起因**：D-089 第 7 點。
- **草案與實測**：`docs/harness/41-project-scoresheet-events-draft.md`（main = `cf2a0b6`）。第 1～3 點的事實是實測的：本機在 20 個成功的範例加上 `emits: []`，從失敗訊息讀出實際發出的事件。
- **與既有裁決的關係**：延伸 D-065（`emits`）、D-089；第 3 點補充 `no_change` 的意思。沒有行為變更。

### Mapping

- `specs/review-project/usecases.yaml`（`BindScoreSheetToProject` 的 `success.emits`）、`specs/review-project/examples.yaml`、`specs/score-sheet/examples.yaml`
- `docs/02-ddd/domain-events.md` §4
- `services/quality-inspection-service/known-test-failures.txt`
- `docs/harness/41-project-scoresheet-events-draft.md`、`docs/harness/25-topic-backlog.md`、`docs/harness/README.md`
- 後續：建構 PR

## D-091 — 後端定為 Java 17

### Status

`accepted`（2026-11-26，負責人先前已決定與 CI 一致，定為 17，見 `docs/harness/25-topic-backlog.md` 待辦第 6 題；2026-11-26 排為下一題）

### Decision

1. **版本**：後端的原始碼與位元組碼定為 Java 17，與 CI（`.github/workflows/backend-check.yml` 的 `java-version: '17'`）一致。
2. **寫法**：`build.gradle` 以 `java { sourceCompatibility, targetCompatibility }` 宣告 17，編譯參數加 `release 17`。用較新的 JDK（例如本機的 21）編譯時，也不能用到 17 以後才有的 API。不使用 Gradle toolchain，不要求本機另裝 JDK 17。
3. **文件**：`services/quality-inspection-service/CLAUDE.md`、`README.md`、`.github/copilot-instructions.md`、`.ai/project-context.yaml` 的 Java 版本改成 17。`docs/superpowers/plans/`、`docs/handoffs/` 是歷史紀錄，不改。
4. **不在本裁決內**：Spring Boot、Gradle、Flyway 的版本不變。D-045 第 2 點提到「Flyway 10 以上需要 Java 17」，升級 Flyway 主版本另立題目。

### Relationship / Evidence

- **起因**：`build.gradle` 宣告 `sourceCompatibility = '11'`，但 D-075 之後 `Instant` 解析 `+08:00` 需要 JDK 12 以上，JDK 11 上 `assigns_a_reviewer` 失敗；CI 與本機都已經用 JDK 17 以上。
- **驗證**（2026-11-26，本機 Windows，JDK 21）：`./gradlew clean test` 1788 個測試、0 個失敗；`QualityInspectionApplication.class` 的 major version 是 61（Java 17）。
- 沒有行為變更，程式不用改，不需要建構 PR。

### Mapping

- `services/quality-inspection-service/build.gradle`
- `services/quality-inspection-service/CLAUDE.md`、`services/quality-inspection-service/README.md`、`.github/copilot-instructions.md`、`.ai/project-context.yaml`
- `docs/harness/25-topic-backlog.md`

## D-092 — 事件的發生時間與 id 由 use case 決定

### Status

`accepted`（2026-11-26，負責人對 `docs/harness/42-event-occurred-at-draft.md` 的 O-1～O-6 全部照建議裁決；第 6 點的分批依起草後的查證補充，見該點）

### Decision

點號對應草稿的題號（第 n 點是 O-n）。

1. **時間在哪裡決定（O-1 選 A）**：`DomainEvent` 的 `occurredAt` 由發出事件的 use case 傳入，取 use case 注入的 `Clock`。同一支 use case 以同一個時間寫入 aggregate 與事件。`domain` 不再取系統時間。
2. **`eventId`（O-2 選 A）**：一起改，由 use case 以 `IdGenerator` 產生並傳入。範例不比對 `eventId`。
3. **同時間的順序（O-3 選 A）**：稽核紀錄加寫入序號（`audit_trail.sequence_no`，由資料庫產生，Flyway migration）。`GetCaseLifecycle` 依 `occurredAt`、序號遞增；`ListAuditTrails` 依 `occurredAt`、序號遞減。同時間的紀錄依發出的順序（遞減時相反）。規則是 RC-LCY-05、RC-AUD-04。
4. **範例（O-4 選 A）**：`review-case` 新增兩個範例：`lifecycle_records_when_each_event_occurred`（`advance` 之後的時間）、`audit_trails_share_the_time_of_one_use_case`（抽選一次發出的四個事件時間相同）。修法時是紅的，凍結在 `known-test-failures.txt`，建構 PR 解凍。範例比對清單不比順序，同時間的順序列進 `not_covered`，由建構 PR 的整合測試驗證，格式不改。`ListAuditTrails` 的 `from`、`to` 不在本裁決內。
5. **儀表板的「現在」（O-5 選 A）**：逾期件數的「現在」改用注入的 `Clock`，不取資料庫的時間。逾期的規則仍不立法（D-087 第 5 點），`deferred_behaviors` 改寫現況。正式環境中「現在」從資料庫伺服器的時間變成應用程式伺服器的時間。
6. **分批（O-6）**：
   1. 修法 PR：本裁決、規格（RC-LCY-05、RC-AUD-04、範例、`not_covered`、`deferred_behaviors`）、`domain-events.md`、`known-test-failures.txt`、題目清單、草稿。
   2. 建構 PR：`DomainEvent` 新的建構子與 32 個事件類別、use case 傳入時間與 id、稽核序號與 migration、排序、儀表板；整合測試；解凍範例。
   3. **起草後的查證**：驗收範例執行器的測試 `AcceptanceWorldTest`（律法，gate）有一個測試用事件，呼叫 `DomainEvent` 原本的建構子。建構 PR 不能改律法（P4），所以原本的建構子在建構 PR 先保留、標為 `@Deprecated`，只給這個測試用；`main` 的程式全部改用新的建構子。之後再一組 PR：修法 PR 讓該測試改用新的建構子，建構 PR 刪除原本的建構子，並把 `DomainEvent` 的兩筆違規從 ARCH-02 基線移除。

### Relationship / Evidence

- **起因**：D-090 第 6 點；題目清單 2026-11-26 的順序。
- **草案與實測**：`docs/harness/42-event-occurred-at-draft.md`（main = `49181ac`）。第二節第 1 項是實測的：範例時鐘下，稽核紀錄的 `occurredAt` 是系統時間，`detail` 的 `dueAt` 跟著範例時鐘。
- **建構的本機驗證**（2026-11-26，JDK 21，分支 `build/d092-event-clock`）：`./gradlew test` 1788 個測試、0 個失敗；拿掉序號的排序後，順序的整合測試失敗。
- **與既有裁決的關係**：延伸 D-065（範例時鐘）、D-075（時間是 `Instant`）；修正 D-087 第 5 點「現在取資料庫的時間」的現況。ARCH-02 的基線在第 6 點之 3 的建構 PR 才縮短。

### Mapping

- `specs/review-case/usecases.yaml`（RC-LCY-05、RC-AUD-04）、`specs/review-case/examples.yaml`、`specs/review-case/model.yaml`（`deferred_behaviors`）
- `docs/02-ddd/domain-events.md` 第二節第 8 點
- `services/quality-inspection-service/known-test-failures.txt`
- `docs/harness/42-event-occurred-at-draft.md`、`docs/harness/25-topic-backlog.md`、`docs/harness/README.md`
- 後續：建構 PR；之後的修法 PR 與建構 PR（第 6 點之 3）
- 進度（2026-11-26）：修法 PR #182、建構 PR #183 已合併；第 6 點之 3 的修法 PR 改 `AcceptanceWorldTest` 的測試用事件，接著是刪除原本建構子的建構 PR

## D-093 — `api-spec.md` 照 HTTP 契約修正（抽選的回應與請求、一律 null 的欄位）

### Status

`accepted`（2026-11-26，負責人對 `docs/harness/43-api-spec-gap-draft.md` 的 G-1～G-7 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 G-n）。本裁決只改文件，程式、前端、`http.yaml` 都不動；行為沒有變更。

1. **執行抽選的回應（G-1 選 A）**：`api-spec.md` §9.3 照程式寫成 `201`、`{ batchId }`。成功代表批次已是 `COMPLETED`（D-086 第 1 點），件數從批次詳情讀取。
2. **重跑的回應（G-2 選 A）**：§9.4 照程式寫成 `201`、`{ batchId }`（新批次的 id）；原批次從新批次的 `retryOfBatchId` 讀取。成功的重跑目前走不到，等母體來源的介接再檢視。
3. **請求本文（G-3 選 A）**：§9.2、§9.3 刪除 `{ "mode": "MANUAL" }`，寫明不讀請求本文、執行模式一律是 `MANUAL`。排程抽選要做時另立題目。
4. **`rereviewContext.initialReviewerName`（G-4 選 A）**：維持一律 null（`specs/review-case/http.yaml` 已寫成 `'null'`），`api-spec.md` 寫明改用 `initialReviewerId`。要從人員目錄取名稱時另立題目。
5. **`previewReady`、`previewStats`（G-5 選 A）**：維持一律 `false`、null，§9.1 寫明預覽的結果是頁面自己的狀態（UI-006 頁面規格第三節）。
6. **範圍（G-6 選 A）**：沒有回應 dto 的端點、`Page` 與 `{ items }` 的統一不在本裁決內，留在題目清單。
7. **分批（G-7）**：一個修法 PR（本裁決、`api-spec.md`、題目清單、草稿）。沒有建構 PR，沒有新的範例。

### Relationship / Evidence

- **起因**：D-088 第 2 點（契約照程式，與 `api-spec.md` 不同的地方記在題目清單）。
- **草案**：`docs/harness/43-api-spec-gap-draft.md`（main = `8e2a1c9`）。事實是讀程式與文件，沒有另外實測；HTTP 的實際回應由 D-088 的 `http.yaml` 範例驗證。前端（`sampling.service.ts`、複審頁、抽選執行頁）與程式一致。

### Mapping

- `docs/03-contracts/api-spec.md` §9.1～§9.4、§10（複審醫師的盲審投影）
- `docs/harness/43-api-spec-gap-draft.md`、`docs/harness/25-topic-backlog.md`、`docs/harness/README.md`

## D-094 — 不開放改版、多角色拒絕定案、移除 `latestRevisionSummary`（HTTP 契約的過渡形狀）

### Status

`accepted`（2026-11-26，負責人先定方向，再對 `docs/harness/44-versions-and-pending-draft.md` 的 V-1～V-3、M-1、L-1、L-2 與分批全部照建議裁決。同一份草稿的逾期（O-1～O-6）另由 D-095 立法）

### Decision

**專案版本管理（V-1～V-3）**

1. **不開放改版**：專案與評分表發布之後不再改版；要改就建立新的專案。行為已由既有規則涵蓋（專案的更新、綁定、發布在已發布時拒絕；評分表的更新、發布在 `PUBLISHED` 時拒絕；一個專案只有一份評分表，只有 `DRAFT` 的專案能建立評分表），不加新規則。
2. **評分表的三項待立法改成不做**：`freezeVersion`、`snapshotForSubmission`、建立新的草稿版本，從 `specs/score-sheet/model.yaml` 的 `deferred_behaviors` 移除。
3. **品質線與權重取自目前的版本（D-069）改成定案**：發布後的版本不會再變，專案目前的版本就是案件建立時的版本，兩者沒有差別；從 `specs/review-case/model.yaml` 的 `deferred_behaviors` 移除。範例做不出差別，不加範例。
4. **抽選的快照（V-3 選 A）**：快照不需要用來鎖定版本；快照的內容與保存方式仍等 D-011，留在 `specs/sampling-batch/model.yaml` 的 `deferred_behaviors`，改寫理由。
5. **沒有被呼叫的程式（V-2 選 A）**：建構 PR 刪除 `ReviewProject.prepareDraftVersion()`、`ProjectVersion.nextDraft()` 與它們的單元測試。
6. **D-068 第 4 點的未決事項**（啟用中的專案準備新版本之後，抽選要拒絕還是用最後一個已發布的版本）：不開放改版，這個情況不會發生。`ExecuteSamplingUseCase` 的版本未發布檢查保留為防線。

**多角色的讀取授權（M-1）**

7. **定案**：同時持有兩個以上角色的使用者，讀案件內容（案件詳情、提交明細、修正歷史）一律 `ACCESS_DENIED`。這是定案，不是暫時的作法；D-035 第 5 點「未定多角色合成不放寬」、D-055 第 7 點「未裁決」以本點更正。稽核的兩個查詢照 RC-LCY-01、RC-AUD-01 遮罩，不變。規格已經立法為拒絕，行為沒有變更，不加範例。
8. **文件與程式訊息**：`permission-matrix.md`、`api-spec.md` 改寫「unknown」的說法；建構 PR 把程式的訊息改成不帶「pending」。

**`latestRevisionSummary`（L-1、L-2）**

9. **移除（L-1 選 A）**：從 SYSTEM_ADMIN 的案件詳情移除；metadata 白名單是七欄：`caseId`、`caseStatus`、`projectName`、`hospitalId`、`reviewerId`、`rereviewerId`、`updatedAt`。D-036、D-037 的八欄以本點更正。`RC-DTV-04`、`api-spec.md`、`permission-matrix.md`、UI-010 頁面規格一起改；範例 `admin_reads_case_metadata_only` 用 `only` 列出七欄。執行器把 null 與沒有欄位視為相同，這個範例移除前後都通過，欄位是否移除由 HTTP 契約判斷。
10. **HTTP 契約的過渡形狀（L-2 選 A）**：閘門支援 `variants` 的形狀另有 `transition: D-nnn`。標記的形狀不檢查涵蓋，每筆回應仍要剛好符合一種形狀；報告列出過渡中的形狀與觀察次數（沒有評估的項目要列出，不算通過）。起因：契約是封閉的對應表、涵蓋要求每種形狀都被觀察到，增刪欄位沒有「修法 PR → 建構 PR」的路（草稿第四節的實測）。用法寫在 `specs/README.md` 第七節。

**分批**

11. **本題的順序**：
    1. 修法 PR：本裁決、閘門（`acceptance/http/` 與測試）、`specs/README.md`、`http.yaml`（案件詳情的 `metadata-with-summary`、`metadata` 兩種形狀都標 `transition: D-094`）、`RC-DTV-04` 與範例、三個 `model.yaml`、文件、題目清單、草稿。
    2. 建構 PR：第 5 點、第 8 點的程式訊息、移除 `latestRevisionSummary` 的輸出。
    3. 修法 PR：刪除 `metadata-with-summary`，拿掉 `metadata` 的 `transition`。
12. **題目清單**：本題的第一批標為進行中；逾期另列為 D-095。

### Relationship / Evidence

- **起因**：題目清單待辦第 1 題；負責人 2026-11-26 先定的方向。
- **草案與實測**：`docs/harness/44-versions-and-pending-draft.md`（main = `8a5e26b`）。第四節的實測：在案件詳情加一種沒有這個欄位的形狀，完整執行時閘門擋下「沒有觀察到這種形狀的成功回應」。
- **閘門的驗證**（本機）：`HttpContractEvaluatorTest` 新增 4 個測試（過渡中的形狀不檢查涵蓋但會列出、仍參與比對、其他形狀照常檢查涵蓋、`transition` 必須是裁決編號）；把「略過過渡中的形狀」拿掉之後，第一個測試失敗。
- **與既有裁決的關係**：更正 D-035 第 5 點、D-036、D-037、D-055 第 7 點；結束 D-068 第 4 點、D-069 留下的版本問題；延伸 D-061、D-088（HTTP 契約）。

### Mapping

- `services/quality-inspection-service/src/test/java/com/tzuchi/his/quality/inspection/acceptance/http/`（`HttpContract`、`HttpContractEvaluator`、`HttpContractReport`、`HttpContractEvaluatorTest`）
- `specs/README.md` 第七節、`specs/review-case/http.yaml`、`specs/review-case/usecases.yaml`（RC-DTV-04）、`specs/review-case/examples.yaml`、`specs/review-case/model.yaml`、`specs/score-sheet/model.yaml`、`specs/sampling-batch/model.yaml`
- `docs/03-contracts/api-spec.md`、`docs/02-ddd/permission-matrix.md`、`docs/05-ui/ui-page-spec-ui010案件詳情頁.md`
- `docs/harness/44-versions-and-pending-draft.md`、`docs/harness/25-topic-backlog.md`、`docs/harness/README.md`
- 後續：建構 PR；第 11 點之 3 的修法 PR；D-095（逾期）
- 進度（2026-11-26）：修法 PR #187、建構 PR #188；第 11 點之 3 的修法 PR 刪除 `metadata-with-summary`、拿掉 `transition`，`http.yaml` 不再有過渡中的形狀

## D-095 — 逾期的定義

### Status

`accepted`（2026-11-26，負責人先定方向「重新定義後立法」，再對 `docs/harness/44-versions-and-pending-draft.md` 第二節的 O-1～O-6 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 O-n）。規則是 `RC-DSH-09`。

1. **定義（O-1 選 A）**：逾期 = 目前階段的期限早於現在。
   - 初審階段（`PENDING_INITIAL_REVIEW`、`INITIAL_REVIEW_IN_PROGRESS`）看初審期限 `dueAt`。
   - 複審階段（`PENDING_REREVIEW`、`REREVIEW_IN_PROGRESS`）在已指派複審醫師時看複審期限；還沒指派時不算。
   - 其他狀態（`SELECTED_PENDING_ASSIGNMENT`、`RETURNED`、`INITIAL_REVIEW_COMPLETED`、`CLOSED`）不算逾期；`CANCELLED` 本來就不算進任何件數（D-087 第 4 點）。
2. **邊界（O-2 選 A）**：期限早於現在才算，剛好等於不算。「現在」取注入的時鐘（D-092 第 5 點）。
3. **重開後的期限（O-3 選 A）**：重開不改初審期限；期限已過的案件重開後立刻算逾期，管理者可以用改派給新的期限。
4. **比率（O-4 選 A）**：`overdueRate` = 逾期件數 ÷ `totalCases`，`totalCases` 是 0 時是 0（RC-DSH-08，與 D-087 第 6 點相同）。
5. **範例（O-5 選 A）**：`dashboard_overdue_by_state`（八種狀態在兩個期限都過了之後）、已指派複審的複審期限、複審階段不看初審期限、等於期限與晚一秒的邊界、重開後保留期限，共 13 個。現在的程式算錯的凍結在 `known-test-failures.txt`，建構 PR 解凍。
6. **其他出口（O-6）**：逾期只出現在儀表板與匯出的 `summary`（RC-RPT-12 引用 RC-DSH-09）；案件清單、詳情不顯示逾期，本裁決不新增。
7. **分批**：修法 PR（本裁決、規則、範例、`known-test-failures.txt`、`deferred_behaviors` 與 `not_covered`、`api-spec.md`、題目清單）→ 建構 PR（儀表板的查詢）。

### Relationship / Evidence

- **起因**：D-087 第 5 點（逾期不立法，等裁決）；D-094 的草稿第二節。
- **事實**：草稿第二節，讀程式，沒有實測。現在的算法是「初審期限早於現在而且不是 `CLOSED`」，不看複審期限。
- **建構的本機驗證**（2026-11-26，JDK 21，分支 `build/d095-overdue`）：新的查詢加上本裁決的 13 個範例全部通過；不加範例時 `./gradlew test` 0 個失敗。
- **與既有裁決的關係**：結束 D-087 第 5 點；延伸 D-092 第 5 點（時鐘）。

### Mapping

- `specs/review-case/usecases.yaml`（RC-DSH-09、RC-RPT-12 的引用）、`specs/review-case/examples.yaml`、`specs/review-case/model.yaml`（`deferred_behaviors`）
- `docs/03-contracts/api-spec.md`（儀表板）
- `services/quality-inspection-service/known-test-failures.txt`
- `docs/harness/25-topic-backlog.md`
- 後續：建構 PR

---

## D-096 — 回應 dto 與列表的形狀（維持現況、寫成規則，ARCH-06）

### Status

`accepted`（2026-11-26，負責人對 `docs/harness/45-response-dto-and-list-shape-draft.md` 的 P-1～P-8 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 P-n）。本裁決結束 D-093 第 6 點留下的兩件。HTTP 的行為沒有變更，`specs/` 的 HTTP 契約不動。

1. **直接輸出 application 物件的端點（P-1 選 A）**：13 個端點維持現況，不改成回應 dto。形狀由封閉的 HTTP 契約保護（D-088 第 8 點）。之後有「application 要演進、HTTP 要凍結」的實際需求時，只做受影響的端點。
2. **application 與 reporting 不得依賴 Jackson（P-2 選 A）**：新增架構規則 ARCH-06，範圍是 `application`、`reporting` 對 `com.fasterxml.jackson` 的任何依賴（標註、`ObjectMapper` 都算）。既有的 3 個讀取模型共 4 處標註凍結在基線，只擋新增：
   - `ReviewCaseDetailView`：`getUpdatedAt()`、`isInitialReviewFixed()` 的 `@JsonIgnore`。
   - `CaseDetailMetadataView`：`metadata()` 的 `@JsonValue`。
   - `WhitelistedSubmissionDetailView`：類別上的 `@JsonIgnoreProperties`。

   `domain` 不在範圍內：事件用 `ObjectMapper` 產生稽核的 `detail`（D-080 第 5 點），現在凍結會把新事件推回拼字串。等題目清單的「事件的 `detail` 改成結構化」做完，再把 `domain` 納入。
3. **用 `Map` 組回應的端點（P-3 選 A）**：7 個端點維持現況。
4. **`ScoreSheetController` 的回傳型別（P-4 選 A）**：7 個方法的 `ResponseEntity<?>` 改成具體的 `ResponseEntity<ApiResponse<…>>`。不新增類別，HTTP 的行為不變。由建構 PR 處理。
5. **列表的形狀（P-5 選 A）**：`Page` 與 `{ items }` 不統一。規則：
   - **有分頁的列表**：`data` 是 `{ content, page, size, totalElements, totalPages }`。`page` 從 0 起算。目前是 `GET /review-cases`、`GET /sampling-batches`、`GET /audit-trails`。
   - **沒有分頁的列表**：`data` 是 `{ items }`，一次回全部。目前是 `GET /review-projects`（D-062 第 1 點）、`GET /score-sheets`（D-050 第 7 點）。
   - 新的列表端點依有沒有分頁選其中一種，不新增第三種寫法。
6. **例外（P-6 選 A）**：下列維持現況，是第 5 點的已知例外，不作為新端點的先例。
   - `POST /reports/export`：`{ reportType, rows, summary, page, size, totalElements, totalPages }`。它是報表的回應，不是一般的列表。
   - `GET /review-cases/{caseId}/assignment-candidates`、`GET /review-cases/{caseId}/lifecycle`：`data` 直接是陣列。
7. **契約的寫法（P-7 選 A）**：`Page` 的形狀在各 `http.yaml` 維持各寫一次，不擴充共用形狀的格式。
8. **分批（P-8）**：
   1. 修法 PR：本裁決、ARCH-06（規則、違規樣本、凍結基線）、`api-spec.md` §3.7 與 §9.5、§10.1、§14.2 的回應說明、題目清單、草稿。
   2. 建構 PR：第 4 點。

### Relationship / Evidence

- **起因**：D-088 第 8、9 點（程式不動、兩種列表並存，要不要改另立題目）；D-093 第 6 點（留在題目清單）。
- **草案**：`docs/harness/45-response-dto-and-list-shape-draft.md`（main = `1244182`）。事實是讀程式、契約與文件，沒有實測；HTTP 的實際回應由 `http.yaml` 的比對閘門驗證。
- **ARCH-06 的本機驗證**（2026-11-26，JDK 17）：違規樣本測試通過（3 個違規樣本被報出，2 個合規對照沒有）；基線建立後 `./gradlew test` 通過；暫時在 `SamplingPreviewResult` 加上 `@JsonInclude`，`ArchitectureRulesTest#arch06NoJacksonInApplicationOrReporting` 失敗，還原後通過。
- **與既有裁決的關係**：結束 D-093 第 6 點；延伸 D-088 第 8、9 點；D-050 第 7 點、D-062 第 1 點不變。

### Mapping

- `services/quality-inspection-service/src/test/java/com/tzuchi/his/quality/inspection/architecture/`（`ArchitectureRules`、`ArchitectureRulesTest`、`ArchitectureRuleSamplesTest`、`samples/jackson/`）
- `services/quality-inspection-service/src/test/resources/archunit_store/`（ARCH-06 的基線）
- `docs/03-contracts/api-spec.md` §3.7、§9.5、§10.1、§14.2
- `docs/harness/45-response-dto-and-list-shape-draft.md`、`docs/harness/25-topic-backlog.md`、`docs/harness/README.md`
- 後續：建構 PR（第 4 點）；題目清單「事件的 `detail` 改成結構化」

---

## D-097 — 建構不得先於它依據的裁決併入主線

### Status

`accepted`（2026-11-26，負責人對 `docs/harness/46-build-after-ruling-draft.md` 的 B-1～B-8 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 B-n）。

1. **用閘門擋（B-1 選 B）**：改到程式的建構 PR 必須宣告它依據的裁決，`law-check` 檢查宣告的裁決已經在 **base** 的 `decision-log.md` 生效。修法 PR 還沒合併時，它新增的裁決不在 base，依據它的建構 PR 過不了；修法合併之後自動放行。
2. **宣告寫在提交訊息（B-2 選 A）**：
   - 提交的**標題**裡出現的每一個裁決編號（`D-nnn`）都算宣告。沿用既有的慣例，例如 `build: D-095 逾期看目前階段的期限`。
   - 位數與 `decision-log.md` 裡的編號不同的代號不算裁決（例如標題裡的批次「D-1」）。這一條是回放歷史時發現後補上的，見 Evidence。
   - 標題沒有裁決編號時，提交訊息要有一行 `Ruling: none — <理由>`（第 3 點）。
   - 提交訊息本文裡提到的裁決編號不算宣告。
3. **沒有對應裁決的建構（B-3 選 A）**：允許。清理、純重構、升級相依套件在提交訊息寫 `Ruling: none — <理由>`，理由必填。`law-check` 通過，報告列為提醒，在 GitHub 上顯示為 warning，由負責人在合併前看。修缺陷有依據（程式不符合既有的規格），宣告那條規則所在的裁決，不是 `none`；這一點寫在給 AI 的指示，閘門不判斷。
4. **範圍（B-4 選 A）**：差異裡有「律法與文件以外的檔案」的建構 PR。只改文件、只縮短基線的 PR 不需要宣告。修法 PR 不檢查（它本來就不能夾帶程式）。
5. **以 PR 為單位（B-5 選 A）**：`merge-base..head` 之間所有非 merge 提交的宣告合起來看。至少要有一個宣告；宣告的每一個裁決都要生效。merge 提交的訊息不算。
6. **「生效」的定義（B-6 選 B）**：裁決的標題在 base 的 `decision-log.md` 裡，而且狀態是 `accepted`。狀態是該裁決的段落中 `Status` 標題之後第一個非空行開頭、用反引號括起來的字。`superseded` 或讀不到狀態都算沒有生效。
7. **啟用（B-7 選 A）**：`law/manifest.txt` 加上 `@build-ruling required`。沒有這一行時判決程式的行為不變。本裁決的修法 PR 合併之後，下一個 PR 起生效（CI 的判決程式與清冊都取自 base）。
8. **分批（B-8）**：一個修法 PR，沒有建構 PR（`harness-core/` 整個是律法）：
   - `harness-core/law_check.py` 與測試，版本 0.9.0；`harness-core/README.md`、`law/README.md`。
   - `law/manifest.txt`（啟用）。
   - 給 AI 的指示：`AGENTS.md` §5.0.1、`CLAUDE.md`。其他工具的指示檔（Copilot、Kiro 等）留給 `03-harness-plan.md` 的 2-4 期。
   - `03-harness-plan.md` 義務對照表 P4 的現況、題目清單、草稿。

### 這個機制擋不到的

1. 宣告了不相干但存在的裁決編號。
2. 把有依據的建構宣告成 `Ruling: none`（會出現在提醒裡）。
3. 改了行為、但沒有範例涵蓋那個行為的建構。要靠擴大範例的涵蓋。
4. 直接推送到 `main`，或用管理員權限繞過保護規則。
5. 裁決已在 base，但建構做的事超出裁決的範圍。

### Relationship / Evidence

- **起因**：D-096 的修法 PR #194 等簽章時先做了建構（#195）。#195 被擋下是因為分支刻意疊在 #194 上；負責人 2026-11-26 指出應該由閘門擋，並把這題排在題目清單最前。
- **草案**：`docs/harness/46-build-after-ruling-draft.md`（main = `5d1f462`）。
- **缺口的實測**（2026-11-26，本機）：把 #195 的修改做成一個從 `main` 開出來的提交（不疊在 #194 上，標題是 `build: D-096 第 4 點…`）。0.8.0 的判決程式判為建構 PR、通過；同一個提交在啟用新規則之後未通過，理由是「D-096 不在 base 的 docs/01-requirements/decision-log.md」。這個提交沒有推送。
- **回放歷史**（2026-11-26，本機，淺層複製看得到的 53 個已合併 PR）：把新規則套到每一個 PR 合併前的 base 與 head。
  - 修法 PR 27 個：不檢查，結果不變。
  - 建構 PR 24 個：2 個只改文件，不需要宣告；21 個有宣告而且裁決都已在當時的 base 生效，通過；1 個未通過（#175，清理沒有使用的 dto，沒有宣告），依第 3 點應該寫 `Ruling: none`。
  - 2 個無法評估（#142、#143，淺層複製的邊界找不到 merge-base）。
  - 第一次回放有 2 個誤判（#169、#172）：標題「D-088 D-1 …」「D-088 D-2 …」的批次代號被當成裁決編號。因此補上第 2 點的位數規則，重跑後消失。
- **測試**：`python3 -m unittest discover -s harness-core/tests`，227 個通過（原本 203 個，新增 `BuildRulingTest` 24 個）。
- **`decision-log.md` 的狀態**：96 個裁決都讀得出狀態（`accepted` 93、`superseded` 3）。草稿事實 12 說 D-013～D-016 的寫法不同，查證後只是 `Status` 標題與狀態之間沒有空行，不需要整理。
- **與既有裁決的關係**：延伸 D-060（涵蓋清單的啟用方式）；對應 MGD 的 P4、P6。

### Mapping

- `harness-core/law_check.py`、`harness-core/tests/test_law_check.py`、`harness-core/VERSION`、`harness-core/README.md`
- `law/manifest.txt`、`law/README.md`
- `AGENTS.md` §5.0.1、`CLAUDE.md`
- `docs/harness/03-harness-plan.md` 第三節、`docs/harness/46-build-after-ruling-draft.md`、`docs/harness/25-topic-backlog.md`、`docs/harness/README.md`
- 後續：其他工具的指示檔（2-4 期）；訂定 harness 的有界主張時引用「擋不到的」五項

---

## D-098 — 事件的 `detail` 改成結構化，序列化移到稽核的寫入端

### Status

`accepted`（2026-11-27，負責人對 `docs/harness/47-event-detail-draft.md` 的 E-1～E-8 全部照建議裁決；第 6 點的範圍在動工前再確定）

### Decision

點號對應草稿的題號（第 n 點是 E-n）。本裁決不改變任何對外的行為：稽核資料表、稽核查詢的回應、HTTP 契約、前端都不動；`specs/` 的規格與範例不動。

1. **範圍（E-1 選 A）**：有 `detail` 的事件全部改成帶結構化的資料，不再自己產生 JSON 字串；序列化移到 `AuditTrailListener`。做完後 `domain` 不依賴 Jackson。起草時數到的是 27 個事件（17 個 `String.format`、4 個字串相加、5 個 `ObjectMapper`、1 個由 use case 組好字串傳入），以動工時的盤點為準。
2. **型別（E-2 選 A）**：`DomainEvent` 的 `detail` 是 `Map<String, Object>`，保留建立的順序，基底存成不可變的副本。
   - 「哪些資料進稽核紀錄、鍵叫什麼」留在 domain 的事件（D-070、D-071 裁決過的內容不變）；「怎麼變成字串」是 infrastructure 的事。
   - 允許的值：字串、整數、`BigDecimal`、布林、`null`。不開放巢狀結構，需要時另外裁決。
3. **輸出逐字相同（E-3 選 A）**：寫進稽核表的字串與現在逐字相同，包含鍵的順序、數字的格式（例如 `10.00`）、跳脫的寫法。例外有兩個，都是修正：
   1. 原本會寫出不合法 JSON 的情況（值裡有引號、反斜線、換行而沒有跳脫），改為合法的 JSON。
   2. 字串欄位的值是 null 時，原本以 `String.format("\"%s\"", …)` 輸出帶引號的字串 `"null"`，改為 JSON 的 `null`（2026-11-29 負責人裁決）。讀稽核紀錄的人原本分不出「值是 null」與「值是字串 null」；改了之後與現在 5 個以 Jackson 產生 `detail` 的事件一致。不用空字串 `""`：它會和真的輸入了空字串混在一起。第 4 點的特徵測試要釘住現在的 `"null"`，並寫明重構之後的預期值是 `null`。
4. **特徵測試（E-4 選 A）**：動工前先補測試，對每一個有 `detail` 的事件建一個實例，把現在的 `detail` 字串寫成預期值；要包含有小數的分數、整數的分數、`null`、含引號與換行的文字。測試先在現在的程式上全綠，重構之後仍然全綠（第 3 點的例外另外寫明）。放在律法以外的測試目錄。
5. **序列化（E-5 選 A）**：`AuditTrailListener` 用專屬的、設定固定的 `ObjectMapper`，不用 Spring 容器裡共用的那一個。稽核的格式不受 HTTP 輸出設定的影響。
6. **基底建構子（E-6 選 A，範圍待定）**：方向是直接把參數的型別從 `String` 換成 `Map<String, Object>`，只留一個建構子，這樣律法裡的 `acceptance/AcceptanceWorldTest`（傳 `null`）不用改。**是否一次改完全部事件、PR 怎麼切，負責人 2026-11-27 指示在真的動工前再確定**；動工前由建構者提出範圍，負責人確認後才開始。若確認的範圍需要新舊建構子並存，`AcceptanceWorldTest` 要先以修法修改（D-092 第 6 點之 3 的作法）。
   - `CaseClosedWithoutRereviewEvent` 改成由事件自己從 `finalScore` 建立 `detail`，不再由 `CloseWithoutRereviewUseCase` 傳字串。
7. **閘門（E-7 選 A）**：建構完成後，ARCH-06（D-096）的範圍加上 `domain`：`domain`、`application`、`reporting` 都不得依賴 Jackson。另以修法 PR 處理。
8. **分批（E-8）**：
   1. 修法 PR 一：本裁決（`decision-log.md`、題目清單、草稿）。沒有規格、範例、閘門的修改。
   2. 建構 PR：第 4 點的特徵測試先行；基底、事件、`CloseWithoutRereviewUseCase`、`AuditTrailListener`、受影響的測試；`docs/02-ddd/domain-events.md` 的說明。依 D-097，要等修法 PR 一合併。
   3. 修法 PR 二：第 7 點。

### 查到的潛在缺陷

`SamplingBatchFailedEvent` 以 `String.format("{\"failureReason\":\"%s\"}", failureReason)` 產生 `detail`，`failureReason` 是自由文字，內容有引號、反斜線或換行時會寫出不合法的 JSON。目前沒有任何行為會產生失敗的批次（D-086 第 1、2 點），走不到；母體來源的介接之後會走到。負責人 2026-11-27 決定不另外止血，由本裁決的建構一併修正（第 3 點的例外）。**母體來源的介接若先於本裁決的建構，要先修這一處。**

### Relationship / Evidence

- **起因**：D-096 起草時查到 `domain` 有 5 個事件依賴 Jackson（`45-response-dto-and-list-shape-draft.md` 第六節）；D-096 第 2 點因此把 `domain` 留在 ARCH-06 的範圍之外。
- **第 3 點之 2 的來源**：建構前的唯讀查證 `docs/harness/47a-event-detail-prebuild-check.md`（PR #219）第二節的 a：`String.format` 的 `"%s"` 遇到 null 輸出 `"null"`，Jackson 的 Map 輸出 `null`，所以改成 Map 之後不是逐字相同。負責人 2026-11-29 裁決以 null 比對，於本修法 PR 簽章前加入條文。
- **草案**：`docs/harness/47-event-detail-draft.md`（main = `5d1f462`）。事實是讀程式、規格與測試，沒有實測；事件的分類用字串樣式掃過，只打開看了其中 11 個檔案。沒有確認的項目在草稿第七節，動工時要確認。
- **律法現況**：`specs/review-case/examples.yaml` 有 11 處直接比對 `detail` 的字串，涵蓋 8 種 action（`ASSIGNED`、`REOPENED`、`REASSIGNED`、`SUBMITTED`、`REREVIEW_SUBMITTED`、`CASE_CLOSED_WITHOUT_REREVIEW`、`RETURNED`、`CANCELLED`）。這些範例不動，重構後必須照常通過。
- **第 6 點的範圍**（2026-12-04 負責人確認）：一次改完全部 27 個事件，只留一個建構子；切成兩個建構 PR——#235 只有特徵測試（`domain/EventDetailCharacterizationTest`），#236 是重構本體。動工時的盤點與起草時相同：事件類別 32 個，有 `detail` 的 27 個（`String.format` 17、字串相加 4、`ObjectMapper` 5、由 use case 傳入字串 1）。
- **建構的結果**（#236，2026-12-04）：
  - `DomainEvent` 的 `detail` 是 `Map<String, Object>`，新增 `detailOf(...)`；序列化在 `infrastructure/audit/AuditDetailJson`（專屬的 `ObjectMapper`）。`domain` 底下搜尋 `jackson` 是 0 筆。
  - 寫進稽核表的字串：特徵測試只改了第 3 點的兩種例外共 6 個預期值（5 處 `"null"` 變 `null`；`SamplingBatchFailed` 的 `failureReason` 變成合法的 JSON）。特徵測試沒有逐欄列出 null：所有原本用 `String.format` 或字串相加的字串欄位，值是 null 時都從 `"null"` 變成 `null`。
  - 不允許的值、重複或不成對的鍵丟 `IllegalStateException`（ARCH-03 不准 `domain` 丟 `IllegalArgumentException`；這是事件類別寫錯，不是輸入錯）。
  - 其他測試讀事件 `detail` 的地方照舊比對字串，先經過 `AuditDetailJson`。
  - 本機 `./gradlew test --rerun-tasks`：1630 個測試方法，失敗 0；`specs/review-case/examples.yaml` 裡直接比對 `detail` 的範例照常通過。
  - 稽核表裡已有的舊資料沒有轉換，新舊資料在 null 的寫法上不一致。
- **修法 PR 二**（第 7 點，2026-12-04）：ARCH-06 的範圍加上 `domain`，規則的名稱改成「ARCH-06 domain、application 與 reporting 不得依賴 Jackson」。
  - 違規樣本：原本的合規對照 `AllowedDomainEventUsesObjectMapper` 改成違規樣本 `DomainEventUsesObjectMapper`；新增兩個合規對照（`AllowedDomainEventCarriesMap`、infrastructure 的 `AllowedAuditWriterUsesObjectMapper`）。
  - 凍結基線：`stored.rules` 裡這條規則的鍵跟著名稱改；基線的內容（`application` 既有的 4 處）沒有變，`domain` 沒有既有違規。
  - 本機 `./gradlew test --tests '*Architecture*'`：10 個測試方法，失敗 0。完整的測試以修法 PR 的 CI 為準。
- **沒有驗證的**：對執行中的系統與真實資料庫的行為。
- **與既有裁決的關係**：延伸 D-080 第 5 點（`detail` 以 JSON 序列化產生）；D-070、D-071、D-078 的 `detail` 內容與遮罩不變；第 7 點延伸 D-096 第 2 點；依 D-097 的順序（修法在前）。

### Mapping

- `docs/harness/47-event-detail-draft.md`、`docs/harness/25-topic-backlog.md`、`docs/harness/README.md`
- 後續（建構 PR）：`domain/common/DomainEvent.java`、`domain/**/event/`、`application/reviewcase/CloseWithoutRereviewUseCase.java`、`infrastructure/audit/AuditTrailListener.java`、`docs/02-ddd/domain-events.md`
- 後續（修法 PR 二）：`architecture/ArchitectureRules.java` 的 ARCH-06、違規樣本

---

## D-099 — 前端與 HTTP 契約之間的閘門；前端閘門的設定列為律法

### Status

`accepted`（2026-11-27，負責人對 `docs/harness/50-frontend-contract-gate-draft.md` 的 G-1～G-10 全部照建議裁決；指示第 9 點先做）

### Decision

點號對應草稿的題號（第 n 點是 G-n）。本裁決的修法 PR 只做第 9 點（批 0）；其餘各點是之後各批的依據。

1. **作法（G-1 選 A）**：前端的回應型別由 HTTP 契約（`specs/*/http.yaml`）產生，檢查放在編譯期。不另外寫執行期的形狀比對器（後端已經有一個，同一份律法不要有兩個實作）。打真實後端的 E2E 另立題目（第 8 點）。
2. **產生器（G-2 選 A）**：放在前端（`frontends/quality-inspection-frontend/tools/contract/`），用 Node 寫，讀 repo 根目錄的 `specs/`。產生器是閘門的一部分，列為律法（第 9 點）。它要有自己的測試。
3. **產生的型別（G-3 選 A）**：每個端點一個型別；有 `variants` 的端點是各形狀的聯集，每一種形狀另有名稱。可為 null 的欄位是 `T | null`；字面值 `'null'` 是 `null`；列舉取自 `model.yaml`。
4. **契約改了之後前端什麼時候跟上（G-4 選 A）**：
   - 產生的型別檔提交進 repo，代表前端目前跟上的契約版本。型別檔不是律法：建構 PR 重新產生它。
   - 另有一份**落後清單** `frontends/quality-inspection-frontend/contract-lag.txt`，列出型別檔與現行契約不同的端點。類別是 `baseline`：新增或改寫行要修法紀錄與簽章，只刪除行免修法。
   - 閘門的規則：實際落後的端點必須與清單完全相同。契約改了卻沒有登記、前端已經跟上卻沒有刪掉那一行，都不通過。
   - 修法 PR 改 `http.yaml` 時，在同一個 PR 加上受影響的端點；建構 PR 重新產生型別、修好前端之後刪掉。
   - 清單的格式：一行一個端點，`方法 路徑`，可以加上形狀的名稱與造成落後的裁決；`#` 開頭是註解。
5. **假回應（G-5 選 A）**：測試的假回應經過一個有型別的輔助函式，型別由端點與形狀決定；多一個欄位或少一個必填的欄位，編譯就失敗。前提是 E2E 的檔案要有型別檢查（現在沒有）。
6. **涵蓋（G-6 選 A）**：前端呼叫的端點，契約的每一種形狀至少要有一個假回應。先只列出沒有的，清空之後改成擋下。
7. **請求這一邊（G-7 選 A）**：這一輪只做列舉（由 `model.yaml` 產生）。查詢參數與請求本文的型別另外處理。
8. **打真實後端的 E2E（G-8 選 A）**：另立題目。先把既有的三頁流程放進 CI，再擴充角色與情境。
9. **前端閘門的設定列為律法（G-9 選 A，先做）**：`frontend-check` 執行的是 PR 帶來的 `package.json` 裡的指令；原本前端只有 `CLAUDE.md` 是律法，把指令換成空殼就能讓檢查直接通過。`law/manifest.txt` 新增：
   - `gate`：`package.json`、`package-lock.json`、`angular.json`、`tsconfig*.json`、`karma.conf.js`、`playwright.config.ts`、`webpack.config.js`、`src/test.ts`、`e2e/tsconfig.json`（第 5 點會新增）、`tools/contract/`（第 2 點的產生器）。
   - `baseline`：`contract-lag.txt`（第 4 點）。
   - 後三項的檔案現在還不存在，先登記路徑。
   - 代價：之後新增或升級前端的相依套件、改 npm 指令，都要修法紀錄與簽章。與後端的 `build.gradle` 相同。
10. **分批（G-10）**：
    - 批 0：本裁決與第 9 點的清冊（本修法 PR）。
    - 批 1：E2E 的型別檢查（`e2e/tsconfig.json`、檢查的指令）。批 0 合併之後它改到律法路徑，是修法 PR。
    - 批 2：產生器與測試；產生列舉與回應的型別。修法 PR（產生器是 gate）。
    - 批 3：service 的回應型別換成產生的型別；有型別的輔助函式；既有的假回應改寫。建構 PR。
    - 批 4：落後清單與比對、涵蓋的清單，接進 `frontend-check`。修法 PR。

### 這個機制擋不到的

1. 前端自己的行為錯誤（導覽、少送參數）：要靠執行得到的測試。
2. 假回應的型別對、但值在那個情境不合理。
3. 契約本身是錯的（漏網紀錄 E-10、E-11：契約照著有缺陷的程式立法）。前端會忠實地跟著。
4. 落後清單裡的端點：清掉之前，前端編譯在舊的契約上。
5. 請求的參數與本文（第 7 點）。

### Relationship / Evidence

- **起因**：漏網紀錄 E-04、E-05。2026-11-27 一天之內在前端找到六個同一類的缺陷（前端的測試用自己寫的假回應，全綠；對真實的後端行為不對），都是人工讀程式找到的。
- **草案**：`docs/harness/50-frontend-contract-gate-draft.md`（main = `98d97ab`）。
- **第 9 點的實驗**（2026-11-27，本機，沒有推送）：
  - 修法之前：一個提交把 `package.json` 的 `typecheck`、`test:unit:ci`、`test:e2e` 改成 `echo skipped`。`law_check.py --base origin/main` 判為建構 PR，通過。
  - 修法之後（以本修法 PR 的提交為 base）：同樣的提交判為修法 PR，未通過（沒有修法紀錄）。
- **沒有驗證的**：「指令換成空殼之後 `frontend-check` 會是綠的」是從 workflow 的內容推得的，沒有真的開 PR。產生器沒有試寫。
- **與既有裁決的關係**：延伸 D-061、D-088（後端的 HTTP 契約）到前端；第 4 點比照已知失敗清單（D-066 第 5 點）；依 D-097 的順序。對應 MGD 的 P10、P6。

### Mapping

- `law/manifest.txt`
- `docs/harness/50-frontend-contract-gate-draft.md`、`docs/harness/25-topic-backlog.md`、`docs/harness/README.md`、`docs/harness/03-harness-plan.md` 第三節
- 後續：批 1～批 4；打真實後端的 E2E（另立題目）

---

## D-100 — `SYSTEM_ADMIN` 的案件列表與匯出照白名單收斂

### Status

`accepted`（2026-11-27，負責人對 `docs/harness/49-admin-case-list-whitelist-draft.md` 的 W-1～W-6、W-9 照建議、W-7 照修正後的建議、W-8 判斷匯出也是缺陷；對 `docs/harness/51-admin-export-whitelist-draft.md` 的 X-1 選 B、其餘照建議裁決。依 X-8 併成同一個裁決）

第 10 點的後兩項不在草稿裡，是寫條文時才發現的；負責人 2026-11-27 另外裁決：兩項都照建議。

### Decision

1. **白名單以誰為準（W-1）**：`permission-matrix.md` §5.1（D-036）。它是上限：端點可以只給其中一部分，不可以給清單以外的案件欄位。
2. **案件列表的欄位（W-2）**：操作者是 `SYSTEM_ADMIN` 時，每一筆只有 `caseId`、`batchId`、`hospitalId`、`status`、`reviewerId`、`rereviewerId`、`dueAt`，加上第 4 點的標記。拿掉 `projectId`、`medicalRecordType`、`sourceCaseKey`、`createdAt`、`assignedAt`。只刪減：白名單允許的 `projectName`、`updatedAt` 這次不補。
3. **狀態的名稱（W-3）**：列表與匯出都叫 `status`，兩種形狀同名；它就是白名單的 `caseStatus`。
4. **視角的標記（W-4）**：列表的兩種形狀都保留 `projectionType`（`FULL`、`METADATA_ONLY`）。它不是案件的資料，不受白名單管。
5. **列表的篩選（W-7，修正後）**：`SYSTEM_ADMIN` 帶 `medicalRecordType` 時不採用（當成沒有給）。`projectId` 照常採用：它是參照，而且 `projectName` 本來就在白名單裡。畫面上讓使用者用名稱選專案是另一題（題目清單「專案的選擇器」）。
6. **列表的院區（W-6）**：`SYSTEM_ADMIN` 列出所有院區的案件；輸入有 `hospitalId` 時只列出那個院區的（D-047）。程式原本就是這樣，這次補上規則與範例。
7. **匯出的欄位（X-1 選 B、X-2）**：操作者是 `SYSTEM_ADMIN` 時，每一列只有 `caseId`、`hospitalId`、`status`、`reviewerId`、`rereviewerId`、`createdAt`、`closedAt`。
   - 拿掉 `projectId`。
   - 分數的處理改了：原本是 `initialScore`、`finalScore` 輸出 null、`maskedFields` 列出它們（D-055 第 6 點、D-087 第 8 點的 RC-RPT-07）；現在這三個欄位都不輸出。RC-RPT-08～11 不適用於 `SYSTEM_ADMIN`。
   - 白名單新增 UI-017 的頁面延伸：`createdAt`、`closedAt`。
8. **規格的輸入**：`ListReviewCases` 的輸入照程式補齊（原本只寫了 `batchId`、`status`，程式另外收七個）。`page`、`size` 的預設值與上限這次沒有寫成規則。
9. **統計摘要（X-3）**：匯出的 `summary` 不變，與儀表板相同，不在收斂的範圍。
10. **契約的寫法（W-5、X-4）**：`GET /review-cases`、`POST /reports/export` 改用 `variants`，兩種形狀 `full`、`metadata`。
    - `full` 是原本的形狀，一個字都沒有改。
    - **只有新的 `metadata` 標 `transition: D-100`**（草稿寫的是新舊都標）。舊的形狀沒有要刪，其他角色的回應一直符合它，沒有理由停掉它的涵蓋檢查。這一項不在草稿裡，負責人另外裁決照建議。
    - **空的陣列**（這一項不在草稿裡，負責人另外裁決照建議）：兩種形狀只差在陣列的項目，空的一頁（`content: []`、`rows: []`）會同時符合兩種。比對器原本把「同時符合不只一種形狀」一律判為違反（D-088 第 6 點），照草稿寫的契約會讓每一個空的列表回應都失敗。修正比對器：符合的幾種形狀只差在這筆回應裡是空的陣列的項目時，不算違反，也不計入任何一種形狀的觀察。只認物件欄位底下的陣列；形狀完全相同的兩種、或除了空的陣列以外還有別處分不出來的，仍然算違反。寫進 `specs/README.md` 第七節。
    - 沒有採用的作法：在分頁的外殼加一個標記讓空的一頁也分得出來（會動到 D-096 第 5 點的列表形狀，而且是對所有角色加欄位）；在契約的格式加上「陣列項目層的 `variants`」（比對器與 D-099 的產生器都要懂，改動大得多）。
11. **規則與範例（W-6、X-5）**：
    - 新增 RC-LST-03（欄位）、RC-LST-04（院區）、RC-LST-05（篩選）。
    - RC-RPT-07 改寫成第 7 點。草稿 X-5 另列的新規則併進 RC-RPT-07，因為兩條的條件相同。
    - 範例：列表新增 10 個（use case 層 7 個，其中 2 個是各展開成兩列的矩陣；`http` 步驟 3 個）；匯出改寫 2 個、新增 2 個 `http` 步驟的。欄位的範例以 `admin` 身分、用 `only` 封閉每一筆。兩個 `http` 步驟的範例回空的列表，讓真實的回應走到第 10 點的比對規則。
    - 現在的程式會讓其中 7 個失敗（列表 4 個、匯出 3 個），凍結在 `known-test-failures.txt`，建構 PR 解凍。其餘的現在就是綠的（院區、`projectId` 的篩選、其他角色的 `medicalRecordType`）。
12. **權限矩陣（X-7）**：§4 的頁面進入表補上 UI-015、UI-017；§5.1 補上 UI-017 的延伸與五點說明（白名單是上限、各端點的規則在哪裡、`status` 的名稱、視角的標記、篩選）。
13. **前端（X-6、W-9）**：由建構 PR 處理。
    - 案件列表頁：metadata 模式的表格沒有來源案件、病歷類型兩欄；不顯示病歷類型的篩選。
    - 匯出頁：表格與 CSV 依回應的形狀決定欄位，metadata 形狀沒有「專案」「初審分數」「最終分數」三欄（原本是顯示「已遮罩」）。
    - 頁面規格 UI-009 §4.3、§4.4、§11.2 與 UI-017 §1、§3.4、§5.2、§7、§8 已在本修法 PR 改好。
14. **問題側的新類別**：`law/coverage.txt` 登記四個還不存在的檔案。`ReviewCaseMetadataSummary`、`ExportMetadataRow` 是 metadata 形狀的類別；`ReviewCaseListItem`、`ExportRowView` 是兩種形狀共用的介面，建構沒有用到的在第 15 點的修法 PR 二刪掉。新類別不得依賴 Jackson（D-096 的 ARCH-06）。類別怎麼寫沒有試寫過。
15. **分批（W-9、X-8）**：
    1. 修法 PR 一（本 PR）。
    2. 建構 PR：後端的列表與匯出；解凍 7 個範例；前端（第 13 點）。
    3. 修法 PR 二：`http.yaml` 拿掉兩個 `transition`；`law/coverage.txt` 刪掉沒有用到的介面。
16. **前端的落後清單（D-099 第 4 點）**：這次改了兩個端點的契約，依 D-099 應該在同一個 PR 登記進 `contract-lag.txt`。那個檔案與比對的程式都還不存在（D-099 批 4），這次沒有建立；批 4 建立清單時要包含 `GET /review-cases metadata D-100`、`POST /reports/export metadata D-100`（建構 PR 已經讓前端跟上的話就不用）。

### 這次的規則與範例擋不到的

1. use case 層的 `only` 與 `absent` 把 null 與「沒有這個欄位」視為相同。「欄位不存在」要靠 HTTP 契約封閉的 `metadata` 形狀證明；它在過渡期間不檢查涵蓋，到修法 PR 二才算數。
2. 空的陣列不計入任何一種形狀：一個端點若只回過空的列表，兩種形狀都不會被觀察到，涵蓋的檢查會指出來，但這筆回應本身不會被擋。
3. 白名單允許、端點沒有給的欄位（`projectName`、`updatedAt`）：之後有人加上，`only` 與契約會擋，要再修法。這是刻意的。
4. `SYSTEM_ADMIN` 讀得到、但這次沒有回頭核對的端點：草稿 49 事實 12 是依規格的 `actor.roles` 列的，沒有對照 controller。

### Relationship / Evidence

- **起因**：漏網紀錄 E-10（列表）、E-11（匯出）。D-088 把 HTTP 契約「照程式」立法時，把多給欄位的現況寫成了律法；D-055、D-056、D-057、D-087 只裁決了分數的遮罩。
- **草案**：`docs/harness/49-admin-case-list-whitelist-draft.md`、`docs/harness/51-admin-export-whitelist-draft.md`（main = `98d97ab`）。事實是讀程式、規格、契約與文件得到的，沒有對執行中的系統實測。
- **本機驗證**（2026-11-27，JDK 17，`./gradlew test`）：
  - 本修法 PR 的內容：1825 個測試，失敗的 7 個與 `known-test-failures.txt` 相同，建置成功；HTTP 契約的報告沒有問題，兩個 `metadata` 形狀列為過渡中（觀察到 0 次）。
  - 7 個失敗的範例，訊息都只有預期的那幾項：列表是「有清單以外的屬性 `projectId`、`medicalRecordType`、`sourceCaseKey`、`createdAt`、`assignedAt`」（還沒指派的案件沒有 `assignedAt`），篩選是「選不到任何一筆」，匯出是「有清單以外的屬性 `projectId`、`maskedFields`」。範例裡其他的斷言在現在的程式上都成立。
  - 第 10 點的比對規則，先寫測試：加上 4 個單元測試後有 2 個失敗（空的陣列被判為違反），改比對器後全過；原有的「兩種形狀完全相同」仍然被擋。
  - 對照實驗：暫時停用新的比對規則再跑全部的測試，HTTP 契約的報告多出 2 個擋下的問題，就是那兩個回空列表的範例（`GET /review-cases`、`POST /reports/export`「同時符合不只一種形狀（full、metadata）」）；還原後消失。在加上這兩個範例之前，測試裡沒有任何空的列表經過 HTTP，停用規則時報告是乾淨的，也就是原本的測試測不到這件事。
  - `spec_lint.py` 通過。
- **2026-12-04 建構時補的範例**：建構之後 `SYSTEM_ADMIN` 的匯出不再有 `maskedFields`。原本 `full` 形狀裡「`maskedFields` 不是空的」只由 `SYSTEM_ADMIN` 走 HTTP 的範例觀察到，建構一做，HTTP 契約的報告就擋下「`POST /reports/export`（full）：陣列 `$.data.rows[].maskedFields` 從未觀察到非空」。補一個走 HTTP 的範例 `exports_masked_scores_of_an_open_case_over_http`（管理者匯出還可能指派複審的案件，RC-RPT-08）。它斷言的是既有的行為，在建構之前的程式上也成立。本機把建構與這個範例一起跑：`./gradlew test` 失敗 0 個，HTTP 契約的報告問題 0，兩個 `metadata` 形狀各觀察到 2 次。
- **2026-12-04 修法 PR 二**：建構（#232）已併入主線。`specs/review-case/http.yaml` 拿掉 `GET /review-cases` 與 `POST /reports/export` 的 `metadata` 形狀上的 `transition: D-100`，兩個形狀從此受涵蓋檢查。本機疊在建構上拿掉之後跑 `./gradlew test --rerun-tasks`：1600 個測試方法，失敗 0，不需要再加範例。`law/coverage.txt` 登記的四個類別（第 14 點）建構都用到了，沒有要刪的。前端已跟上（案件列表頁、匯出頁）。
- **沒有驗證的**：對執行中的系統的行為；案件列表的表格元件隱藏兩欄沒有單元測試。
- **與既有裁決的關係**：
  - 落實 D-036 的白名單；延伸它的頁面延伸（UI-017）。
  - **改動 D-055 第 6 點、D-087 第 8 點**對 `SYSTEM_ADMIN` 的作法（分數從「null 加 `maskedFields`」改成「欄位不輸出」）；其他角色不變。
  - **修正 D-088 第 6 點**的比對規則（空的陣列）；照 D-094 第 10 點用 `transition`，但只標新的形狀。
  - D-042、D-047（院區）、D-096 第 5 點（列表的形狀）不變。
  - 依 D-097：建構 PR 要等本裁決併入主線。

### Mapping

- `specs/review-case/usecases.yaml`（`ListReviewCases`、`ExportReport`、`output_types`）、`specs/review-case/examples.yaml`、`specs/review-case/http.yaml`、`specs/README.md` 第七節
- `services/quality-inspection-service/src/test/java/com/tzuchi/his/quality/inspection/acceptance/http/`（`HttpContractEvaluator`、`JsonShape`、`HttpContractEvaluatorTest`）
- `services/quality-inspection-service/known-test-failures.txt`、`law/coverage.txt`
- `docs/02-ddd/permission-matrix.md` §4、§5.1；`docs/03-contracts/api-spec.md` §3.6、§10.1、§15.2；`docs/05-ui/` 的 UI-009、UI-017
- `docs/harness/12-escaped-defects.md`、`docs/harness/25-topic-backlog.md`、`docs/harness/README.md`、兩份草稿
- 後續：建構 PR、修法 PR 二；題目清單「專案的選擇器」「`SYSTEM_ADMIN` 讀得到的查詢必須有封閉的範例（`spec_lint.py`）」

---

## D-101 — 審查醫師從案件取得評分表的題目

### Status

`accepted`（2026-11-28，負責人對 `docs/harness/52-reviewer-score-sheet-items-draft.md` 的 R-1～R-8 全部照建議裁決。裁決前負責人指示先讀 D-033 確認：D-033 保護的是初審的答案、分數、評語與可以反推的衍生資訊，題目定義不在內，題目的 `weight` 沒有被討論過，沒有新的發現）

第 7 點的五項不在草稿裡，是寫條文時才決定的。2026-12-04 負責人確認：第 1 項改為「多角色照常讀取」（原本是拒絕；理由與改法見第 7 點之 1），其餘四項同意。

### Decision

點號 1～6 對應草稿的 R-1～R-6。規則是 `RC-CSS-01`～`RC-CSS-05`。

1. **題目從哪裡給（R-1 選 A）**：新增一支以案件為範圍的查詢 `GetReviewCaseScoreSheet`，HTTP 是 `GET /review-cases/{caseId}/score-sheet`。後端用案件的評分表版本找到評分表，回傳章節與題目。**不做 snapshot**：不開放改版之後（D-094 第 1、3 點），評分表目前的版本就是案件建立時的版本。
2. **誰可以讀（R-2）**：`HOSPITAL_MANAGER`、`AUDITOR`（院區內）；`REVIEWER` 要是本案的初審醫師或提交過本案的初審；`REREVIEWER` 要是本案目前的複審醫師或提交過本案的複審，否則 `ACCESS_DENIED`（`RC-CSS-02`，條件與案件詳情的 `RC-DET-02` 相同）。`SYSTEM_ADMIN` 不在這支查詢的角色裡，得到 `ROLE_DENIED`；它要看題目定義用既有的章節查詢（D-050 第 7 點）。
3. **給哪些欄位（R-3 選 A）**：與章節查詢相同——章節的 `sectionId`、`title`，題目的 `itemId`、`code`、`title`、`scoreType`、`maxScore`、`weight`、`requiredRule`、`conditionExpression`。題目的 `weight` 照給：D-033 保護的是初審的作答、分數、評語與衍生資訊，題目定義不含任何人的作答；D-051 擔心的專案品質線與初審、複審的權重不在這支查詢的回應裡。
4. **不算讀過完整初審（R-4）**：這支查詢不寫入讀取者紀錄（`RC-CSS-04`）。讀過題目的人之後仍然可以被指派為本案的複審醫師，不會得到 `REREVIEWER_HAS_READ_INITIAL`。
5. **不限案件的狀態（R-5）**：還沒有分派、已結案、已取消的案件都可以讀（`RC-CSS-03`）。結案之後顯示已提交的內容仍然需要題目的名稱。
6. **回應（R-6）**：`{ caseId, scoreSheetVersionId, sections }`。`scoreSheetVersionId` 是案件的評分表版本，與案件詳情作業情境裡的同名欄位是同一個值。
7. **草稿沒有、寫條文時才決定的（2026-12-04 負責人確認）**：
   1. **多角色照常讀取**（`RC-CSS-01`、`RC-CSS-02`、`RC-CSS-06`）：
      - 同時具備兩個以上角色的操作者，只要其中一個角色符合讀取的條件就通過，回應與單一角色相同；沒有一個角色符合時 `ACCESS_DENIED`。院區範圍先檢查。
      - `SYSTEM_ADMIN` 不在這支查詢的角色裡，它的跨院區讀取（D-042、D-047）不適用：同時具備 `SYSTEM_ADMIN` 與其他角色的人，院區照操作者的院區判斷，不同時 `HOSPITAL_SCOPE_MISMATCH`。
      - **理由**：醫院會有同時是初審與複審醫師的人（負責人 2026-12-04 確認）。多角色拒絕（D-035 第 5 點、D-094 第 7 點）保護的是初審的內容不被複審醫師以別的角色讀到（D-033）；題目裡沒有初審的資訊，這個保護在這支查詢沒有作用，拒絕只會讓這些醫師拿不到題目。同一個案件的初審與複審不會是同一人，由 D-017（`REREVIEWER_SAME_AS_REVIEWER`）在指派與改派複審醫師時擋下，本裁決不另立規則。
      - **起草時的版本**是拒絕（與案件詳情的 `RC-DET-01` 一致）。負責人 2026-12-04 改為本點。
      - **案件詳情、提交明細、修正歷史仍然拒絕多角色**（D-094 第 7 點不變）。這些醫師讀不到案件詳情，作業頁仍然開不了；多角色的讀取授權另立一題重新討論（第 14 點）。
   2. **`RC-DET-03` 不適用**：案件詳情拒絕「以其他角色登入、但是本案目前或曾經的複審醫師」的人（D-035、D-055），因為完整的詳情會洩漏初審。題目裡沒有初審的資訊，所以這支查詢照常成功（`RC-CSS-05`）。第 1 項處理「同時」持有多個角色，本項處理「換角色登入」，理由相同。
   3. **新的端點在 HTTP 契約裡怎麼先立法**：比對閘門原本要求每個端點至少觀察到一次成功回應，`transition`（D-094 第 10 點）只能標在已有端點的某一種形狀上，所以全新的端點沒有辦法先於程式寫進契約。改比對器（它是 gate）：只有一種形狀的端點，`success` 可以整個標 `transition: D-nnn`；每一種形狀都在過渡中的端點，沒有觀察到成功回應不算涵蓋問題；觀察到的每一筆回應仍然要符合契約；報告列出它與符合形狀的次數。有 `variants` 的端點照舊寫在各個形狀上。沒有採用的作法：契約等建構之後才補（那樣建構的時候端點沒有契約，違反先立法）。
   4. **走 HTTP 的範例延到修法 PR 二**：端點還沒有建構時，對它發請求得到的是框架的 404，本文不是 JSON，比對器判為「回應不是單一 JSON 文件」。所以本修法 PR 只有 use case 層的範例；修法 PR 二拿掉 `transition` 時，加上走 HTTP 的範例（用 `two_item_sheet_case`，讓 `conditionExpression` 的 null 與非 null、兩層陣列的非空都被觀察到）。
   5. **找不到評分表不立規則**：案件一定有評分表版本（專案要綁定評分表、發布、啟用才能抽選）。找不到屬於資料毀損，沒有任何行為做得出來，不寫規則、不加錯誤代碼。
      - **2026-12-04 建構時的更正**：案件要到開始初審時才把版本記在自己身上；在那之前（還沒有分派、還沒有開始、沒有開始就取消）案件自己的版本是空的。這時「案件的評分表版本」是專案綁定的版本，也就是開始初審時會記下的那一個。範例本來就這樣預期（`assigned_reviewer_reads_the_case_score_sheet` 等），建構照範例實作。結論不變：一定找得到。
8. **既有裁決的註記**：D-050 第 7 點「`REVIEWER`／`REREVIEWER` 不開放（審查時用案件的 snapshot）」、D-051「評分依據來自案件的 snapshot（D-011）」——醫師的題目來源改為本裁決的查詢。兩個裁決的其他內容不變：章節查詢仍然不開放給醫師，醫師仍然不能讀專案與抽選批次。
9. **範例**：17 個，都在 use case 層。成功的 9 個（本案的初審醫師、兩題的評分表逐欄比對、目前的複審醫師、結案的案件由稽核讀、取消的案件由管理者讀、讀過題目之後仍可被指派複審、以其他角色登入的複審醫師、多角色的初審醫師、多角色的複審醫師）；拒絕的 8 個（沒有被指派的初審醫師、還沒有被指派的複審醫師、沒有被指派的多角色、別的院區的多角色、別的院區的 `SYSTEM_ADMIN` 兼管理者、`SYSTEM_ADMIN`、別的院區、案件不存在）。現在沒有這支 use case，17 個都凍結在 `known-test-failures.txt`。
10. **涵蓋清單**：登記建構 PR 要建立的兩個類別（`GetReviewCaseScoreSheetUseCase`、`ReviewCaseScoreSheetView`）。HTTP 的入口加在已立法的 `ReviewCaseController`。類別怎麼寫沒有試寫過；沒有用到的在修法 PR 二刪掉。
11. **文件**：`permission-matrix.md` §5 的補充、`api-spec.md` 新增 §10.2.1 並在 §8.6 加註、UI-012 與 UI-013 的頁面規格把「透過 snapshot 呈現」改成這支查詢並列進對應的 API、`specs/README.md` 第七節。
12. **分批**：修法 PR 一（本裁決）→ 建構 PR（後端：use case、controller 的入口，解凍 17 個範例；依 D-097 要等本裁決併入主線）→ 修法 PR 二（`http.yaml` 拿掉 `transition`、加上走 HTTP 的範例、刪掉沒有用到的涵蓋清單項目）。前端的作業頁（題目區、唯讀時顯示已提交的內容）要先寫頁面規格，另立一題。
13. **題目清單**：本題列入進行中。
14. **另立一題：多角色的讀取授權**（負責人 2026-12-04 指示）：重新討論 D-094 第 7 點，讓同時是初審與複審醫師的人能讀自己負責的案件（案件詳情、提交明細、修正歷史），同時維持盲審（D-033）。要處理的：角色怎麼合併（取聯集、依案件中的身分、由請求指定這次的角色）、`SYSTEM_ADMIN` 加其他角色時的院區與視圖、讀取者紀錄（D-055）由哪個角色觸發。列入題目清單待辦，尚未起草。

### Relationship / Evidence

- **起因**：2026-11-28 前後端全流程實測的 X-01（`docs/review/e2e-live-backend-run-2026-11-28.md`）。在真實的後端上，初審醫師開始初審之後畫面沒有題目，提交得到 422 `REQUIRED_ITEMS_NOT_ANSWERED`；初審醫師呼叫 `GET /score-sheets/{id}/sections` 得到 403 `ROLE_DENIED`。
- **原因**：D-050 第 7 點、D-051 都假設醫師從案件的 snapshot 取得評分依據；snapshot 沒有實作，D-094 第 2、4 點裁決不做。假設落空之後沒有人回頭補。這不是程式違反律法，是律法缺一塊。
- **草稿**：`docs/harness/52-reviewer-score-sheet-items-draft.md`（main = `02811a3`）。事實來自讀裁決、規格、頁面規格，加上一次實測。
- **本機驗證**（2026-11-28，JDK 17）：
  - 比對器，先寫測試：加上 4 個單元測試後有 3 個失敗（沒有 `transition` 的支援時，新端點被判為「沒有觀察到任何成功回應」，過渡中的端點被要求陣列非空與 null 的涵蓋）；改完之後全過。原有的「沒有標 `transition` 的端點仍然要有成功回應」另有一個測試看著。
  - `./gradlew test`：1843 個測試，失敗的 21 個與 `known-test-failures.txt` 完全相同（D-100 的 7 個加上本裁決的 14 個），建置成功。14 個新範例的失敗訊息都是「找不到 use case GetReviewCaseScoreSheet」。
  - HTTP 契約的報告：契約端點 53 個，問題 0；過渡中 3 項，其中「`GET /review-cases/{caseId}/score-sheet`：D-101 過渡中，涵蓋沒有評估（觀察到 0 次）」。
  - 第 7 點第 4 項的事實：把兩個走 HTTP 的範例放進來跑過一次，HTTP 契約的報告擋下 2 個問題（「404 … 回應不是單一 JSON 文件」），所以拿掉。
  - `spec_lint.py` 通過。
  - 2026-12-04 改第 7 點之 1 之後重跑（main = `4ead1cc` 併入之後）：`./gradlew test` 1846 個測試，失敗的 24 個與 `known-test-failures.txt` 完全相同（D-100 的 7 個加上本裁決的 17 個），建置成功。17 個範例的失敗訊息都是「找不到 use case GetReviewCaseScoreSheet」；新加的兩個多角色成功範例，前置的指派（`u-d1` 為初審醫師、為複審醫師）都成功。`spec_lint.py` 通過。
- **修法 PR 二**（2026-12-04，建構 PR #228 之後）：`http.yaml` 拿掉 `transition`；加上 3 個走 HTTP 的範例（兩題的評分表逐欄比對、還沒有開始初審時受指派的初審醫師、`SYSTEM_ADMIN` 被拒絕）。涵蓋清單登記的兩個類別都用到了，沒有要刪的。本機 `./gradlew test`：1864 個測試，失敗的 7 個與清單完全相同（都是 D-100）；HTTP 契約的報告裡這個端點成功 2 次、失敗 1 次，問題 0。
- **沒有驗證的**（下列是修法 PR 一當時的狀態；建構與 HTTP 已由 #228 與修法 PR 二驗證，前端與執行中的系統仍然沒有）：建構怎麼寫（第 10 點的兩個類別、後端怎麼由案件的版本找到評分表）；14 個範例在建構之後是否如預期通過（現在只知道它們讀得進來、因為沒有 use case 而失敗）；兩題的範例裡 `maxScore`、`weight` 的比對寫法（`"0.5"` 對四位小數）沒有對真實的輸出驗證過；前端；對執行中的系統的行為。
- **與既有裁決的關係**：
  - **改動 D-050 第 7 點、D-051** 的題目來源（第 8 點）。
  - **延伸 D-094 第 10 點**的 `transition`：從「一種形狀」擴大到「整個端點」。
  - D-033（盲審）、D-055（讀取者紀錄）、D-035（歷史身分）不變；本裁決說明它們為什麼不適用於題目定義。
  - 依 D-097：建構 PR 要等本裁決併入主線。

### Mapping

- `specs/review-case/usecases.yaml`（`GetReviewCaseScoreSheet`、`output_types`）、`specs/review-case/examples.yaml`、`specs/review-case/http.yaml`、`specs/README.md` 第七節
- `services/quality-inspection-service/src/test/java/com/tzuchi/his/quality/inspection/acceptance/http/`（`HttpContract`、`HttpContractEvaluator`、`HttpContractEvaluatorTest`、`HttpContractFilesTest`）
- `services/quality-inspection-service/known-test-failures.txt`、`law/coverage.txt`
- `docs/02-ddd/permission-matrix.md` §5；`docs/03-contracts/api-spec.md` §8.6、§10.2.1；`docs/05-ui/` 的 UI-012、UI-013
- `docs/harness/25-topic-backlog.md`、`docs/harness/README.md`、草稿 52
- 後續：建構 PR、修法 PR 二；前端的作業頁另立一題

---

## D-102 — 查詢 use case 可以依 id 載入單一 aggregate；清單與投影一律經過查詢埠

### Status

`accepted`（2026-11-29，負責人對 `docs/harness/53-pattern-language-inventory-draft.md` 的 M-6 照第九節的建議裁決）

### Decision

1. **改寫 D-048 Pending 的第 1 條。** 原文「查詢側不得依賴寫入用的 repository 或命令 use case」改為：
   1. 查詢側不得依賴命令 use case。
   2. 查詢側不得用寫入側的 repository 做清單、搜尋或跨資料列的投影；這些一律經過查詢埠（D-048 第 2 點）。
   3. 查詢側**可以**用寫入側的 repository 依 id 載入單一 aggregate（含同一個案件底下的提交），用來做授權檢查、院區範圍的檢查，或直接從它組出 view。
2. **回傳的型別不變**：第 1 點之 3 組出的仍是 `application` 自己的 view，不回傳 aggregate、不回傳 JPA entity（D-048 第 3 點）。
3. **D-048 的其他 Pending 不變**：命令側不得依賴查詢的 view；查詢處理器一律是唯讀交易（D-055 第 5 點的讀取者紀錄是已裁決的例外）；每個查詢處理器都必須帶授權註解並接收範圍條件；原生 SQL 只能出現在 adapter。這些仍未寫成閘門。
4. **不立閘門**：第 1 點的規則這次不寫成 ArchUnit 規則；要不要寫，另外裁決。
5. **D-048 本身的條文不改**；本裁決是它 Pending 第 1 條的現行版本。

### Relationship / Evidence

- **起因**：模式語言的四形式盤點（草稿 53，PR #219）。D-048（2026-11-14）的 Pending 第 1 條擱了兩週沒有寫成閘門；照字面，現在有 9 支查詢 use case 不符。
- **查證**（2026-11-28，main = `02811a3`，讀程式，沒有執行）：名稱以 `Get`、`List`、`Preview`、`Export` 開頭或含 `Dashboard` 的 use case 22 支，其中 9 支匯入寫入側的 repository。逐一打開 `execute`：
  - 只用來檢查存在、院區或狀態，資料來自查詢埠或別的埠：`GetCaseLifecycleUseCase`、`GetSamplingBatchDetailUseCase`、`ExportSamplingBatchResultUseCase`、`GetSamplingExecuteContextUseCase`、`PreviewSamplingPopulationUseCase`。
  - 直接從載入的 aggregate 組出 view：`GetScoreSheetSectionsUseCase`、`GetScoreSheetVersionUseCase`、`GetReviewProjectVersionUseCase`。
  - 載入案件與它的全部提交，做讀取授權並組出 view：`GetRevisionHistoryUseCase`。
  - 沒有一支用 repository 做清單或搜尋。依本裁決，9 支都符合。
- **理由**：D-048 的 Evidence 記載的風險是「讀取側另走一條路徑時，範圍規則容易漏掉」，實例是報表另走一條讀取路徑漏掉了院區範圍，發生在清單與報表。依 id 載入單一 aggregate 的院區檢查用的是 aggregate 本身的院區，不會漏。照原文的話，9 支都要改成經過查詢埠，換來的只是多一層轉手。
- **已知的不一致（沒有裁決）**：D-048 Pending 的「帶授權註解」與現況不符：程式在 `execute` 裡呼叫 `actor.requireAnyRole`，沒有註解。`PreviewSamplingPopulationUseCase` 沒有 `@Transactional`，不符「唯讀交易」。兩件都記在草稿 53 與 `patterns/backend/query-use-case/`。
- **與既有裁決的關係**：修改 D-048 Pending 的第 1 條；D-101 的 `GetReviewCaseScoreSheet`（載入案件做授權，再載入評分表）屬於第 1 點之 3。

### Mapping

- 草稿 53 第九、十節；`patterns/backend/query-use-case/doctrine.md` 第二節第 9 點、`prohibitions.md` 的 QUC-P3（重述，不是律法）。
- 沒有程式、規格、範例、閘門的修改。

---

## D-103 — 沒有範例的規則要在 `not_covered` 留下理由，`spec_lint` 擋下沒有紀錄的

### Status

`accepted`（2026-11-29，負責人對 `docs/harness/54-uncovered-rules-classification-draft.md` 的 U-1～U-6 照建議裁決；U-3、U-6 同日確認）

### Decision

點號 1～6 對應草稿的 U-1～U-6。

1. **補範例（U-1）**：草稿 A 類的 7 條中，6 條各補一個範例：RC-CLR-03、RC-RDR-04、RC-SRR-04、RC-RVI-02、RC-RVR-03（提交不存在）、RC-RVR-02（不是受指派的複審醫師）。第 7 條 RS-INV-06 的複審部分（複審草稿沒有分數）見第 8 點。另外 RS-INV-01、RS-INV-06 的初審部分合寫一個範例（第 7 點）。新範例共 7 個。
2. **補引用（U-2）**：已經斷言了規則內容的既有範例，`basis` 補上規則 id：RC-INV-05（`rejects_the_initial_reviewer_as_rereviewer`）、RS-INV-02（`rejects_rereview_draft_after_submit`、`revises_a_submitted_initial_review`）、RS-INV-01（`revises_a_submitted_initial_review` 的「修正直接建立 SUBMITTED」）、RP-INV-04（`sampling-batch` 的 `rejects_sampling_of_a_project_not_activated`）。刪掉 RP-INV-04 過期的 `not_covered`。
3. **寫不出範例的（U-3）**：RC-ACD-01～04 等範例執行器能把埠的 `returns` 轉成目錄項目、路徑語法能選最外層的清單，另列一題；在那之前由單元測試驗證，RC-ACD-01 起草時沒有找到單元測試，由建構補上。RC-STR-S4、RS-INV-05（沒有查詢輸出提交的評分表版本）、RC-AUD-03、RC-RPT-13（讀取者紀錄與案件版本沒有查詢可以觀察）列為豁免，理由寫在 `not_covered.rules`。
4. **理由寫在 `rules`（U-4）**：`not_covered` 裡有規則 id 的理由一律寫在 `rules`；`item` 只留給對不到規則的說明。原本只在 `item` 文字裡的 21 條、完全沒有紀錄的 RC-RDR-06、RC-SRR-06、RC-AUD-03 都改寫進 `rules`。
5. **擋下（U-5）**：`spec_lint` 對 `spec_version: 2`、擋下的目錄，把「沒有任何範例涵蓋、也沒有列在任何一份 `not_covered.rules`」的規則判為問題。跨目錄的紀錄算數（`review-submission` 沒有 `examples.yaml`，它的紀錄寫在 `review-case`）。只在 `item` 裡提到不算。草稿（`--report-only`）與 `spec_version: 1` 照舊只列出。有紀錄的規則另外列出條數與 id。
6. **RP-BND-03 留著（U-6）**：當作防禦性的檢查保留；`not_covered` 的理由改寫成「D-094 不開放改版之後，沒有任何路徑做得出來」。
8. **複審草稿的分數不寫範例（2026-12-04 改定）**：
   - 起草時寫了 `a_rereview_draft_is_not_scored`（複審草稿沒有分數），它在現在的程式上是紅的：開始複審時分數是 null，但保存之後是 0（`SaveRereviewDraftUseCase` 以 0 代替 null）。這個 0 不是算出來的分數。
   - 負責人 2026-12-04 查清楚之後決定：複審草稿保存時也要像初審一樣檢查作答並計分。D-085 第 10 點「複審草稿不計分」是照當時的程式寫的，沒有業務上的理由；兩邊的草稿分數都不被任何判斷使用，作用只有讓醫師看到目前的總分、提早擋下不合法的作答。
   - 所以本裁決拿掉這個範例，不凍結，也不記漏網紀錄。RS-INV-06 的複審部分改由新的裁決處理（草稿 55），在那之前它的理由記在 `not_covered`。RS-INV-06 的條文本裁決不改。
   - 7 個新範例在現在的程式上都通過。
7. **與草稿不同的地方**：草稿把 RS-INV-01 歸為「只差 `basis`」，但兩個開始審查的範例都沒有斷言 `DRAFT` 或 `revisionNo: 1`。改為新增範例 `a_started_initial_review_is_a_first_draft_scored_zero`（同時斷言 RS-INV-06 的「建立時是 0」）。

### Relationship / Evidence

- **起因**：題目清單「沒有範例涵蓋的規則」（2026-11-26 列入）；`10-spec-format.md` 的決定 6「先只列出，第 4 期之後改為擋下」。
- **草稿**：`docs/harness/54-uncovered-rules-classification-draft.md`（main = `02811a3`，PR #219）。35 條：A 7、B 8、C1 4、C2 15、D 1。
- **檢查程式**：先寫 4 個測試（`SpecLintV2Test`：沒有紀錄被擋下、跨目錄的 `rules` 通過並列出、只在 `item` 提到仍被擋下、草稿只列出），改程式之前 3 個失敗；改完之後 `harness-core/tests` 231 個全過（本機，含 34 個簽章測試，需要 `ssh-keygen`）。
- **後端**（本機，JDK 17）：`./gradlew test` 1851 個測試，失敗 22 個：21 個是已在清單上的 D-100、D-101 範例，1 個是 `a_rereview_draft_is_not_scored`（第 8 點）。凍結之後失敗的與清單完全相同。2026-12-04 拿掉這個範例之後重跑（併入 D-101、D-102 之後）：1853 個測試，失敗的 24 個與清單完全相同（D-100 的 7 個、D-101 的 17 個），建置成功；`spec_lint` 通過。
- **規格**：改程式之後、改規格之前，`spec_lint` 對 `specs/` 擋下 28 條（35 條減掉原本就寫在 `rules` 的 7 條）；改完規格之後通過，列為豁免的 24 條。
- **與既有裁決的關係**：延伸 D-063（引用完整性）、D-065 第 8 點（v2 的轉移一定要有範例）與第 13 點（用 use case 做不出來的前提列在 `not_covered`）。
- **擋不到的**：理由寫得對不對、有沒有過期（RP-INV-04 就是過期的例子）；範例只涵蓋了規則的一部分（草稿第二節 2.4 第 2 點的 6 條）；RC-AUD-03 有沒有整合測試。

### Mapping

- `harness-core/spec_lint.py`、`harness-core/tests/test_spec_lint.py`
- `specs/review-case/examples.yaml`、`specs/review-project/examples.yaml`、`specs/sampling-batch/examples.yaml`、`specs/README.md` 第六、十節
- 後續：RC-ACD-01 的單元測試（建構）；範例執行器的擴充（另一題）


## D-104 — `frontend-check` 安裝 Playwright 的步驟自己設上限並重試

### Status

`accepted`（2026-12-04，負責人在 #220 的 `frontend-check` 被取消之後提出；實測之後負責人選擇不做快取，只留上限與重試）

### Decision

1. **安裝步驟自己設上限並重試**：每一次嘗試最多 180 秒（`timeout 180`），失敗或逾時重試一次；整個步驟 `timeout-minutes: 7`。卡住時不再吃滿整個 job 的 20 分鐘。
2. **安裝的指令不變**：仍是 `playwright install --with-deps chromium`。
3. **不快取瀏覽器**：實測沒有省到時間（見 Evidence）。
4. **檢查的內容不變**：型別檢查、單元測試、E2E 跑的指令與判定都不改；job 的 20 分鐘上限不改。
5. **不做的**：不改用 Playwright 的容器映像（單元測試用的 Chrome 要跟著調整，改動比較大）。縮短安裝時間的其他做法另外討論。

### Relationship / Evidence

- **起因**：2026-12-04，#220 的 `frontend-check`（run `47259739360`）在「install playwright chromium」卡住，20 分鐘後被取消，PR 不能合併；人工重跑之後 2 分 10 秒通過。log 看不出卡在下載還是 apt。
- **快取的實測**（PR #223 的提交 `0d4066c`，run `47278807781` 跑兩次，第二次快取命中）：還原 253 MB 的快取 7 秒，安裝步驟 36 秒，合計 43 秒；沒有快取時安裝是 40 秒。安裝的時間幾乎都在系統套件（apt，主要是字型），瀏覽器的下載只占幾秒。所以不做快取。
- **沒有確認的**：重試在真的卡住時有沒有作用，沒有辦法刻意重現。上限與重試的寫法在 #223 上正常安裝時通過。

### Mapping

- `.github/workflows/frontend-check.yml`
## D-105 — PR 沒有動到前端時，`frontend-check` 跳過安裝 Playwright 與 E2E

### Status

`accepted`（2026-12-04，負責人同意題目清單第 14 題之 1 的建議）

### Decision

1. **判斷的範圍**：`pull_request` 觸發時，PR 帶來的修改裡沒有 `frontends/` 底下的檔案，也沒有 `.github/workflows/frontend-check.yml`，就跳過「install playwright chromium」與「e2e」兩個步驟。
2. **其餘照跑**：`npm ci`、型別檢查、單元測試照跑；job 照樣回報結果，之後設為必要檢查也不會卡住。
3. **一律全跑的情況**：`main` 的 push；判斷的指令失敗（比不出差異）時。
4. **怎麼判斷**：`pull_request` 簽出的是合併提交，它的第一個 parent 是 base。`git diff --name-only HEAD^1 HEAD` 就是這個 PR 帶來的修改；簽出改為 `fetch-depth: 2`。不呼叫 GitHub API，不需要額外的權限。
5. **不做的**：拿掉 `--with-deps`（題目清單第 14 題之 2）留待之後試跑。

### Relationship / Evidence

- **起因**：D-104 第 5 點；題目清單第 14 題。2026-12-04 的修法鏈（D-096～D-104）九個 PR 幾乎都只改文件與規格，每一個都安裝 Playwright 並跑 E2E，其中 #220 因安裝卡住被取消。
- **前端的檢查不讀前端以外的檔案**：`package.json` 的指令、`playwright.config.ts`、`tsconfig*.json`、`karma.conf.js`、`angular.json`、`e2e/` 裡沒有指向 `frontends/quality-inspection-frontend/` 以外的路徑（2026-12-04 以關鍵字 `../..` 查的，沒有逐檔讀）。所以沒有動到前端的 PR，E2E 的結果與 `main` 相同。
- **省下的時間**：安裝約 40 秒、E2E 約 17 秒（D-104 的實測），合計約 1 分鐘。起草題目清單時估的「1 分半」偏高。
- **本機模擬**（同一段判斷套在 `main` 的合併提交上）：#222（只有文件）、#221（規格與文件）判為跳過；#223（改 workflow）判為全跑；#214、#210、#208（前端的建構）含 `frontends/`。
- **沒有確認的**：跳過的那條路在 GitHub 上還沒有實際跑過。本裁決的修法 PR 改到 workflow，自己會全跑；要等下一個沒有動到前端的 PR 才看得到。

### Mapping

- `.github/workflows/frontend-check.yml`
- `docs/harness/25-topic-backlog.md` 第 14 題
## D-106 — 複審草稿保存時檢查作答並計分，與初審相同

### Status

`accepted`（2026-12-04，負責人對 `docs/harness/55-rereview-draft-scoring-draft.md` 的 S-1～S-8 全部照建議裁決）

### Decision

點號 1～8 對應草稿的 S-1～S-8。

1. **保存時檢查作答（S-1）**：保存複審草稿時，輸入的 `answers` 不合法（RC-INV-07）回 `VALIDATION_ERROR`，不寫入。位置在狀態、指派、提交歸屬的檢查之後，沒有變更的檢查之前。規則是 RC-RDR-11。
2. **保存時計分（S-2）**：`totalScore` 是依這份提交的評分表版本算出的分數（RC-INV-08）；`answers` 是空清單時是 0。存下的作答帶每題的分數。
3. **開始複審時是 0（S-3）**：與初審相同。RS-INV-06 改寫成不分階段：「建立時是 0，保存時依作答計分」。
4. **沒有變更的檢查不變（S-4）**：RC-RDR-09 比的仍是答案與評語。
5. **`ReviewDraftSaved` 的分數（S-5）**：保存複審草稿的稽核 `detail.totalScore` 是算出來的分數，與初審相同。
6. **誰看得到不變（S-6）**：RC-VIS 不改。管理者、稽核、本案的初審醫師、複審醫師本人看得到複審草稿的 `totalScore`；`SYSTEM_ADMIN` 看不到。
7. **前端（S-7）**：複審作業頁的「草稿總分」改成唯讀，顯示後端回傳的 `totalScore`；保存時不送 `totalScore`。`ui-page-spec-ui013` 一併改。
8. **分批（S-8）**：本裁決的修法 PR（規格、範例、文件）→ 後端的建構 PR（解凍範例）→ 前端的 PR。
9. **改寫的舊裁決**：
   - D-085 第 10 點的「複審草稿不計分，是 `null`」、第 8 點的「複審草稿保存時不檢查」。
   - D-076 第 1 點的「複審草稿的 `totalScore` 寫 `null`」。
   - D-069 第 7 點不變：保存複審草稿的**輸入**沒有分數，分數由系統計算。
10. **與草稿不同的地方**：草稿說 RC-SRR-10（提交複審時的作答檢查）會做不出範例。查了之後不是：提交複審的輸入可以帶 `answers`（RC-SRR-09），不合法的作答從這裡進來。所以 RC-SRR-10 保留範例，改成從輸入帶入不合法的作答；條文改寫成「草稿的答案在保存時已經檢查過，擋下的是輸入裡的 answers」。
11. **凍結三個範例**：`a_started_rereview_is_a_draft_scored_zero`、`a_saved_rereview_draft_is_scored`、`rejects_saving_a_rereview_draft_with_an_invalid_answer` 在現在的程式上是紅的，凍結在 `known-test-failures.txt`，由建構 PR 解凍。

### Relationship / Evidence

- **起因**：D-103 第 8 點。D-103 起草時範例擋下「複審草稿保存之後 `totalScore` 是 0」；負責人查清楚 `totalScore` 之後決定方向。
- **理由**：草稿的分數不被任何判斷使用（提交時一律重新計分），作用只有讓醫師看到目前的總分、提早擋下不合法的作答。複審「不計分」是 D-085 照當時的程式立法，沒有業務上的理由。
- **盲審**：D-033 保護的是初審不被複審醫師看到。複審草稿的分數給初審醫師、管理者、稽核看到，方向相反，不受影響。
- **現在的程式**（本機，JDK 17，`AcceptanceExamplesTest`）：新增與改寫的範例裡，上面三個失敗，訊息分別是「`totalScore=null`」「`totalScore=0`」「預期 REJECTED VALIDATION_ERROR，實際 SUCCESS」；其餘通過。
- **預期值的確認**：本機先把建構做出來（`SaveRereviewDraftUseCase` 計分、`createRereviewDraft` 設 0），跑 `./gradlew test`：1861 個測試，失敗的 24 個與併入本裁決之前的清單完全相同，新增與改寫的範例全部通過。起草時把 `a_saved_rereview_draft_is_scored` 的預期值寫成 10，實跑得到 20（那個準備步驟的題目是 FIXED）；改用 RANGE 題目的準備步驟，作答 15 得 15。建構另開 PR。
- **修法 PR 的狀態**（沒有建構，凍結之後）：`./gradlew test` 失敗 27 個，與清單完全相同（D-100 的 7 個、D-101 的 17 個、本裁決的 3 個），建置成功；`spec_lint` 通過。

### Mapping

- `specs/review-submission/model.yaml`（RS-INV-06）
- `specs/review-case/usecases.yaml`（RC-RDR-11、RC-SRR-10）
- `specs/review-case/examples.yaml`
- `services/quality-inspection-service/known-test-failures.txt`
- `docs/03-contracts/api-spec.md`、`docs/02-ddd/domain-events.md`、`docs/05-ui/ui-page-spec-ui013複審作業頁.md`
- 後續：後端的建構 PR（`SaveRereviewDraftUseCase`、`ReviewSubmission.createRereviewDraft`）；前端的 PR（複審作業頁，實測的 X-10）

## D-107 — 同時是初審與複審醫師的人，依他在本案的身分讀取案件內容

### Status

`accepted`（2026-12-04，負責人對 `docs/harness/56-multi-role-read-access-draft.md` 的 M-1～M-8 全部照建議裁決）

### Decision

點號 1～8 對應草稿的 M-1～M-8。

1. **開放的組合（M-1）**：只開放「剛好具備 `REVIEWER` 與 `REREVIEWER` 兩個角色」。其他的多角色（含 `HOSPITAL_MANAGER`、`AUDITOR`、`SYSTEM_ADMIN` 的任何組合）讀案件內容（案件詳情、提交明細、修正歷史）仍然一律 `ACCESS_DENIED`。
2. **採用的身分（M-2）**：由後端依這個人在本案的身分決定，請求不能指定。複審優先：是本案目前的複審醫師，或提交過本案的複審，採用 `REREVIEWER`；否則採用 `REVIEWER`。採用之後，授權、投影、作業情境都與只具備該角色的操作者相同。
   - 採用 `REVIEWER` 的人要是本案的初審醫師，或提交過本案的初審；否則 `ACCESS_DENIED`。
   - 只出現在本案複審指派歷史裡的人（被指派過、開始複審之前被改派走）：`ACCESS_DENIED`，即使他是本案的初審醫師。
3. **複審指派歷史不完整（M-3）**：採用 `REVIEWER` 時與單一角色相同，不能證明不是歷史複審醫師就 `ACCESS_DENIED`。採用 `REREVIEWER` 的不受影響。
4. **讀取者紀錄（M-4）**：照採用的身分。採用 `REVIEWER` 寫入，採用 `REREVIEWER` 不寫。
5. **回應（M-5）**：`actorRole` 是採用的身分。兩個作業情境照採用的身分建立：採用 `REVIEWER` 時 `rereviewContext` 是 `READONLY_BLOCKED`、`ROLE_DENIED`，反過來也一樣。回應的形狀不變，HTTP 契約不改。
6. **提交明細、修正歷史（M-6）**：與案件詳情同一套，以提交或歷程所屬的案件判斷身分。
7. **不動的（M-7）**：稽核的兩個查詢（持有 `REREVIEWER` 就遮罩）、案件列表、案件的評分表（D-101）、寫入的命令。
8. **分批（M-8）**：本裁決的修法 PR（規格、範例、文件）→ 後端的建構 PR（解凍範例）→ 前端（先寫頁面規格）。
9. **改寫的舊裁決**：
   - D-094 第 7 點的「多角色讀案件內容一律 `ACCESS_DENIED`」：範圍改成第 1 點。D-035 第 5 點、D-055 第 7 點已由 D-094 更正，跟著改。
   - D-033 不變：採用 `REREVIEWER` 的人拿到的就是盲審的投影。
10. **與草稿不同的地方**：
    - 草稿 2.4 與第六節說「提交過本案的初審、被改派走、再被指派為複審醫師」走得通。查了狀態機之後不是：改派初審醫師只能在 `PENDING_INITIAL_REVIEW`（RC-T-20），提交初審之後回不到這個狀態（退回只能在 `INITIAL_REVIEW_IN_PROGRESS`，RC-T-10）。走得通的是「寫過初審的**草稿**、案件退回重開並改派、再被指派為複審醫師」。他以複審醫師的身分讀，看不到任何一筆初審的分數，包括自己那份草稿的（範例 `dual_role_former_initial_reviewer_reads_blind_as_the_rereviewer`）。
    - 所以「同一個人在同一個案件兩邊都符合」在狀態機裡走不到。第 2 點的複審優先仍然寫明，作為防線，由建構 PR 的單元測試驗證。
    - 草稿 M-8 列的範例「以初審醫師的身分讀過之後，被指派為本案的複審醫師，得到 `REREVIEWER_HAS_READ_INITIAL`」做不出來：採用 `REVIEWER` 的人一定還是本案的初審醫師，指派他當複審醫師會先被 `REREVIEWER_SAME_AS_REVIEWER` 擋下。第 4 點的讀取者紀錄由建構 PR 的單元測試驗證。
    - 草稿 M-2 把「出現在複審指派歷史」放在採用 `REREVIEWER` 的那一步，再由 RC-DET-02 拒絕。規格寫成一條直接拒絕的規則（RC-DET-05），結果相同。
11. **凍結十個範例**：下列範例在現在的程式上是紅的（都得到 `ACCESS_DENIED`），凍結在 `known-test-failures.txt`，由建構 PR 解凍：`dual_role_initial_reviewer_opens_a_new_initial_review`、`dual_role_initial_reviewer_reads_the_full_case_detail`、`dual_role_rereviewer_opens_a_new_rereview_blind`、`dual_role_rereviewer_reads_a_blind_case_detail`、`dual_role_former_initial_reviewer_reads_blind_as_the_rereviewer`、`dual_role_initial_reviewer_reads_the_own_initial_submission`、`dual_role_rereviewer_reads_the_initial_submission_masked`、`dual_role_rereviewer_reads_the_own_rereview_submission`、`dual_role_initial_reviewer_reads_the_full_history`、`dual_role_rereviewer_history_hides_the_initial_review`。

### Relationship / Evidence

- **起因**：D-101 第 14 點、題目清單 12。醫院有同時是初審與複審醫師的人（負責人 2026-12-04 確認）；他們寫入做得到、題目讀得到，但案件詳情被 D-094 第 7 點拒絕，作業頁開不了。
- **理由**：多角色拒絕保護的是盲審（D-033）：不能讓複審醫師用另一個角色讀到同一個案件的初審。由後端依本案的身分決定、複審優先，保護不靠前端傳對角色。判斷用的資料（目前的複審醫師、複審的提交、複審指派歷史）就是 RC-DET-03 已經在用的。
- **規則**：`GetReviewCaseDetail` 的 RC-DET-01（改寫）、RC-DET-04～06（新增）；RC-DET-02、03 寫明只適用於單一角色。`GetSubmissionDetail` 的 RC-SBD-01、02（改寫）、RC-SBD-03（新增）。`GetRevisionHistory` 的 RC-RVH-01、02（改寫）、RC-RVH-04、05（新增）。
- **範例**：新增 13 個，修正歷史的矩陣加一列（管理者兼初審醫師，拒絕）；3 個既有範例改 `basis`（預期不變）。範例的操作者加上 `manager_reviewer_h1`。
- **現在的程式**（本機，JDK 17，只跑 `AcceptanceExamplesTest`）：503 個測試，失敗的 10 個就是第 11 點列的；其餘新增的範例（拒絕的 3 個與矩陣的新列）在現在的程式上就通過。
- **預期值的確認**：本機先把建構做出來（`ReviewReadAccessPolicy` 回傳採用的身分，三支讀取照它決定投影），跑 `./gradlew test`：1656 個測試方法，0 個失敗，新增的範例全部通過，HTTP 契約的檢查通過。起草時把雙角色複審醫師的複審分數寫成 10，實跑得到 20（準備步驟的題目是 FIXED，作答就得滿分，與 D-106 起草時相同的錯）；三個範例已改成 20。建構另開 PR。
- **原型裡跟著改的測試**（都在建構 PR）：`PermanentBlindReviewReadApiTest` 原本驗證「複審醫師加初審醫師」一律 403，改成只驗其他組合，並加上雙角色在兩種身分下的讀取（真的 HTTP 與內嵌資料庫）；`ReviewReadAccessPolicyTest` 加上採用身分的八個測試，包含複審優先、歷史不完整、讀取者紀錄。
- **修法 PR 的狀態**（沒有建構，凍結之後）：`./gradlew test` 執行 1644 個測試方法，失敗 10 個，與清單完全相同，建置成功；`spec_lint` 通過。
- **沒有驗證的**：對執行中的系統與真實資料庫的行為；前端（雙角色的人登入後的角色、案件列表與作業頁的入口）；雙角色遇到複審指派歷史不完整的情況沒有範例（範例做不出不完整的歷史，與 RC-DET-03 的那一半相同）。

### Mapping

- `specs/review-case/usecases.yaml`（RC-DET-01～06、RC-SBD-01～03、RC-RVH-01、02、04、05）
- `specs/review-case/examples.yaml`
- `services/quality-inspection-service/known-test-failures.txt`
- `docs/02-ddd/permission-matrix.md` §5、`docs/03-contracts/api-spec.md` §10.2
- 後續：後端的建構 PR（`ReviewReadAccessPolicy`、`GetReviewCaseDetailUseCase`、`GetSubmissionDetailUseCase`、`GetRevisionHistoryUseCase`）；前端（先寫頁面規格）

## D-108 — 案件列表的「我的佇列」只列本人的案件

### Status

`accepted`（2026-12-04，負責人對 `docs/harness/57-my-queue-draft.md` 的 Q-1、Q-2 直接裁決，Q-3～Q-8 全部照建議）

### Decision

點號 1～8 對應草稿的 Q-1～Q-8。

1. **只列本人的案件（Q-1）**：案件列表頁的「我的佇列」只列出指派給登入者本人的案件。
2. **同時是初審與複審醫師的人（Q-2）**：列出與本人有關的案件，也就是他當初審醫師的，加上他當複審醫師的。
3. **後端的表示（Q-3）**：`ListReviewCases` 加一個輸入 `assignedToMe`（布林）。是 `true` 時只列出「目前的初審醫師是操作者，或目前的複審醫師是操作者」的案件；用的是登入者的身分，輸入不能指定別人。是 `false` 或沒有給時不篩選。與其他條件（院區、`status`、`batchId` 等）同時成立。規則是 RC-LST-06。
4. **只看目前的指派（Q-4）**：曾經指派給他、現在已經改派的案件不列；他提交過但已經不是他的案件也不列。
5. **不限角色（Q-5）**：管理者、稽核、`SYSTEM_ADMIN` 給 `true` 時照同一條規則，沒有指派就得到空的一頁。`SYSTEM_ADMIN` 的形狀仍然是白名單（RC-LST-03）。
6. **「所有案件」不動（Q-6）**：醫師仍然看得到本院全部的案件（RC-LST-01）。
7. **「我的佇列」預設的狀態（Q-7）**：同時是初審與複審醫師的人預設不帶狀態，兩邊的案件都列出；只有一個角色的醫師維持現在的預設（待初審、待複審）。這是前端的行為，寫在 UI-009 頁面規格。
8. **每一列的按鈕不動（Q-8）**：「初審」「複審」照案件的狀態顯示。
9. **既有的 `reviewerId`、`rereviewerId` 不動**：仍然可以填任何人的 id，兩個都給時要同時成立。
10. **分批**：本裁決的修法 PR（規格、範例、文件）→ 後端的建構 PR（解凍範例）→ 前端（UI-009 頁面規格與列表頁）。
11. **凍結十個範例**：下列範例在現在的程式上是紅的，凍結在 `known-test-failures.txt`，由建構 PR 解凍：`my_queue_lists_only_the_cases_assigned_to_the_reviewer`、`the_list_is_not_narrowed_without_assigned_to_me`、`my_queue_lists_the_case_of_its_rereviewer`、`my_queue_of_a_dual_role_doctor_lists_both_sides`、`my_queue_combines_with_the_status`、`my_queue_leaves_out_a_case_that_was_reassigned_away`、`my_queue_is_empty_for_roles_without_assignments.manager_h1`、`my_queue_is_empty_for_roles_without_assignments.auditor_h1`、`my_queue_is_empty_for_roles_without_assignments.admin`、`my_queue_over_http`。

### Relationship / Evidence

- **起因**：D-107 的前端盤點（題目清單 15）。列表頁的頁籤只決定預設的狀態，請求沒有帶醫師的 id，醫師看到的是本院該狀態的全部案件；按別人案件的「初審」「複審」會在案件詳情被拒絕。頁面規格 UI-009 §3.2、§3.3 寫的是「找到自己待處理的案件」。
- **理由**：既有的 `reviewerId`、`rereviewerId` 兩個都給時要同時成立，雙角色的人得查兩次再合併，分頁的筆數與順序都會錯。由後端依登入者篩選只查一次，單一角色與雙角色用同一條規則。
- **沒有洩漏的問題**：列出的是操作者本來就看得到的案件（RC-LST-01）的子集，欄位不變。
- **範例**：新增 8 個（其中一個是三列的矩陣），準備步驟加一個「同一批次兩個案件」。HTTP 契約的形狀不變。
- **現在的程式**（本機，JDK 17，只跑 `AcceptanceExamplesTest`）：513 個測試，失敗的 10 個就是第 11 點列的。走 use case 的範例是「`execute` 沒有 `assignedToMe` 這個參數」；走 HTTP 的那一個是後端不認得這個查詢參數，兩個案件都列出。
- **預期值的確認**：本機先把建構做出來（use case、controller 加輸入，查詢加「初審醫師或複審醫師是這個人」的條件），跑 `./gradlew cleanTest test`：1668 個測試方法，0 個失敗，新增的範例全部通過，HTTP 契約的檢查通過。建構另開 PR。
- **修法 PR 的狀態**（沒有建構，凍結之後）：`./gradlew cleanTest test` 執行 1666 個測試方法，失敗 10 個，與清單完全相同，建置成功；`spec_lint` 通過。
- **沒有驗證、沒有立法的**：對執行中的系統與真實資料庫的行為；`assignedToMe` 給了不是布林的值時回什麼（照框架現在的行為，沒有規則也沒有範例）；`page`、`size` 的預設值與上限（D-100 第 8 點已經記下）。

### Mapping

- `specs/review-case/usecases.yaml`（`ListReviewCases` 的輸入、RC-LST-06）
- `specs/review-case/examples.yaml`
- `services/quality-inspection-service/known-test-failures.txt`
- `docs/03-contracts/api-spec.md` §10.1
- 後續：後端的建構 PR（`ListReviewCasesUseCase`、`ReviewCaseController`、`ReviewCaseQueryCriteria`、`ReviewCaseQueryAdapter`）；前端（`docs/05-ui` 的 UI-009、`case-list-page`、`CasesService.getCases`）

## D-109 — 「我的佇列」改成等我處理的案件；每一列的按鈕

### Status

`accepted`（2026-12-04～05，負責人對 `docs/harness/58-my-queue-awaiting-me-draft.md` 的 Q-1、Q-2、Q-7 直接裁決，Q-3～Q-6、Q-8、Q-9 全部照建議）

### Decision

點號 1～9 對應草稿的 Q-1～Q-9。**本裁決取代 D-108 第 7 點（「我的佇列」預設的狀態）與第 8 點（每一列的按鈕不動）**；D-108 其餘各點不變。

1. **「我的佇列」是等我處理的案件（Q-1）**，不是「與我有關的全部案件」。對所有醫師都一樣，不分單一角色或雙角色。
2. **每一列的按鈕要改（Q-2）**，作法在第 7 點。
3. **後端的表示（Q-3）**：`ListReviewCases` 加一個輸入 `awaitingMyAction`（布林）。是 `true` 時只列出下面兩種案件，用的是登入者的身分，輸入不能指定別人：
   - 目前的初審醫師是操作者，而且案件是待初審、初審中，或初審完成但初審還沒有固定；
   - 目前的複審醫師是操作者，而且案件是待複審或複審中（含複審已提交、還沒結案）。

   是 `false` 或沒有給時不篩選。與其他條件（院區、`status`、`batchId`、`assignedToMe` 等）同時成立。不限角色；沒有指派的角色得到空的一頁。規則是 RC-LST-07。
4. **初審已固定、等管理者決定的案件不算（Q-4）**：固定之後分數沒有超過品質線，案件停在初審完成，下一步（不經複審結案或送複審）是管理者的。同理，待複審但還沒指派複審醫師、已退回、已結案、已取消的案件都不列。
5. **`assignedToMe` 留著（Q-5）**，規則不變（RC-LST-06）。
6. **找回自己做完的案件（Q-6）**：在「我的佇列」不按狀態時，前端送 `awaitingMyAction=true`；按了任何一個狀態的按鈕時，改送 `assignedToMe=true` 加那個狀態，也就是「我的案件裡這個狀態的」。這是前端的行為，寫在 UI-009 頁面規格。
7. **每一列的按鈕（Q-7）**：按鈕的字說出按下去做什麼，而且只在輪到登入者的時候才是按鈕。這是前端的行為，寫在 UI-009 頁面規格。

   | 案件與登入者的關係 | 顯示 |
   |---|---|
   | 我是初審醫師，待初審 | 按鈕「開始初審」 |
   | 我是初審醫師，初審中、初審完成還沒固定 | 按鈕「繼續初審」 |
   | 我是複審醫師，待複審 | 按鈕「開始複審」 |
   | 我是複審醫師，複審中 | 按鈕「繼續複審」 |
   | 其他（不是輪到我） | 不顯示動作按鈕；狀態欄用中文顯示進行到哪裡 |
   | 所有情形 | 「查看」 |

8. **「指派」按鈕只對管理者顯示（Q-8）**。
9. **列表的狀態欄顯示中文名稱（Q-9）**，與狀態按鈕的字一致。
10. **分批**：本裁決的修法 PR（規格、範例、文件）→ 後端的建構 PR（解凍範例）→ 前端（UI-009 頁面規格、列表頁、每一列的按鈕、狀態欄）。
11. **前端怎麼知道某一列是不是輪到登入者**：列表每一筆已經有 `reviewerId`、`rereviewerId`、`status`，但沒有「初審是否已固定」。前端建構時如果需要後端多回一個欄位，那是輸出的形狀改變，要另外修法；本裁決沒有加欄位。
12. **凍結二十二個範例**：下列範例在現在的程式上是紅的，凍結在 `known-test-failures.txt`，由建構 PR 解凍：`awaiting_me_lists_a_case_pending_initial_review`、`awaiting_me_lists_a_case_in_initial_review`、`awaiting_me_lists_a_submitted_initial_review_that_is_not_fixed`、`awaiting_me_leaves_out_a_fixed_initial_review_waiting_for_the_manager`、`awaiting_me_leaves_out_the_reviewers_case_once_it_is_pending_rereview`、`awaiting_me_lists_a_case_pending_rereview_for_its_rereviewer`、`awaiting_me_lists_a_case_in_rereview`、`awaiting_me_lists_a_submitted_rereview_that_is_not_closed`、`awaiting_me_leaves_out_a_case_pending_rereview_without_a_rereviewer`、`awaiting_me_leaves_out_a_closed_case.reviewer_h1`、`awaiting_me_leaves_out_a_closed_case.rereviewer_h1`、`awaiting_me_leaves_out_a_returned_case`、`awaiting_me_leaves_out_a_cancelled_case`、`awaiting_me_leaves_out_another_doctors_case`、`awaiting_me_of_a_dual_role_doctor_lists_both_sides`、`awaiting_me_of_a_dual_role_doctor_drops_the_case_he_has_finished`、`awaiting_me_combines_with_the_status`、`awaiting_me_is_empty_for_roles_without_assignments.manager_h1`、`awaiting_me_is_empty_for_roles_without_assignments.auditor_h1`、`awaiting_me_is_empty_for_roles_without_assignments.admin`、`the_list_is_not_narrowed_without_awaiting_my_action`、`awaiting_me_over_http`。

### Relationship / Evidence

- **起因**：2026-12-04 對執行中的後端實測的 Y-01、Y-02（`docs/review/e2e-live-backend-run-2026-12-04.md`）。雙角色的醫師預設不帶狀態，所以他固定之後輪到別人的案件、已結案的案件都留在佇列裡；每一列的按鈕只看狀態，案件進入待複審之後對它的初審醫師也顯示「複審」。
- **起草時另外發現的**：只有一個角色的醫師預設是「待初審」，他按了「開始初審」之後案件變成初審中，就從預設的佇列消失。所以第 1 點對所有醫師都適用。這一點是讀程式得到的，沒有在執行中的系統上重現。
- **為什麼不是讓 `status` 收多個值**：「初審完成」有固定前（等醫師）與固定後（等管理者）兩種情形，只看狀態分不出來；雙角色的人也會列到「我是初審醫師、案件在待複審」的案件。
- **怎麼判斷初審是否已固定**：案件上有固定的時間（`ReviewCase.initialFixedAt`，資料表有對應的欄位），沒有固定時是空的。
- **沒有洩漏的問題**：列出的是操作者本來就看得到的案件（RC-LST-01）的子集，欄位不變。
- **範例**：新增 23 個（含兩個矩陣，共五列）。其中 `assigned_to_me_still_lists_the_case_the_doctor_has_finished` 記的是 RC-LST-06 不變，在現在的程式上就是綠的。HTTP 契約的形狀不變。
- **現在的程式**（本機，只跑 `AcceptanceExamplesTest`）：失敗的 22 個就是第 12 點列的。走 use case 的是「`execute` 沒有 `awaitingMyAction` 這個參數」；走 HTTP 的那一個是後端不認得這個查詢參數，所以沒有篩選。
- **預期值的確認**：本機先把建構做出來（use case、controller 加輸入，查詢加上第 3 點的條件），跑 `./gradlew cleanTest test`：1965 個測試方法，0 個失敗，新增的範例全部通過。建構另開 PR。
- **修法 PR 的狀態**（沒有建構，凍結之後）：本機 `./gradlew cleanTest test` 是 1963 個測試方法，失敗的 22 個與已知失敗清單完全相同，建置通過；`spec_lint` 通過。
- **沒有驗證、沒有立法的**：對執行中的系統與真實資料庫的行為（實測的腳本 `docs/review/tools-2026-12-04/live-run.js` 最後一項記的是舊的行為，前端建構完要跟著改）；`awaitingMyAction` 給了不是布林的值時回什麼（照框架現在的行為，與 `assignedToMe` 相同，實測是 400）；同時是管理者與醫師的人在前端的預設頁籤。

### Mapping

- `specs/review-case/usecases.yaml`（`ListReviewCases` 的輸入、RC-LST-07）
- `specs/review-case/examples.yaml`
- `services/quality-inspection-service/known-test-failures.txt`
- `docs/03-contracts/api-spec.md` §10.1
- 後續：後端的建構 PR（`ListReviewCasesUseCase`、`ReviewCaseController`、`ReviewCaseQueryCriteria`、`ReviewCaseQueryAdapter`）；前端（`docs/05-ui` 的 UI-009、`case-list-page`、`case-row-action-set`、`case-work-queue-table`、`CasesService.getCases`）

---

## D-110 — 案件列表的截止日是目前階段的期限

### Status

`accepted`（2026-12-05，負責人對實測的 Y-07 指示「比照」，再對 `docs/harness/59-case-list-due-date-draft.md` 的 T-1～T-8 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 T-n）。規則是 `RC-LST-08`，並修改 `RC-ACX-06`。

1. **欄位不變，改的是值（T-1 選 A）**：案件列表（`ListReviewCases`，`GET /review-cases`）每一筆的 `dueAt` 是**目前階段的期限**。不新增欄位，HTTP 契約的形狀不變，前端不用改。
2. **階段照 D-095 分（T-2）**：
   - 複審階段（`PENDING_REREVIEW`、`REREVIEW_IN_PROGRESS`）是複審期限。
   - 其他狀態是初審期限。
3. **待複審、還沒有指派複審醫師時是 `null`（T-3 選 A）**：這時等的是管理者指派，沒有任何人的期限在跑；D-095 也不算逾期。畫面上這一格是空的。
4. **其他狀態維持現在的值（T-4 選 A）**：待分派（本來就是 `null`）、待初審、初審中、初審完成、已退回、已結案、已取消都是初審期限。已結案的案件即使指派過複審醫師，也是初審期限。
5. **`SYSTEM_ADMIN` 的列表一起改（T-5）**：metadata 形狀（`CaseSummaryMetadata`，RC-LST-03）的 `dueAt` 是同一個值。
6. **分派頁的 `effectiveDueAt` 對齊（T-6 選 A）**：原本只有 `PENDING_REREVIEW` 是複審期限，`REREVIEW_IN_PROGRESS` 是初審期限，與 D-095 的階段不一致。改成與第 2、3 點相同（修改 `RC-ACX-06`）。複審中不能改派（RC-ACX-04），這個值只用來顯示。
7. **案件詳情的 `dueAt` 這次不動（T-7 選 A）**：先查清楚它在畫面上怎麼用，另立一題。
8. **範例（T-8）**：新增 8 個（其中一個是矩陣，五列）。列表：初審中、待複審已指派（由複審醫師讀，實測的情形）、複審中、待複審未指派、其他五種狀態的矩陣、`SYSTEM_ADMIN`。分派頁：複審中、初審中。
9. **凍結 五 個範例**：下列範例在現在的程式上是紅的，凍結在 `known-test-failures.txt`，由建構 PR 解凍：`list_due_date_is_the_rereview_deadline_once_a_rereviewer_is_assigned`、`list_due_date_is_the_rereview_deadline_in_rereview`、`list_due_date_is_empty_while_rereview_waits_for_a_rereviewer`、`admin_list_due_date_is_the_rereview_deadline_in_rereview`、`assignment_context_effective_due_date_is_the_rereview_deadline_in_rereview`。
10. **分批**：本裁決的修法 PR（規則、範例、`known-test-failures.txt`、`api-spec.md`、UI-009 與 UI-011 的頁面規格、題目清單）→ 後端的建構 PR（列表的查詢、分派頁的 use case，解凍範例；依 D-097 要等本裁決併入主線）。前端沒有要改的。

### Relationship / Evidence

- **起因**：2026-12-04 對執行中的後端實測的 Y-07（上次的 X-08，`docs/review/e2e-live-backend-run-2026-12-04.md`）：案件在複審中，列表顯示 2026-12-31（初審期限），指派複審時給的是 2027-01-15。複審醫師在自己的佇列看到的是與他無關、可能早就過了的日期。
- **原本沒有律法**：`ListReviewCases` 的規則（RC-LST-01～07）都與期限無關；D-095 第 6 點只說列表不顯示逾期。這不是程式違反律法，是律法沒有說。
- **為什麼不新增欄位**：列表沒有人需要「不論階段的初審期限」；初審與複審的期限各自在分派頁看得到（`reviewerDueAt`、`rereviewerDueAt`）。
- **沒有洩漏的問題**：複審期限是指派複審時由管理者給的，不含初審的作答、分數、評語（D-033）；`SYSTEM_ADMIN` 的白名單本來就有 `dueAt`（RC-LST-03）。
- **範例與現在的程式**（本機，JDK 17，`./gradlew test`）：只加範例、不動程式時，1977 個測試方法裡失敗的 5 個就是第 9 點列的，其餘 3 個新範例（初審中、其他五種狀態的矩陣、分派頁的初審中）在現在的程式上是綠的，記的是沒有變的部分。列表的四個失敗是「回的是初審期限 2026-11-26」，分派頁的那一個也是。凍結之後 `./gradlew cleanTest test` 失敗的 5 個與已知失敗清單完全相同，建置通過；`spec_lint` 通過。
- **預期值的確認**：本機先把建構做出來（列表的投影依狀態取期限、分派頁的 `effectiveDueAt` 加上複審中，兩處都在沒有複審醫師時回 `null`），跑 `./gradlew cleanTest test`：1977 個測試方法，0 個失敗，既有的範例沒有一個因此變紅。建構另開 PR，沒有放進本修法 PR。
- **沒有驗證、沒有立法的**：對執行中的系統與真實資料庫（Oracle）的行為；UI-009 列的「到期日區間」篩選（後端沒有這個輸入，本裁決不處理，將來要做時得先決定它比對的是哪一個期限）；匯出有沒有期限的欄位（沒有查）；案件詳情的 `dueAt`（第 7 點）。

### Mapping

- `specs/review-case/usecases.yaml`（`ListReviewCases` 的 RC-LST-08；分派頁查詢的 RC-ACX-06）
- `specs/review-case/examples.yaml`
- `services/quality-inspection-service/known-test-failures.txt`
- `docs/03-contracts/api-spec.md` §10.1、§10.3；`docs/05-ui/` 的 UI-009、UI-011
- `docs/harness/25-topic-backlog.md`、`docs/harness/README.md`、草稿 59
- 後續：後端的建構 PR（`ReviewCaseQueryAdapter` 的列表投影、`GetCaseAssignmentContextUseCase`）

---

## D-111 — 案件詳情的截止日是目前階段的期限；三個頁面顯示截止日

### Status

`accepted`（2026-12-05，負責人對 `docs/harness/60-case-detail-due-date-draft.md` 的 U-1～U-7 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 U-n）。規則是 `RC-DTV-05`。接續 D-110 第 7 點。

1. **詳情的 `dueAt` 是目前階段的期限（U-1 選 A）**：案件詳情（`GetReviewCaseDetail`，`GET /review-cases/{caseId}`）的 `dueAt` 與案件列表（RC-LST-08）同一套定義：待複審（`PENDING_REREVIEW`）、複審中（`REREVIEW_IN_PROGRESS`）是複審期限，還沒有指派複審醫師時是 `null`；其他狀態是初審期限。欄位與 HTTP 契約的形狀不變。
2. **複審醫師的盲審投影跟著改（U-2）**：複審階段拿到的是指派複審時給他的期限。複審期限不是 D-033 保護的內容。
3. **`SYSTEM_ADMIN` 的 metadata 白名單不加 `dueAt`（U-3 選 A）**：RC-DTV-04 不變。
4. **案件詳情頁（UI-010）顯示截止日（U-4 選 A）**：案件摘要區加一格「截止日」，顯示 `dueAt`（台北時間），沒有值顯示「—」。metadata 形狀不顯示這一格。
5. **初審、複審作業頁只在自己的階段顯示（U-5 選 A）**：初審作業頁（UI-012）在待初審、初審中顯示 `dueAt`；複審作業頁（UI-013）在待複審、複審中顯示；其他狀態顯示「—」。理由：第 1 點之後，案件進入複審時 `dueAt` 是複審的期限，不能在初審作業頁當成初審醫師的截止日。
6. **不標示逾期（U-6 選 A）**：三個頁面都只顯示日期時間。比照 D-095 第 6 點（列表不顯示逾期）；要做另立一題。
7. **範例（U-7）**：新增 5 個。初審中由初審醫師讀（初審期限）、待複審已指派由複審醫師讀（複審期限）、複審中（複審期限）、待複審未指派（沒有 `dueAt`）、已結案（初審期限）。
8. **凍結三個範例**：下列範例在現在的程式上是紅的，凍結在 `known-test-failures.txt`，由後端的建構 PR 解凍：`detail_due_date_is_the_rereview_deadline_for_the_rereviewer`、`detail_due_date_is_the_rereview_deadline_in_rereview`、`detail_due_date_is_empty_while_rereview_waits_for_a_rereviewer`。
9. **分批**：本裁決的修法 PR（規則、範例、`known-test-failures.txt`、`api-spec.md`、UI-010／UI-012／UI-013 的頁面規格）→ 後端的建構 PR（詳情的投影，解凍範例）→ 前端的建構 PR（三個頁面顯示截止日；`live-run.js` 加斷言）。建構 PR 依 D-097 要等本裁決併入主線。

### Relationship / Evidence

- **起因**：D-110 第 7 點留下的題目。D-110 之後，列表的 `dueAt` 與分派頁的 `effectiveDueAt` 都是目前階段的期限，只剩詳情一律是初審期限。
- **查到的事實**（草稿 60 第二節）：後端的 `ReviewCaseQueryAdapter.toDetailView` 不看狀態，一律回初審期限；`GetReviewCaseDetail` 原本沒有任何規則說 `dueAt` 是哪一個期限；前端沒有任何畫面顯示詳情的 `dueAt`（整個前端只有列表的「截止日」欄顯示期限），而 UI-010、UI-012、UI-013 的「建議內容」都列了截止日。所以現在沒有使用者看得到錯的日期；不先立法就照頁面規格做出來，複審醫師在複審作業頁看到的會是初審期限（與實測的 Y-07 同樣的錯）。
- **這不是程式違反律法**，是律法沒有說。
- **範例與現在的程式**（本機，JDK 17，`./gradlew cleanTest test`）：只加範例、不動程式時，1982 個測試方法裡失敗的 3 個就是第 8 點列的，都是「回的是初審期限 2026-11-26」；另外 2 個新範例（初審中、已結案）在現在的程式上是綠的，記的是沒有變的部分。
- **預期值的確認**：本機先把建構做出來（詳情的投影改用列表已有的 `currentStageDueAt`，一行），跑 `./gradlew cleanTest test`：1982 個測試方法，0 個失敗，既有的範例沒有一個因此變紅。建構另開 PR，沒有放進本修法 PR。
- **沒有驗證、沒有立法的**：對執行中的系統與真實資料庫（Oracle）的行為；匯出有沒有期限的欄位；修正歷史頁（UI-014）要不要顯示期限；逾期的標示（第 6 點）。
- **與既有裁決的關係**：延伸 D-110（列表與分派頁）、D-095（階段的分法）；不改 D-033、D-037、D-094（投影與白名單）。

### Mapping

- `specs/review-case/usecases.yaml`（`GetReviewCaseDetail` 的 RC-DTV-05）
- `specs/review-case/examples.yaml`
- `services/quality-inspection-service/known-test-failures.txt`
- `docs/03-contracts/api-spec.md` §10.2；`docs/05-ui/` 的 UI-010、UI-012、UI-013
- 草稿 `docs/harness/60-case-detail-due-date-draft.md`（在 #257）
- 後續：後端的建構 PR（`ReviewCaseQueryAdapter.toDetailView`）、前端的建構 PR

---

## D-112 — `frontend-check` 安裝 Playwright 時不裝系統套件（拿掉 `--with-deps`）

### Status

`accepted`（2026-12-05，負責人對 `docs/harness/61-frontend-check-without-deps-draft.md` 的 V-1～V-5 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 V-n）。取代 D-104 第 2 點；D-104 其餘各點不變。

1. **拿掉 `--with-deps`（V-1 選 A）**：安裝的指令改成 `playwright install chromium`，不再用 apt 裝系統套件。
2. **試跑就是本修法 PR 自己的 CI（V-2 選 A）**：PR 改了 workflow，它的 `frontend-check` 用的就是改過的指令。通過第 3 點才請負責人簽章；不通過就關掉 PR，本裁決不生效。
3. **試跑要看的（V-3）**：E2E 的通過數與修改之前相同（22 通過、3 略過）；記下安裝步驟的時間；連跑兩次都通過。
4. **接受字型的風險（V-4 選 A）**：少了字型時中文可能變成方框或版面不同，而現在的 E2E 只讀 DOM 的文字、屬性與請求，看不出來，也不受影響。之後要加畫面比對（`toHaveScreenshot`）或在 CI 產生給人看的截圖，要先把字型裝回來。這一點寫在 workflow 的註解。
5. **上限與重試不變（V-5）**：每次嘗試最多 180 秒、失敗或逾時重試一次、整個步驟 7 分鐘（D-104 第 1 點）。

### Relationship / Evidence

- **起因**：D-104 第 5 點留下的題目（題目清單第 14 題之 2）。D-104 的實測（#223）：安裝步驟 36～40 秒，幾乎都在 apt 裝系統套件（主要是字型），瀏覽器的下載只占幾秒。
- **查到的事實**（草稿 61 第二節）：執行環境固定 `ubuntu-24.04`，映像本身裝了 Chrome 與它需要的函式庫（單元測試的 ChromeHeadless 就是用它）；E2E 沒有畫面比對，唯一的截圖要設 `QI_E2E_SCREENSHOT_DIR` 才存，CI 沒有設。
- **試跑的結果**（本修法 PR #261 的 `frontend-check`）：第一次（提交 `cabbd30`，run `47464594761`）安裝步驟 7 秒（修改之前 36～40 秒），E2E 22 通過、3 略過，與修改之前相同。第二次是加上這一段文字的提交所觸發的那一次，結果寫在 PR 的說明（條文不能記自己這個提交的結果）。
- **沒有驗證的**：本機不能代表 CI（開發用的容器已經裝好瀏覽器與相依套件）；runner 的映像之後換版時函式庫會不會少；`check (windows)`、`law-selftest (windows)` 不安裝 Playwright，沒有逐行確認，只看了 `frontend-check.yml`。
- **與既有裁決的關係**：取代 D-104 第 2 點；不改 D-105（沒有動到前端時跳過安裝與 E2E）。

### Mapping

- `.github/workflows/frontend-check.yml`
- 草稿 `docs/harness/61-frontend-check-without-deps-draft.md`

---

## D-113 — D-099 批 4 的做法：落後清單的比對、假回應的涵蓋與缺口清單

### Status

`accepted`（2026-12-05，負責人對 `docs/harness/64-contract-lag-and-coverage-draft.md` 的 Z-1～Z-10 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 Z-n）。補充 D-099 第 4 點的格式、取代 D-099 第 6 點「先只列出、清空之後改成擋下」的做法；D-099 其餘各點不變。

1. **落後逐段比對（Z-1 選 A）**：重新產生一次型別，與提交的型別檔 `src/app/contract/http-contract.generated.ts` 逐段比對。一個端點一段（包含它在端點表 `HttpContract` 的那一行）、一種形狀一段。段落不同、提交的檔案少了或多了那一段，就是落後。實際落後的項目必須與 `contract-lag.txt` 完全相同（D-099 第 4 點）。
2. **列舉另外算一行（Z-2 選 B）**：列舉的值改了，清單寫 `enum 名稱`，用到它的端點不算落後。清單的寫法因此有四種：`方法 路徑`、`方法 路徑 形狀`、`enum 名稱`，以及回應的外殼 `envelope` 與檔頭 `header`。項目後面可以接裁決編號（`D-nnn`），不影響比對。
3. **程式與接法（Z-3）**：`tools/contract/contract-check.js`（邏輯）、`tools/contract/check.js`（命令列）、`tools/contract/contract-check.test.js`（測試）。`package.json` 新增 `contract:check`，`test:contract` 一併跑兩份測試，`verify:frontend` 加上 `contract:check`。`frontend-check.yml` 在 `contract generator tests` 之後加一步 `contract check`。
4. **「前端呼叫的端點」由程式推得（Z-4 選 A）**：`src/app` 裡非測試（不是 `*.spec.ts`）、不在 `contract/` 目錄的檔案，引用了哪些產生的 `…Data` 型別（含形狀的型別），對應的端點就算前端呼叫的端點。不另外維護清單。
5. **不擋「service 的回應型別不是產生的」（Z-5 選 A）**：這一輪不檢查，列為擋不到的。現況見 Evidence：有 5 個呼叫是這樣。
6. **「有假回應」的認定（Z-6）**：掃 `src/**/*.spec.ts` 與 `e2e/src/**/*.ts`，找 `contractResponse`、`contractData`、`contractVariantResponse`、`contractVariant` 的呼叫。端點（與形狀）要寫成字串字面值；不是字面值、端點不在端點表、形狀不是那個端點的形狀，都擋下並指出檔案與行號。有多種形狀的端點，沒有指定形狀的呼叫不算涵蓋任何一種。
7. **一開始就擋下，另設涵蓋缺口清單（Z-7 選 B）**：`frontends/quality-inspection-frontend/contract-coverage-gaps.txt`，類別 `baseline`，規則與落後清單相同：前端呼叫的端點裡沒有假回應的形狀，必須與清單完全相同；新增或改寫行要修法紀錄與簽章，只刪除行免修法。現在沒有缺口，所以檔案先不建立：檔案不存在等於空的清單。本修法 PR 只把路徑登記進清冊，第一個需要登記缺口的修法 PR 建立它（與 D-099 批 0 先登記 `contract-lag.txt` 的做法相同）。
8. **只看成功的形狀（Z-8 選 A）**：錯誤回應（4xx）的假回應不算。
9. **順序（Z-9）**：批 4 先做。之後的修法 PR 改 `specs/` 時，在同一個 PR 把受影響的項目加進 `contract-lag.txt`；前端的建構 PR 重新產生型別檔、修好前端之後刪掉。
10. **一個修法 PR（Z-10）**：檢查程式與測試、落後清單（空的）、`package.json`、`frontend-check.yml`、`law/manifest.txt`（登記缺口清單的路徑）、修法紀錄。不需要建構 PR。

### Relationship / Evidence

- **起因**：D-099 第 4、6 點定了「做什麼」，沒有定怎麼比對、怎麼認定。批 3（#260）之後型別檔第一次提交，才有東西可以比對。
- **對現在的前端跑的結果**（`npm run contract:check`，2026-12-05）：前端呼叫的端點 23 個；落後 0 項；沒有假回應的形狀 0 個；通過。落後清單因此一開始是空的，缺口清單不用建立。
- **缺口清單為什麼不在本修法 PR 建立**：`law_check` 用 `main` 的清冊判斷哪些路徑是律法。缺口清單的路徑在本修法 PR 才登記，同一個 PR 新增這個檔案會被判成「夾帶律法與文件以外的修改」（實際跑過，未通過）。草稿 64 的 Z-10 寫「兩份清單（都是空的）」，這一點照做不了，改成第 7 點的寫法；檢查的行為相同。
- **試過會擋下**：把契約的副本裡 `GET /review-cases/{caseId}` 完整形狀的 `dueAt` 由 `'text?'` 改成 `'text'`，對副本跑檢查：列出 `GET /review-cases/{caseId} full` 落後、沒有登記，以 1 結束。其餘情形（清單多了一行、少一種形狀的假回應、非字面值的呼叫、列舉、外殼、行尾是 CRLF）由 `contract-check.test.js` 的 35 個測試涵蓋，用的是測試自己造的小契約，不是這個 repo 的契約。
- **草稿 64 第二節有一格寫錯**：草稿說「沒有引用產生型別就呼叫後端的地方，目前沒有」，前端呼叫的端點是 28 個。檢查程式只認到 23 個。差的 5 個在 `cases.service.ts`：`start-rereview`、`assign-reviewer`、`reassign-reviewer`、`assign-rereviewer`、`reassign-rereviewer`，回應都寫成 `ApiResponse<unknown>`（它們的 data 用不到），沒有引用產生的型別。這正是第 5 點說的洞：這 5 個端點現在不在涵蓋的檢查範圍內。讓它們引用產生的型別是前端的建構修改，不能放在本修法 PR；那個建構 PR 併入時，若有端點還沒有假回應，`contract check` 會擋下，要在同一個 PR 補上。
- **擋不到的**（除了 D-099 已經列的）：第 5 點的洞；有假回應但沒有測試斷言它造成的畫面；假回應的值不合理但型別正確；掃描是文字比對，不是 TypeScript 的語法樹，註解或字串裡寫了型別名稱或輔助函式的呼叫也會被算進去。
- **沒有驗證的**：本修法 PR 的 `frontend-check` 會跑新的那一步，結果寫在 PR 的說明（條文不能記自己這個提交的結果）；Windows 上只用測試確認了 CRLF 不造成誤判，沒有在 Windows 上實際跑過 `verify:frontend`。
- **與既有裁決的關係**：補充 D-099 第 4 點；取代 D-099 第 6 點的落地方式（效果相同，少一個修法 PR）。草稿 62、63 的修法 PR 依第 9 點登記落後。

### Mapping

- `frontends/quality-inspection-frontend/tools/contract/contract-check.js`、`check.js`、`contract-check.test.js`、`README.md`
- `frontends/quality-inspection-frontend/contract-lag.txt`；`contract-coverage-gaps.txt`（只登記路徑，檔案還不存在）
- `frontends/quality-inspection-frontend/package.json`
- `.github/workflows/frontend-check.yml`
- `law/manifest.txt`
- 草稿 `docs/harness/64-contract-lag-and-coverage-draft.md`

---

## D-114 — 草稿沒有送出時間：案件詳情的複審脈絡與修訂歷程的契約

### Status

`accepted`（2026-12-05，負責人對 `docs/harness/62-rereview-context-submitted-at-draft.md` 的 W-1～W-5 全部照建議裁決；做修法 PR 時發現的兩件事，同一天指示照建議處理，見第 3、5 點）

### Decision

只改 HTTP 契約與範例，不改程式的行為（W-5）。

1. **案件詳情的複審脈絡（W-1 選 A）**：`GET /review-cases/{caseId}` 完整形狀的 `rereviewContext`，`currentSubmission.submittedAt` 改成 `'text?'`，`editableSubmission.submittedAt` 改成 `'null'`，`basedOnVersion.submittedAt` 不動。與 `initialReviewContext` 相同。理由：有草稿時這兩個參照指到草稿，草稿沒有送出時間（只有提交會寫入）。
2. **加經過 HTTP 的範例（W-2、W-3 都選 A）**：初審醫師、複審醫師有草稿時讀案件詳情，各一個。要寫成 `when.http`：回應的契約比對只看得到經過 HTTP 的回應，寫成 `run` 的範例比對不到。
3. **修訂歷程（做修法 PR 時發現，負責人指示一起改）**：`GET /review-cases/{caseId}/revision-history` 的 `submissions[].submittedAt` 改成 `'text?'`，並加一個經過 HTTP 的範例（複審醫師有草稿時讀修訂歷程）。理由相同：歷程會列出草稿，草稿沒有送出時間。**修訂歷程該不該列出草稿是行為的問題，本裁決不處理**，另立一題。
4. **前端（W-4）**：本修法 PR 在 `contract-lag.txt` 登記受影響的四項。前端的建構 PR 等第 5 點收尾之後重新產生型別檔、刪掉 `contract-samples.ts` 的 `REREVIEW_DRAFT_SUBMITTED_AT`，並刪掉清單裡的行。
5. **過渡中的形狀（D-094 第 10 點的機制）**：既有測試 `PermanentBlindReviewReadApiTest` 的假資料直接往資料庫寫入複審草稿，並替草稿填了送出時間。正式的程式做不出這種資料。第 1 點改完之後，這筆假資料造成的回應不符合契約，而測試檔不是律法，不能在修法 PR 修；先修假資料則會讓現在的契約不符。所以分三步：
   1. **本修法 PR**：案件詳情多一種形狀 `full-rereview-draft-with-time`，標 `transition: D-114`。它與 `full` 只差在 `rereviewContext.editableSubmission` 必有、它的 `submittedAt` 是文字，所以每筆回應仍然剛好符合一種形狀。
   2. **建構 PR**：修掉假資料（草稿不填送出時間）。
   3. **收尾的修法 PR**：刪掉這一種形狀與 `contract-lag.txt` 對應的那一行。
   負責人原本同意的做法是把測試登記進已知失敗清單；做的時候發現行不通（契約問題由建置的閘門直接判決，不是某一個測試失敗），改用這個既有的機制，效果相同，多一個收尾的修法 PR。

### Relationship / Evidence

- **起因**：D-099 批 3（#260）把前端的假回應改成經過契約產生的型別，編譯器指出複審草稿的 `submittedAt` 是 null，契約卻寫必有。
- **先紅後綠**（本機，JDK 17，`./gradlew cleanTest test`）：

  | 步驟 | 結果 |
  |---|---|
  | 只加第 2 點的範例，不改契約 | 建置失敗，契約問題 3 個：`rereviewContext.currentSubmission.submittedAt`、`editableSubmission.submittedAt` 不可為 null（另一個是「不符合任何一種形狀」） |
  | 再改第 1 點的契約 | 建置失敗，契約問題 2 個：`GET /review-cases/c1` 的 `rereviewContext.editableSubmission.submittedAt` 預期 null、實際是字串（3 次）。來源是第 5 點的假資料 |
  | 暫時修掉假資料（沒有提交） | 建置失敗，契約問題 1 個：`GET /review-cases/c1/revision-history` 的 `submissions[2].submittedAt` 不可為 null。這是第 3 點 |
  | 本修法 PR 的內容（第 1～3、5 點，假資料不動） | 建置成功，契約問題 0；過渡中 1 項：`full-rereview-draft-with-time` 觀察到 3 次 |
  | 本修法 PR 的內容，再暫時修掉假資料（沒有提交） | 建置成功，契約問題 0；過渡中的形狀觀察到 0 次。第 5 點之 2 的建構走得通 |

- **程式的依據**：`ReviewSubmission` 只有 `submit()` 會寫入 `submittedAt`；`GetReviewCaseDetailUseCase` 兩個脈絡的寫法相同（有草稿時 `currentSubmission`、`editableSubmission` 都是草稿）；`GetRevisionHistoryUseCase` 沒有過濾草稿。
- **前端的契約檢查**（`npm run contract:check`）：改完契約後列出四項落後，登記進清單之後通過。
- **沒有驗證的**：對 Oracle 的行為；其他端點有沒有同一類問題（契約寫必有、沒有被經過 HTTP 的測試涵蓋的情境實際是 null），只處理了這次碰到的；修訂歷程列出草稿是不是符合權威文件，沒有查。
- **進度（2026-12-05）**：第 5 點之 1 是修法 PR #264；之 2 是建構 PR #265（假資料修掉之後，過渡中的形狀觀察到 0 次）；之 3 的收尾修法 PR 刪除 `full-rereview-draft-with-time` 與 `contract-lag.txt` 對應的兩行（那一種形狀，以及端點的聯集：形狀刪掉之後聯集與提交的型別檔相同），`http.yaml` 不再有 D-114 過渡中的形狀。前端落後清單剩兩項（`GET /review-cases/{caseId} full`、修訂歷程），等第 4 點的建構 PR。
- **與既有裁決的關係**：用 D-094 第 10 點的過渡機制、D-113 的落後清單；不改任何行為的裁決。

### Mapping

- `specs/review-case/http.yaml`、`specs/review-case/examples.yaml`
- `frontends/quality-inspection-frontend/contract-lag.txt`
- 草稿 `docs/harness/62-rereview-context-submitted-at-draft.md`

---

## D-115 — HTTP 契約裡只有固定幾個值的欄位改成列舉；列舉可以指到別的目錄

### Status

`accepted`（2026-12-05，負責人對 `docs/harness/63-contract-text-fields-as-enums-draft.md` 的 X-1～X-7 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 X-n）。只改契約、列舉與兩個工具，不改程式的行為。

1. **分兩類處理（X-1 選 A）**：已經有列舉、只是在別的目錄的（第 2 點）；還沒有列舉的（第 3 點）。
2. **列舉可以指到別的目錄（X-2 選 A）**：HTTP 契約的純量型別多一種寫法 `enum <目錄>.<名稱>`，例如 `enum review-submission.ReviewStage`。沒有寫目錄時只找同目錄（不變）。那個目錄不必有 `http.yaml`。後端的比對器與前端的產生器都支援；前端的型別用列舉的名稱，不含目錄。用這個寫法改掉的欄位（都在 `specs/review-case/http.yaml`）：
   - `stage`（9 處）→ `enum review-submission.ReviewStage`
   - 送出版本的 `status`（17 處）→ `enum review-submission.SubmissionStatus`
   - `GetReviewCaseScoreSheet` 的 `scoreType`、`requiredRule` → `enum score-sheet.ScoreType`、`enum score-sheet.RequiredRule`
3. **新立五個列舉（X-3 選 B、X-4 選 A）**，在 `specs/review-case/model.yaml`：
   - `ProjectionType`：`FULL`、`METADATA_ONLY`（案件列表每一列、案件詳情，3 處）
   - `InitialReviewPageMode`：`NEW_INITIAL_REVIEW`、`EDIT_DRAFT`、`REVISION`、`READONLY_BLOCKED`
   - `RereviewPageMode`：`NEW_REREVIEW`、`EDIT_DRAFT`、`REVISION`、`READONLY_BLOCKED`
   - `AssignmentPageMode`：`ASSIGN_INITIAL`、`REASSIGN_INITIAL`、`MIXED_ASSIGNMENT`、`READONLY_BLOCKED`
   - `AssignmentCandidateRole`：`REVIEWER`、`REREVIEWER`
   三種 `pageMode` 各自一個列舉：三個脈絡的值不同，合成一個的話初審脈絡就可以合法地送 `NEW_REREVIEW`。
4. **`allowedActions` 這一輪不立（X-3 選 B）**：值就是指令的名稱，是一個列舉還是每個脈絡一個要先想清楚，另立一題。
5. **`actorRole`、`blockedReason`、`tone` 這一輪不立（X-5 選 A）**：`actorRole` 牽涉雙角色的身分怎麼表示（D-107）；`blockedReason` 的值沒有清點、散在多處。
6. **來源（X-6）**：第 3 點五個列舉的 `source` 是本裁決，`model.yaml` 註明值是照現在的程式立的，不是從權威文件推得的。
7. **分批（X-7）**：草稿的第一批（工具）與第二批（契約）合成本修法 PR；工具的修改先寫測試。第三批是前端的建構 PR：重新產生型別檔、拿掉對應的 `assumed()`、清掉落後清單。後端不用改。

### Relationship / Evidence

- **起因**：D-099 批 3（#260）前端改用契約產生的型別之後，這些欄位在型別上只是 `string`，前端用 `assumed<T>()` 自己收窄，收窄的聯集沒有來源；後端多送一個值、前端拼錯值，都沒有東西會發現。
- **值的依據（讀程式）**：`GetReviewCaseDetailUseCase`（兩個審查脈絡的 `pageMode`）、`GetCaseAssignmentContextUseCase.resolvePageMode`（分派脈絡的 `pageMode`）、`AssignmentCandidateRole`（Java 的列舉）；`projectionType` 在正式的程式裡只出現 `"FULL"` 與 `"METADATA_ONLY"` 兩個字面值。
- **工具先寫測試**：
  - 前端的產生器：加 2 個測試，先是失敗的（30 個裡 2 個失敗），實作之後 `npm run test:contract` 65 個全過。重新產生的型別檔在改契約之前與提交的逐字相同（工具的修改不影響既有的輸出）。改契約之後，產生器的測試裡用現行契約編譯假回應的四個案例，假資料的 `projectionType` 原本寫 `'M'`，改成 `'METADATA_ONLY'`（其中兩個因此先失敗：編譯器先指出 `'M'` 不是列舉的值）。
  - 後端的比對器：`HttpContractEvaluatorTest` 加 5 個測試（別的目錄的列舉照那個目錄的值比對、可為 null、目錄或列舉不存在是載入問題、沒有寫目錄時不找別的目錄、沒有 `http.yaml` 的目錄也讀得到列舉），先是 5 個失敗，實作之後全過。
- **整體的結果**（本機，JDK 17，`./gradlew cleanTest test`）：改完契約之後建置成功，HTTP 契約報告問題 0。既有測試的假資料沒有不在列舉裡的值，所以不需要過渡中的形狀。
- **確認比對器真的在擋**：暫時把 `ProjectionType` 改成只有 `FULL`、`ReviewStage` 改成只有 `INITIAL`（沒有提交），建置失敗，契約問題 27 個（「不是 ProjectionType 的值」「不是 review-submission.ReviewStage 的值」）；還原之後通過。
- **前端的契約檢查**：改完契約後 `npm run contract:check` 列出 21 項落後（16 個端點或形狀、5 個新的列舉），登記進 `contract-lag.txt` 之後通過。
- **與草稿不同的地方**：草稿說要改三個工具（比對器、`spec_lint`、產生器）。`spec_lint` 不檢查 `http.yaml` 的列舉（`specs/README.md` 第七節第 7 點），所以只改兩個。
- **沒有驗證的**：第 3 點的值是讀程式整理的，加上測試裡觀察到的回應都符合；沒有窮舉的證明（程式之後多送一個值，要有經過 HTTP 的測試觀察到才會被擋）。其他目錄的契約（`review-project`、`sampling-batch`、`score-sheet`、報表）有沒有同樣的 `text` 欄位，沒有查。對 Oracle 的行為。
- **與既有裁決的關係**：D-088（HTTP 契約的寫法）多一種純量型別的寫法；D-113 的落後清單第一次登記這麼多項。

### Mapping

- `specs/review-case/http.yaml`、`specs/review-case/model.yaml`、`specs/README.md`
- `services/quality-inspection-service/src/test/java/com/tzuchi/his/quality/inspection/acceptance/http/`（`HttpContract.java`、`JsonShape.java`、`HttpContractEvaluatorTest.java`）
- `frontends/quality-inspection-frontend/tools/contract/`（`contract-types.js`、測試、`README.md`）
- `frontends/quality-inspection-frontend/contract-lag.txt`
- 草稿 `docs/harness/63-contract-text-fields-as-enums-draft.md`

## D-116 — 合併衝突的標記不得留在文字檔裡，由規格檢查擋下

### Status

`accepted`（2026-12-05，負責人對 `docs/harness/65-doc-conflict-markers-and-stale-status-draft.md` 的 A-1～A-8 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 A-n）。本裁決的修法 PR 只做第 1～5 點；第 6、7 點是文件 PR。

1. **擋（A-1 選 A）**：文字檔裡留著合併衝突的標記時，檢查未通過。
2. **放在規格檢查（A-2 選 A）**：做在 `harness-core/spec_lint.py`，跟著既有的必要檢查 `spec-check` 跑，不新增程式與 workflow。範圍是整個專案，不只 `specs/`。
3. **掃哪些檔案（A-3 選 A）**：git 追蹤的檔案裡，副檔名是 `.md`、`.yaml`、`.yml`、`.json`、`.txt`、`.java`、`.ts`、`.html`、`.scss`、`.gradle`、`.py` 的（不分大小寫）。不是 git 的工作目錄時（例如檢查程式自己的測試）掃整個目錄，跳過名稱以 `.` 開頭的資料夾與 `node_modules`；報告會寫明用的是哪一種。
4. **什麼算標記（A-4）**：一行的開頭是七個 `<` 加一個空白，或七個 `>` 加一個空白。整行剛好是七個 `=` 的，只有同一個檔案也有前兩者之一時才算。照位元組比對，檔案不是 UTF-8 也照掃；行尾是 CRLF 也認得。
5. **沒有例外清單（A-5）**：只認行首。說明標記的文件把標記寫在行內（反引號、表格裡）不會被判到；檢查程式與它的測試自己用乘法組出標記。
6. **現況只留一個地方寫（A-6 選 A）**：`docs/harness/03-harness-plan.md`、`05-current-state.md` 的現況段落改成指向最新的交接文件與題目清單，只留不會過期的內容。不訂更新的時間點，不加「多久沒改」的檢查。
7. **改之前先列給負責人看（A-7）**：文件 PR 動手之前，先列出兩份文件哪些段落是現況、哪些是定義，負責人看過再刪。
8. **分批（A-8）**：修法 PR（第 1～5 點：檢查程式、測試、本裁決、修法紀錄）與文件 PR（第 6、7 點）分開，互不相依。

### Relationship / Evidence

- **起因**：帶著衝突標記的文件曾被推上 PR（#201 的 `14f1e93`），沒有任何檢查會擋；程式檔有標記時編譯或測試會失敗，Markdown 與 YAML 的註解不會。題目清單待辦第 6 題（草稿 48 的 L-3）。
- **先寫測試**：`harness-core/tests/test_spec_lint.py` 加 `ConflictMarkerTest` 15 個測試。實作之前 9 個失敗（要擋的案例都沒有被擋；另外 6 個是「不該判到」的案例，本來就通過）；實作之後 `test_spec_lint` 144 個全過。
- **涵蓋的案例**：三種標記與行號、十一種副檔名、其他副檔名不掃、行內與縮排的不算、要剛好七個而且後面有空白、單獨的七個等號不算、七個等號要整行、CRLF、不是 UTF-8 的檔案、git 工作目錄只掃追蹤的檔案、追蹤中但磁碟上沒有的檔案跳過、不是 git 時跳過隱藏的資料夾與 `node_modules`、規格本身沒有問題時標記也會擋、報告寫出掃了幾個檔案。
- **對現在的專案試跑**（草稿第四節說沒有試跑的那一項）：`python3 harness-core/spec_lint.py --design-docs docs/02-ddd --testing-docs docs/04-testing --report-only spec-draft` 掃了 1287 個追蹤的檔案，問題 0 個，結果通過，沒有誤判。
- **確認真的在擋**：暫時在 `docs/harness/README.md` 的最後加一行標記（沒有提交），結果是未通過，報告列出 `docs/harness/README.md:122`；還原之後通過。
- **本機的限制**：`harness-core/tests` 全部 246 個裡有 34 個錯誤，都是本機沒有 `ssh-keygen`（簽章相關的測試），與這次修改無關，修改前的 `main` 也是這 34 個；這些測試由 CI 的 `law-selftest` 跑。
- **沒有驗證的**：Windows 上的行為（路徑、git 的輸出）；非常大的檔案（整個檔案讀進記憶體）；沒有副檔名或不在清單裡的文字檔（例如 `Dockerfile`、`.sh`、`.xml`、`.properties`、`.js`）不在範圍內，是照草稿的清單，沒有另外評估要不要加。
- **與既有裁決的關係**：D-061（規格檢查）多一項與規格格式無關的檢查；`harness-core/VERSION` 是 `law_check.py` 的版本，這次沒有動。

### Mapping

- `harness-core/spec_lint.py`、`harness-core/tests/test_spec_lint.py`、`harness-core/README.md`
- 草稿 `docs/harness/65-doc-conflict-markers-and-stale-status-draft.md`

## D-117 — 專案用名稱選：儀表板與案件列表的專案改成下拉選單

### Status

`accepted`（2026-12-05，負責人對 `docs/harness/66-project-selector-draft.md` 的 B-1～B-8 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 B-n）。只改頁面的行為；後端、規格（`specs/`）與 HTTP 契約都不改。

1. **儀表板（UI-015）的專案改成下拉選單（B-1 選 A）**：選項是「全部專案」加上 `GET /review-projects` 回的每一個專案；顯示名稱，送出的是 `projectId`。
2. **案件列表（UI-009）加專案的篩選（B-2 選 A）**：同一個下拉選單，送 `ListReviewCases` 的 `projectId`。
3. **醫師的列表不顯示專案的篩選（B-3 選 A）**：只持有 `REVIEWER`、`REREVIEWER` 的帳號不能列出專案（RP-G-01，D-051），不顯示、也不呼叫。不為此修改誰能列出專案；不從目前這一頁的案件湊出清單。
4. **選單顯示什麼（B-4）**：專案的名稱；清單裡同名的後面加代碼；`DEACTIVATED` 的也列出，標示「已停用」，照樣可以選（報表與舊案件仍然屬於它）。
5. **先用一般的下拉選單（B-5 選 A）**：`ListReviewProjects` 一次回全部、沒有分頁；現在沒有資料量的依據。可搜尋的選單留作之後的方向。
6. **列出專案失敗時（B-6）**：選單只剩「全部專案」，旁邊顯示「專案清單載入失敗」；頁面其他功能照常。不退回文字框。
7. **雙角色（B-7）**：看所有角色的聯集，有任何一個能列出專案的角色就顯示。實際能不能呼叫由後端決定（D-107）；被拒絕時照第 6 點。
8. **分批（B-8）**：本修法 PR 只有裁決與兩份頁面規格。前端是一個建構 PR，依據寫 D-117：`ReviewProjectsService`（回應型別用契約產生的 `ListReviewProjectsData`）、共用的下拉選單元件、兩個頁面接上；單元測試與 E2E 的假回應經過 `contract-fixture`。

### Relationship / Evidence

- **起因**：題目清單待辦第 9 題（負責人 2026-11-27）：使用者很難記住 `projectId`。儀表板要在文字框輸入專案代碼；案件列表沒有專案的篩選；專案的管理頁（UI-001～005）還沒有做，沒有畫面能查到 `projectId`。
- **後端不用改的依據（讀規格與契約）**：`specs/review-project/http.yaml` 的 `ListReviewProjects`（`GET /review-projects`，回 `{ items }`，每一項有 `projectId`、`hospitalId`、`name`、`description`、`status`、`scoreSheetVersionId`、`currentVersionNumber`、`currentVersionPublished`）；RP-G-01（誰可以呼叫）、RP-LST-01（院區範圍）；`ListReviewCases` 收選填的 `projectId`。
- **與草稿不同的地方**：草稿的 B-8 寫「一個 PR」。裁決編號要先在 `main` 的 decision-log 生效，建構的提交才能寫它（D-097），而且修法與程式不能在同一個 PR，所以分成本修法 PR 與之後的建構 PR。頁面規格（`docs/05-ui/`，不是律法路徑）放在本 PR，前端照它做。
- **寫進頁面規格、草稿沒有寫的細節**：清單還沒回來時選單只有「全部專案」；失敗不自動重試；案件列表換頁籤時保留所選的專案；選項的順序照回應。
- **沒有驗證的**：`GET /review-projects` 沒有對著執行中的後端看過實際回應（只讀了契約；契約由後端的 HTTP 測試比對）。專案數量的實際規模。匯出（UI-017）要不要加專案的條件沒有處理，後端的 `ExportReport` 收不收 `projectId` 沒有確認。`SYSTEM_ADMIN` 選了院區時，專案清單沒有跟著縮小（列在 UI-015 的「本版不做」）。本 PR 沒有程式，頁面的行為要到建構 PR 才有測試。
- **與既有裁決的關係**：D-051（醫師不能列出專案）不變；D-107（雙角色由後端決定）；UI-015 原本依負責人 2026-11-17 的裁決用文字欄位、把下拉選單列為「本版不做」，本裁決取代那一項。

### Mapping

- `docs/05-ui/ui-page-spec-ui015儀表板頁.md`、`docs/05-ui/ui-page-spec-ui009案件列表頁.md`
- 草稿 `docs/harness/66-project-selector-draft.md`

## D-118 — D-115 沒有立的四個欄位立成列舉：`allowedActions`、`actorRole`、`blockedReason`、`tone`

### Status

`accepted`（2026-12-05，負責人對 `docs/harness/67-contract-remaining-text-fields-draft.md` 的 C-1～C-9 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 C-n）。只改契約與列舉，不改程式的行為；兩個工具（後端的比對器、前端的產生器）不用改。

1. **`allowedActions` 每個脈絡一個列舉（C-1 選 A）**，在 `specs/review-case/model.yaml`，契約寫成 `[ enum X ]`：
   - `InitialReviewAction`：`START_INITIAL_REVIEW`、`SAVE_INITIAL_REVIEW_DRAFT`、`SUBMIT_INITIAL_REVIEW`、`REVISE_INITIAL_REVIEW`、`FIX_INITIAL_REVIEW`
   - `RereviewAction`：`START_REREVIEW`、`SAVE_REREVIEW_DRAFT`、`SUBMIT_REREVIEW`、`REVISE_REREVIEW`、`CLOSE_REREVIEW`
   - `AssignmentAction`：`ASSIGN_REVIEWER`、`REASSIGN_REVIEWER`、`ASSIGN_REREVIEWER`、`REASSIGN_REREVIEWER`
2. **值與 use case 的對應只給人看（C-2 選 A）**：寫在 `model.yaml` 的 `note`，不做機械的檢查。分派的四個值不是一個值對一個 use case。
3. **`actorRole`（C-3 選 A）**：`CaseDetailActorRole`，值是 `HOSPITAL_MANAGER`、`REVIEWER`、`REREVIEWER`、`AUDITOR`。意思是這次讀取採用的身分（D-107）；`SYSTEM_ADMIN` 的回應是 metadata 的形狀，沒有這個欄位，所以不在列舉裡。
4. **`blockedReason` 每個脈絡一個列舉（C-4 選 A）**，重複的值各自列；契約寫成 `'enum X?'`：
   - `InitialReviewBlockedReason`：`ROLE_DENIED`、`NOT_ASSIGNED_REVIEWER`、`CASE_ALREADY_CLOSED`、`CASE_ALREADY_CANCELLED`、`INITIAL_REVIEW_FIXED`、`CASE_NOT_IN_INITIAL_REVIEW_STAGE`
   - `RereviewBlockedReason`：`ROLE_DENIED`、`NOT_ASSIGNED_REREVIEWER`、`CASE_ALREADY_CANCELLED`、`CASE_ALREADY_CLOSED`、`CASE_NOT_IN_REREVIEW_STAGE`
   - `AssignmentBlockedReason`：`CASE_ALREADY_CLOSED`、`CASE_ALREADY_CANCELLED`、`CASE_NOT_ASSIGNABLE_IN_CURRENT_STATUS`、`REVIEWER_ASSIGNMENT_MISSING`
   - `AssignmentCandidateBlockedReason`：`CANDIDATE_INACTIVE`、`INITIAL_ASSIGNMENT_NOT_ALLOWED`、`REREVIEW_ASSIGNMENT_NOT_ALLOWED`、`REREVIEWER_SAME_AS_REVIEWER`、`REREVIEWER_HAS_READ_INITIAL`
   - `SamplingBlockedReason`（`specs/sampling-batch/model.yaml`）：`PROJECT_VERSION_NOT_PUBLISHED`、`PROJECT_NOT_ACTIVE`
5. **`tone`（C-5 選 A）**：`PostExecuteTone`（`specs/sampling-batch/model.yaml`），值照程式現況是小寫的 `success`、`failed`。不改成大寫。
6. **前端自己造的值不進契約（C-6 選 A）**：`ASSIGNMENT_CONTEXT_LOAD_FAILED`、`CASE_DETAIL_LOAD_FAILED` 是前端在載入失敗時自己設的。前端改成用另外的欄位或型別表示「載入失敗」，不與後端的 `blockedReason` 混在一起。做法在建構 PR 決定。
7. **前端每一個值都要有訊息（C-7 選 A）**：建構 PR 補上現在沒有訊息的值，拿掉後端不會送的 `HOSPITAL_SCOPE_MISMATCH`；訊息的對照表用列舉當鍵，之後少一個編譯就失敗。訊息的文字由負責人在建構 PR 看過。
8. **記一筆漏網（C-8 選 A）**：`docs/harness/12-escaped-defects.md` 的 E-12。
9. **分批（C-9）**：本修法 PR 是契約 10 處、新立 10 個列舉、落後清單 14 項。之後是前端的建構 PR：重新產生型別、三個頁面改用列舉、第 6、7 點、清掉落後清單。後端不用改。

### Relationship / Evidence

- **起因**：D-115 第 4、5 點留下的四個欄位。草稿 67 清點了後端實際會送的值（讀程式）與前端的用法。
- **值的依據（讀程式）**：`GetReviewCaseDetailUseCase`（`actorRole`、初審與複審脈絡的 `allowedActions`、`blockedReason`）、`GetCaseAssignmentContextUseCase`（分派脈絡）、`ListCaseAssignmentCandidatesUseCase`（候選人）、`GetSamplingExecuteContextUseCase`（抽選的 `blockedReason`、`tone`）。這些值在程式裡是字串字面值，不是 Java 的列舉。
- **`[ enum X ]` 與 `'enum X?'` 兩個工具都能直接用**（草稿第四節說沒有試過的那一項）：前端的產生器產生出 `InitialReviewAction[]`、`InitialReviewBlockedReason | null` 等型別（試產生後還原，型別檔沒有進本 PR）；後端的比對器照列舉比對陣列的每一項。兩個工具都沒有改。
- **整體的結果**（本機，JDK 17，`./gradlew cleanTest test`）：建置成功，HTTP 契約報告觀察到 750 筆交換，強制的問題 0。既有測試觀察到的值都在列舉裡，不需要過渡中的形狀。
- **哪些值有被測試觀察到**（草稿第四節說沒有查的那一項）：暫時把十個列舉的值都換成一個不存在的值（沒有提交），建置失敗，契約問題 43 個；報告列出的「不是某列舉的值」就是測試實際觀察到的值。十個列舉共 42 個值，觀察到 23 個：

  | 列舉 | 觀察到 | 沒有觀察到 |
  |---|---|---|
  | `CaseDetailActorRole` | 4 個全部 | — |
  | `InitialReviewAction` | `SAVE_…DRAFT`、`SUBMIT_…`、`REVISE_…` | `START_INITIAL_REVIEW`、`FIX_INITIAL_REVIEW` |
  | `RereviewAction` | 5 個全部 | — |
  | `AssignmentAction` | `ASSIGN_REREVIEWER`、`REASSIGN_REREVIEWER` | `ASSIGN_REVIEWER`、`REASSIGN_REVIEWER` |
  | `InitialReviewBlockedReason` | `ROLE_DENIED` | 其餘 5 個 |
  | `RereviewBlockedReason` | `ROLE_DENIED`、`NOT_ASSIGNED_REREVIEWER`、`CASE_ALREADY_CLOSED` | `CASE_ALREADY_CANCELLED`、`CASE_NOT_IN_REREVIEW_STAGE` |
  | `AssignmentBlockedReason` | `CASE_ALREADY_CLOSED` | 其餘 3 個 |
  | `AssignmentCandidateBlockedReason` | `REREVIEWER_SAME_AS_REVIEWER` | 其餘 4 個 |
  | `SamplingBlockedReason` | `PROJECT_VERSION_NOT_PUBLISHED` | `PROJECT_NOT_ACTIVE` |
  | `PostExecuteTone` | 2 個全部 | — |

  同一次實驗也確認比對器真的在擋。**沒有被觀察到的 19 個值，列舉是照程式讀出來的，沒有任何經過 HTTP 的測試會驗證它們**：後端把其中一個改名，契約比對不會發現（前端的型別仍然是舊的）。要不要補測試沒有裁決，留在題目清單。
- **前端的契約檢查**：改完契約後 `npm run contract:check` 列出 14 項落後（4 個端點或形狀、10 個新的列舉），登記進 `contract-lag.txt` 之後通過；`npm run test:contract` 65 個全過。
- **`spec_lint`**：通過；對列舉的值沒有大小寫的限制（小寫的 `success`、`failed` 沒有被指出）。
- **沒有驗證的**：值是讀程式整理的，沒有窮舉的證明；上表「沒有觀察到」的 19 個值。其他目錄的契約還有沒有同樣的 `text` 欄位，沒有查。對 Oracle 的行為。
- **與既有裁決的關係**：D-115 第 4、5 點留下的項目做完；D-107（`actorRole` 的意思）；D-113 的落後清單。草稿 67 在分支 `claude/sharp-volta-hndq5p` 上，隨前端的建構 PR 進 `main`（負責人 2026-12-05 指示）。

### Mapping

- `specs/review-case/http.yaml`、`specs/review-case/model.yaml`
- `specs/sampling-batch/http.yaml`、`specs/sampling-batch/model.yaml`
- `frontends/quality-inspection-frontend/contract-lag.txt`
- `docs/harness/12-escaped-defects.md`（E-12）
- 草稿 `docs/harness/67-contract-remaining-text-fields-draft.md`（隨建構 PR 帶入）

---

## D-119 — 修訂歷程只列送出過的提交，不列草稿

### Status

`accepted`（2026-12-05，負責人指示「修訂歷程不用列出草稿」，並對 `docs/harness/69-revision-history-without-drafts-draft.md` 的 H-1～H-7 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 H-n）。

1. **對所有角色都不列（H-1 選 A）**：包含草稿的作者本人。作者在作業頁看得到自己的草稿；歷程的意思是「送出過的版本」。
2. **寫成規則（H-2 選 A）**：`GetRevisionHistory` 新增 RC-RVH-06——歷程只列出 `SUBMITTED`、`SUPERSEDED` 的提交。
3. **只有草稿的案件（H-3 選 A）**：回 200，`entries`（HTTP 的 `submissions`）是空的清單，不是 404。
4. **契約（H-4 選 A）**：`GET /review-cases/{caseId}/revision-history` 的 `submissions[].submittedAt` 改回 `text`（不再可為 null），`status` 維持 `enum SubmissionStatus`。**分兩步做**，理由見第 7 點：本修法 PR 只把這個端點標成 `transition: D-119`，形狀不動；收尾的修法 PR 才改回 `text` 並拿掉標記。
5. **靠歷程觀察草稿的 10 個範例（H-5 選 A）**：改用 `GetSubmissionDetail` 觀察。
6. **UI-014 §9.2（H-6 選 A）**：刪掉「可顯示目前是否仍在 draft 階段」。
7. **分批（H-7）**：
   1. **本修法 PR**：本裁決、RC-RVH-06、範例、契約的過渡標記、UI-014、`api-spec.md` §13.2。斷言「草稿不列」的 4 項在程式改好之前會失敗，登記進 `known-test-failures.txt`。
   2. **建構 PR**：`GetRevisionHistoryUseCase` 過濾草稿，清掉已知失敗清單的 4 行。
   3. **收尾的修法 PR**：契約的 `submittedAt` 改回 `text`、拿掉 `transition`、`contract-lag.txt` 登記修訂歷程一項。
   4. **前端的建構 PR**：重新產生型別、清掉落後清單。

   契約不能在本修法 PR 直接改回 `text`：程式還會送出草稿（`submittedAt` 是 null），建置的閘門會直接判不符。也不能維持 `'text?'` 不標過渡：建構 PR 之後不會再有 null，「可為 null 的欄位要觀察到 null」的涵蓋檢查會失敗，而建構 PR 不能改契約。所以用 D-101 的寫法把整個端點標成過渡中（涵蓋不評估，觀察到的回應照常比對）。D-101 原本是給還沒有建構的新端點用的；這裡用在既有的端點，機制相同。

### Relationship / Evidence

- **起因**：D-114 第 3 點留下的題目（「修訂歷程該不該列出草稿是行為的問題，本裁決不處理」）。
- **現況（讀程式）**：`GetRevisionHistoryUseCase` 用 `findAllByCaseId` 取出所有提交，沒有照狀態過濾；`usecases.yaml` 原本沒有任何一條規則說列不列草稿。
- **這次改動收緊的一點**：管理者、稽核讀歷程是完整內容（RC-VIS-01），歷程列出草稿時，還沒有送出的草稿也在裡面。不列之後歷程裡沒有草稿。**但提交明細（`GetSubmissionDetail`）仍然讀得到草稿**：本次改寫的範例裡，管理者讀複審草稿、讀改派前後兩位初審醫師的草稿都成功。所以「管理者讀不到未送出的草稿」不是本裁決的效果；要不要限制提交明細，是另一個題目，本裁決不處理。
- **10 個範例**（`specs/review-case/examples.yaml`）：`starts_the_initial_review`、`saves_the_draft`、`a_started_initial_review_is_a_first_draft_scored_zero`、`a_started_rereview_is_a_draft_scored_zero`、`a_saved_rereview_draft_is_scored`、`a_rereview_draft_cleared_of_answers_is_scored_zero`、`starts_the_rereview`、`saves_the_rereview_draft`、`restarts_with_the_same_draft_after_reopen`、`restarts_with_a_new_draft_after_reopen_and_reassign`。草稿第三節說沒有查的「這 10 個範例的操作者是否都讀得到草稿的明細」：都讀得到（下面第一列）。
- **變弱的一個斷言**：`restarts_with_the_same_draft_after_reopen` 原本斷言歷程剛好一筆（沒有另外建立草稿）；改寫之後這件事只由「`StartInitialReview` 回傳同一個 `submissionId`」表示，不再有「案件底下沒有第二筆草稿」的觀察。
- **新增與改寫的斷言**：`revision_history_visibility` 矩陣裡 `INITIAL_REVIEW_IN_PROGRESS` 的兩列（初審醫師本人、系統管理者）改成「歷程是空的」；新增 `revision_history_lists_only_submitted_versions`（複審進行中，歷程只有初審那一筆）；D-114 第 3 點經過 HTTP 的範例從「列出自己的草稿」改成 `revision_history_leaves_out_the_own_draft_over_http`。
- **先紅後綠**（本機，JDK 17，`./gradlew cleanTest test`）：

  | 步驟 | 結果 |
  |---|---|
  | 規則、範例、契約的過渡標記，不登記已知失敗 | 建置失敗：剛好 4 項失敗，就是上面斷言「草稿不列」的 4 項；10 個改寫的範例都通過；契約問題 0，過渡中 1 項（修訂歷程，觀察到 35 次） |
  | 再登記 4 項已知失敗（本修法 PR 的內容） | 建置成功 |
  | 再暫時讓 `GetRevisionHistoryUseCase` 過濾草稿（一行，沒有提交） | 建置的閘門只指出「清單裡的 4 項已經通過，要從清單移除」；沒有其他測試失敗，契約問題 0。第 7 點之 2 的建構走得通 |

- **`spec_lint`**：通過。
- **沒有驗證的**：對 Oracle 的行為；31 個用歷程的範例裡另外 21 個沒有逐一讀，只由上表第三列確認程式改完之後它們仍然通過；前端的歷程頁沒有針對草稿的程式（搜尋過），沒有實際在畫面上看；案件詳情的 `submissions` 列不列草稿不在這個題目裡，沒有查。
- **進度（2026-12-05）**：第 7 點之 1 是修法 PR #276；之 2 是建構 PR #277（`GetRevisionHistoryUseCase` 過濾草稿，已知失敗清單的 4 項清掉）；之 3 是收尾的修法 PR：`submissions[].submittedAt` 改回 `text`、拿掉 `transition: D-119`，`http.yaml` 不再有過渡中的端點或形狀；`contract-lag.txt` 登記修訂歷程一項，等之 4 前端的建構 PR。收尾的內容在本機驗過：`./gradlew cleanTest test` 建置成功，契約問題 0，過渡中 0 項。
- **與既有裁決的關係**：D-114 第 3 點的理由（歷程會列出草稿）不再成立，`submittedAt` 由第 4 點分兩步改回；用 D-101 的過渡標記、D-113 的落後清單。草稿 69 在分支 `claude/sharp-volta-hndq5p` 上，隨建構 PR 進 `main`。

### Mapping

- `specs/review-case/usecases.yaml`（RC-RVH-06）、`specs/review-case/examples.yaml`、`specs/review-case/http.yaml`
- `services/quality-inspection-service/known-test-failures.txt`
- `docs/03-contracts/api-spec.md` §13.2、`docs/05-ui/ui-page-spec-ui014revision歷程頁.md` §9.2
- 草稿 `docs/harness/69-revision-history-without-drafts-draft.md`（隨建構 PR 帶入）

---

## D-120 — HTTP 契約用到的列舉，每個值都要被測試觀察到

### Status

`accepted`（2026-12-05，負責人指示「列舉要立成閘門」，並對 `docs/harness/68-enum-values-observed-gate-draft.md` 的 G-1～G-7 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 G-n）。

1. **以列舉為單位（G-1 選 A）**：成功回應的形狀用到的列舉，它的每個值至少在某一筆成功回應觀察到一次。哪個端點、哪個欄位觀察到都算；別的目錄的契約用 `enum 目錄.名稱`（D-115）觀察到的也算。不在列舉定義裡的值不算觀察到（它本來就是違反）。
2. **放在既有的涵蓋檢查（G-2 選 A）**：`HttpContractEvaluator` 的涵蓋問題多一類。只有完整執行時算進 `enforced-problems`；有篩選條件時只列出。
3. **觀察不到的值登記在清單（G-3 選 A）**：`specs/enum-values-unobserved.txt`，一行一個 `目錄.列舉.值  D-nnn`。
   - 清冊類別是凍結基線：新增或改寫一行要修法紀錄，刪除一行不用。
   - 格式不對、列舉或值不存在、重複的項目：載入問題（任何執行都擋）。
   - 清單裡的值已經觀察到，或它的列舉沒有被任何成功回應的形狀用到：涵蓋問題，訊息寫明要刪掉那一行。清單不會留著過期的項目。
4. **先補測試（G-4 選 A）**：沒有觀察到的值先補經過 HTTP 的測試，確定到不了的才登記。立法時量到 8 個值，建構 PR #277 補了 5 個；剩下 3 個登記進清單：`sampling-batch.SamplingBatchStatus` 的 `STARTED`、`COLLECTING_CANDIDATES`、`SAMPLING`。
5. **範圍（G-5 選 A）**：`specs/` 底下所有 `http.yaml` 的成功回應用到的列舉。錯誤回應的外殼沒有列舉。
6. **過渡中的形狀與草稿層（G-6 選 A）**：只被標 `transition` 的形狀用到的列舉不檢查（D-094、D-101）；過渡中的形狀觀察到的值仍然算觀察到。`spec-draft/` 的契約照既有做法只列出、不擋，它的清單是 `spec-draft/enum-values-unobserved.txt`。
7. **分批（G-7）**：建構 PR（#277）補測試；本修法 PR 帶比對器的檢查與它自己的測試、清單、清冊的一行、本裁決。沒有後續的建構 PR。

### Relationship / Evidence

- **起因**：`docs/harness/12-escaped-defects.md` 的 E-12。契約比對只擋「觀察到的值不在列舉裡」；列舉裡有、但沒有測試觀察到的值，後端改名或拿掉不會被發現。D-118 立的 42 個值當時有 19 個是這樣（PR #275 補了測試），沒有東西防止之後再發生。
- **三個值為什麼到不了**：抽樣批次在同一個請求裡跑完，回應出去時已經是 `COMPLETED`。用測試資料把批次存成進行中的狀態再讀，回應的 `finishedAt` 是 null，`specs/sampling-batch/http.yaml` 寫的是必有，契約比對判不符（實際跑過，3 個問題）。那是契約的缺陷，另外立題（`docs/harness/25-topic-backlog.md` 第 20 題）；契約修好、補上測試之後，這三行要刪掉——不刪，閘門會指出來（第 3 點）。
- **比對器自己的測試**（`HttpContractEvaluatorTest`，`d120_` 開頭，10 個）：值沒有觀察到是涵蓋問題、不是每筆回應的問題；別的端點觀察到算數；不在定義裡的值不算；別的目錄的列舉以那個目錄命名；只被過渡中的形狀用到的列舉不檢查；登記的值不算問題；登記的值已經觀察到要刪；登記的列舉不在檢查範圍要刪；清單格式的載入問題（缺裁決、沒有這個值、沒有這個列舉、沒寫目錄、重複、多餘的字）；`load` 讀契約根目錄的清單。
- **測試擋得住的證據**（本機，JDK 17）：暫時拿掉比對器裡把列舉問題加進涵蓋問題的那一行，10 個測試裡 6 個失敗（另外 4 個測的是「不該有問題」與載入問題）；還原後 `acceptance.http` 的 74 個測試全部通過。測試是先寫的，但沒有單獨跑一次「還沒有實作」的紅燈（新測試呼叫的方法還不存在，只會是編譯失敗），以上面的實驗代替。
- **真實的結果**（`./gradlew cleanTest test`）：

  | 步驟 | 結果 |
  |---|---|
  | 加上檢查，沒有清單 | 建置失敗：`enforced-problems: 3`，就是第 4 點的三個值，沒有別的 |
  | 再加上清單的三行 | 建置成功：`enforced-problems: 0`，已知失敗 0 筆 |

  草稿 68 用文字搜尋估的是 24 個列舉、91 個值、8 個沒有觀察到；正式的檢查跑出來與估計一致（8 個扣掉 #277 補的 5 個）。
- **`spec_lint`**：通過（它不讀這個清單）。
- **清冊**：`law/manifest.txt` 加一行，把清單列為凍結基線，排在 `specs/` 之後才會生效。判決程式讀的是 base 的清冊，所以本 PR 裡這個檔案仍然照規格（`specs/`）判，需要修法紀錄；合併之後才是基線。
- **沒有驗證的**：清冊那一行合併之後「只刪除行免修法」實際生效（要等下一個刪行的 PR）；Windows 上清單的換行（讀的時候接受 `\r\n`，沒有在 Windows 跑過，CI 的 `check (windows)` 會跑到）。
- **限制**：以列舉為單位，不是以欄位為單位——一個欄位永遠只回列舉的一部分，檢查看不出來（G-1 的取捨）。檢查的是「有沒有出現過」，不檢查出現的情境對不對。
- **與既有裁決的關係**：D-061（HTTP 契約與涵蓋）多一類涵蓋；D-094、D-101（過渡中的形狀）照用；D-115、D-118 立的列舉全部在範圍內。

### Mapping

- `services/quality-inspection-service/src/test/java/com/tzuchi/his/quality/inspection/acceptance/http/`（`HttpContractEvaluator`、`HttpContract`、`JsonShape`、`HttpContractEvaluatorTest`）
- `specs/enum-values-unobserved.txt`、`specs/README.md` 第七節第 5 點
- `law/manifest.txt`
- `docs/harness/12-escaped-defects.md`（E-12 的回應）、`docs/harness/68-enum-values-observed-gate-draft.md`

---

## D-121 — 抽選批次的 `finishedAt` 可為 null；執行脈絡的 `projectStatus` 立成列舉

### Status

`accepted`（2026-12-05，負責人對 `docs/harness/70-sampling-batch-finished-at-and-project-status-draft.md` 的 J-1～J-6 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 J-n）。

1. **批次的 `finishedAt` 可為 null（J-1 選 A）**：`GET /sampling-batches`、`GET /sampling-batches/{batchId}`、`GET /sampling-batches/{batchId}/export` 三處由 `text` 改成 `'text?'`。進行中的批次（`STARTED`、`COLLECTING_CANDIDATES`、`SAMPLING`）還沒有完成時間。
2. **null 靠測試直接存進行中的批次來觀察（J-2 選 A）**：比照 `FAILED`、`SCHEDULED` 現在被觀察到的方式。三個端點各要觀察到一次 null；三個狀態因此被觀察到。
3. **`postExecuteSummary.finishedAt` 不改（J-3 選 A）**：只有 `COMPLETED`、`FAILED` 的批次才有摘要，這兩個狀態都有完成時間。
4. **`projectStatus` 立成列舉（J-4 選 A）**：`GET /review-projects/{projectId}/sampling/execute-context` 的 `projectStatus` 由 `text` 改成 `enum review-project.ProjectStatus`。`usecases.yaml` 的輸出本來就是這個型別，這次是契約跟上。
5. **前端「專案狀態」顯示中文（J-5 選 A）**：前端的建構 PR 補對照表，用列舉當鍵（比照 D-118 第 7 點）。文字由建構 PR 提出，負責人審。
6. **分批（J-6）**：
   1. **本修法 PR**：本裁決；契約的第 1、4 點；三個端點標 `transition: D-121`；`specs/enum-values-unobserved.txt` 刪掉三行；前端落後清單登記四個端點。
   2. **建構 PR**：後端補三個端點讀進行中批次的測試。前端重新產生型別、補第 5 點的對照、清落後清單。
   3. **收尾的修法 PR**：拿掉三個 `transition`。

   三個端點要標過渡，是因為契約一改成可為 null，涵蓋檢查就要求觀察到 null，而補測試的檔案不是律法、不能放進修法 PR。清單的三行要在本 PR 刪掉，是因為 `SamplingBatchStatus` 只被這三個端點用到：三個都在過渡中時，這個列舉不在 D-120 的檢查範圍，清單留著會被判為「可以刪掉」。

### Relationship / Evidence

- **起因**：`docs/harness/25-topic-backlog.md` 第 20 題；D-120 把三個狀態登記為觀察不到，原因就是這個欄位。
- **更正題目清單的說法**：題目清單把它寫成「契約缺陷」。起草時查到，執行與重跑都是一個交易內 `start` → `complete` → `save`（`ExecuteSamplingUseCase`、`RetrySamplingBatchUseCase`），`SamplingBatch.start` 沒有別的呼叫點，所以**現在沒有任何行為會留下進行中的批次**；以走得到的行為來說，原本的契約沒有錯。改的理由是其他層都當它會出現：資料表的 `finished_at` 可為 null、`SamplingBatch.reconstitute` 接受任何狀態、`GetSamplingExecuteContextUseCase` 遇到這三個狀態回 `executing: true`、前端有「抽選執行中」的模式而且 `finishedAt` 是 null 時顯示 `-`。只有契約說必有，讀取端壞掉時沒有東西擋得住。
- **受影響的是三處，不是四處**：`postExecuteSummary.finishedAt` 不會是 null（第 3 點）。
- **驗證**（本機，JDK 17）：

  | 項目 | 結果 |
  |---|---|
  | `./gradlew cleanTest test` | 通過；`enforced-problems: 0`；已知失敗 0 筆；報告列出過渡中的形狀 3 個（列表觀察到 7 次、明細 4 次、匯出 3 次，都符合新的形狀） |
  | 前端 `npm run contract:check` | 沒有登記落後時未通過，指出四個端點；登記之後通過 |
  | 前端 `npm run test:contract` | 65 通過 |
  | `spec_lint` | 通過 |

- **進度（2026-12-05）**：建構 PR #282 已合併（三個進行中的狀態各讀列表、明細、匯出；`finishedAt` 以外沒有欄位是 null）。收尾的修法 PR 拿掉三個 `transition: D-121`；拿掉之後全量後端測試 `enforced-problems: 0`、過渡中的形狀 0 個，`SamplingBatchStatus` 的五個值都被觀察到，`specs/enum-values-unobserved.txt` 維持空的。
- **立法時沒有驗證的（建構時已確認，見上）**：進行中的批次在列表與匯出會不會有 `finishedAt` 以外的欄位也是 null。先前的實驗只讀了明細（3 個問題都是 `finishedAt`）。建構 PR 補測試時三個端點各跑一次；有別的欄位就回來修法。
- **與既有裁決的關係**：D-088（契約照程式現況）——這三個狀態當時沒有被經過 HTTP 的測試涵蓋，與 D-114 是同一類。D-086 第 1、7 點（`FAILED`、排程抽選等母體來源的介接）不變：本裁決沒有讓任何行為產生進行中的批次。D-115（跨目錄的列舉寫法）用在第 4 點。D-120 的清單清空。

### Mapping

- `specs/sampling-batch/http.yaml`、`specs/enum-values-unobserved.txt`
- `frontends/quality-inspection-frontend/contract-lag.txt`
- 草稿 `docs/harness/70-sampling-batch-finished-at-and-project-status-draft.md`（隨建構 PR 帶入）

---

## D-122 — 還沒有送出的草稿，內容只有作者本人讀得到

### Status

`accepted`（2026-12-05，負責人對 `docs/harness/71-submission-detail-drafts-draft.md` 裁決：K-1 只給作者本人，其餘照建議；另指示「被改派之後草稿也沒有意義了」）

### Decision

點號對應草稿的題號（第 n 點是 K-n）。

1. **提交明細：草稿的內容只有作者本人讀得到（K-1 選 A）**。`GetSubmissionDetail` 讀到的提交是 `DRAFT`、操作者不是這份提交的醫師、也不是 `SYSTEM_ADMIN` 時擋下（RC-SBD-04）。院區管理者、稽核都一樣。理由與 D-119 相同：沒有送出的內容不是正式的結果。
2. **擋下時回 `ACCESS_DENIED`（K-2 選 A）**，比照 RC-SBD-02。被擋下的讀取不寫入讀取者紀錄。
3. **案件詳情的 `submissions`：別人的草稿那一列留著，`totalScore` 是 null（K-3 選 A）**（RC-DTV-06）。看得到有人已經開始、還沒送出，看不到還沒定案的分數。契約的形狀不變。
4. **`SYSTEM_ADMIN` 維持白名單欄位（K-4 選 A）**：白名單裡沒有內容。
5. **另一個階段的醫師也擋下（K-5 選 A）**：初審醫師讀複審的草稿、複審醫師讀初審的草稿，都不是作者。
6. **稽核軌跡不動（K-6 選 A）**：`DRAFT_SAVED` 仍帶分數；要動牽涉 D-078，另外立題。
7. **分批（K-7）**：本修法 PR（本裁決、規則、範例、新範例登記已知失敗）；建構 PR（後端，清已知失敗）。契約的形狀不變，不需要過渡標記與收尾的修法 PR。
8. **醫師被改派之後，他留下的草稿沒有人讀得到內容**：作者已經不能進入案件（RC-DET-02），其他人照第 1 點擋下。負責人指示這份草稿已經沒有意義，不另開讀取的途徑。那一列仍照第 3 點留在案件詳情裡。

### Relationship / Evidence

- **起因**：D-119 留下的題目（草稿 69 的更正：`GetSubmissionDetail` 仍然把草稿回給管理者）。
- **RC-SBD-04 與 RC-SBD-01、RC-SBD-02 的先後**：三條的結果都是 `ACCESS_DENIED`，先後不影響回應。規則只要求被擋下的讀取不留讀取者紀錄；有範例守著（`a_rejected_draft_read_leaves_no_reader_record`）。
- **改寫的既有範例（3 個）**：
  - `starts_the_rereview`、`saves_the_rereview_draft`：觀察草稿的人由院區管理者改成複審醫師本人。
  - `restarts_with_a_new_draft_after_reopen_and_reassign`：原本由管理者讀舊草稿的內容。照第 8 點已經沒有人讀得到，改成在案件詳情確認那一列還在、狀態是 `DRAFT`。**舊草稿的內容沒有被改動這件事，不再有範例守著**。
- **新範例（8 個）**：非作者讀草稿被擋（管理者、稽核、初審醫師讀複審的草稿）；系統管理者只有白名單欄位；被擋下的讀取不留讀取者紀錄；案件詳情對管理者、對初審醫師遮掉別人草稿的分數；作者看得到自己草稿的分數。
- **驗證**（本機，JDK 17）：

  | 項目 | 結果 |
  |---|---|
  | 本修法 PR 的 `./gradlew cleanTest test` | 2035 個測試，失敗 6 筆，與已知失敗清單登記的 6 筆完全一致；`enforced-problems: 0` |
  | 預先在本機做的後端實作 | 全量測試 0 失敗、`enforced-problems: 0`；6 個範例轉為通過 |
  | `spec_lint` | 通過 |

- **沒有驗證的**：
  - 報表與匯出會不會帶出草稿的分數：只搜尋過程式（報表側沒有讀取草稿的地方），沒有測試證明。
  - 前端是否不受影響：案件詳情頁只讀「目前有效」的提交，預期不用改；建構時跑前端測試確認。
- **與既有裁決的關係**：D-119（修訂歷程不列草稿）——同一個理由延伸到提交明細與案件詳情。D-033（複審醫師的遮罩）、D-055、D-084（讀取者紀錄）、D-107（雙重身分）不變。D-078（稽核軌跡）不動。

### Mapping

- `specs/review-case/usecases.yaml`（RC-SBD-04、RC-DTV-01、RC-DTV-06）、`specs/review-case/examples.yaml`
- `services/quality-inspection-service/known-test-failures.txt`
- 草稿 `docs/harness/71-submission-detail-drafts-draft.md`

---

## D-123 — `SYSTEM_ADMIN` 讀得到的查詢，必須有封閉的範例

### Status

`accepted`（2026-12-05，負責人對 `docs/harness/73-system-admin-closed-examples-draft.md` 的 S-1～S-7 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 S-n）。

1. **範圍是 `actor.roles` 有 `SYSTEM_ADMIN` 的每一支查詢（S-1 選 A）**。現在是 17 支（review-case 8、review-project 3、sampling-batch 2、score-sheet 4）。用角色定範圍，新增查詢時不用有人判斷它算不算。
2. **算數的範例（S-2）**：執行者只有 `SYSTEM_ADMIN` 一個角色；結果是 `SUCCESS`；`then` 或 `observe` 的 `expect` 有 `only`。
3. **封閉的深度（S-3 選 B）**：`only` 必須有路徑 `.`；輸出第一層裡型別是物件或物件清單的欄位，要嘛在 `only` 有第一層的路徑，要嘛列在 `absent`。型別不是純量就算物件，不管有沒有寫在 `output_types`。第二層以下不檢查。
4. **沒有豁免的寫法（S-4 選 A）**。
5. **沒有明文的三組照現況封閉（S-5 選 A）**：白名單管的是案件的內容。稽核紀錄的八欄（誰、什麼時候、做了什麼動作，沒有 `detail`）、統計數字、抽選批次的筆數與規則快照不是案件的內容，`SYSTEM_ADMIN` 可以看。專案與評分表是設定，`SYSTEM_ADMIN` 看得到全部欄位。寫進 `permission-matrix.md` §5.1。
6. **順帶處理（S-6）**：提交明細的範例補上 `only`（`permission-matrix.md` 原本就寫它有）；案件列表與匯出的範例補上最外層，匯出另補 `summary`。分頁的四個欄位沒有寫進 `usecases.yaml` 的輸出欄位表，**不在這一題處理**，另外立題。
7. **一張修法 PR，不需要建構 PR（S-7）**：範例只是把現況封閉。
8. **做成專案設定**：`spec-profile.yaml` 的 `closed_output_roles`（選填的字串清單）。`harness-core/spec_lint.py` 不寫死角色名稱；沒有這一項的專案不檢查。

### Relationship / Evidence

- **起因**：題目清單第 11 題；漏網紀錄 E-10（案件列表）、E-11（匯出）共同的成因——白名單是一張表，「哪些查詢要套用它」沒有清單。
- **檢查打開時的結果**：17 支裡 2 支已經符合（案件詳情、修訂歷程），15 支被擋下：11 支有 `SYSTEM_ADMIN` 的範例但沒有封閉或封得不完整，4 支完全沒有 `SYSTEM_ADMIN` 的範例（專案明細、專案版本、評分表章節、評分表版本）。
- **補的範例**：11 支在既有的範例加上 `only`；4 支新增範例。評分表章節另外封閉了第二層（章節裡的題目），這是範例自己寫的，檢查不要求。
- **審查後的修正（PR #286，Codex）**：第一版只把寫在 `output_types` 的型別當成物件，而 review-project、score-sheet 沒有 `output_types`，所以專案列表、評分表列表、評分表章節三支的清單欄位不會被要求封閉。改成「不是純量就算物件」；把專案列表的 `items[*]` 拿掉實測，會被擋下。另外，中括號裡的點號（`a[k=1.5]`）不再被當成下一層。
- **沒有找到新的漏網**：補完之後全部通過，表示現況沒有超出這次寫下的清單。清單是照現況寫的；第 5 點是負責人對「現況可以接受」的裁決。
- **驗證**（本機，JDK 17、Python 3.13）：

  | 項目 | 結果 |
  |---|---|
  | `spec_lint`（打開檢查、補範例之前） | 未通過，15 支 |
  | `spec_lint`（補範例之後） | 通過 |
  | `./gradlew cleanTest test` | 2039 個測試，0 失敗；`enforced-problems: 0`；已知失敗 0 筆 |
  | `python -m unittest harness-core/tests/test_spec_lint.py` | 156 個通過（新增 12 個：每個案例改壞一處，確認被擋下） |
  | `harness-core/tests` 全部 | 本機沒有 `ssh-keygen`，`test_law_check.py` 有 34 個案例在改動之前就無法執行；以 CI 的 `law-selftest` 為準 |

- **這條檢查守不到的**：
  - 第二層以下的物件（第 3 點）。
  - 範例沒有執行的情境：每支查詢只封閉了一個情境（例如結案的案件、完成的批次）。別的狀態下多出來的欄位，要那個情境也有封閉的範例。
  - `only` 的清單寫得太寬：清單是上限，列了不該給的欄位，檢查看不出來，靠審查。
  - HTTP 層：這裡守的是 use case 的輸出；回應的形狀由 `http.yaml` 的契約比對守。
- **與既有裁決的關係**：D-100（案件列表與匯出照白名單收斂）——本裁決把它用的做法變成每一支查詢都要有的閘門。D-103（沒有範例的規則要留理由）是同一類的檢查。D-064（專案設定檔）——第 8 點照它的原則。D-047（`SYSTEM_ADMIN` 不受院區限制）不變。
- **漏網紀錄**：E-10 的第二項回應（白名單寫成可執行的形式）由本裁決完成；第一項（回頭核對 D-088 照程式立法的 36 個端點）仍然待裁決，這次只核對了 `SYSTEM_ADMIN` 讀得到的 17 支。

### Mapping

- `harness-core/spec_lint.py`、`harness-core/tests/test_spec_lint.py`、`harness-core/README.md`
- `specs/spec-profile.yaml`、`specs/README.md` 第六節、第九節
- `specs/review-case/examples.yaml`、`specs/review-project/examples.yaml`、`specs/sampling-batch/examples.yaml`、`specs/score-sheet/examples.yaml`
- `docs/02-ddd/permission-matrix.md` §5.1
- 草稿 `docs/harness/73-system-admin-closed-examples-draft.md`

---

## D-124 — HTTP 契約的時間型別 `datetime`

### Status

`accepted`（2026-12-05，負責人對 `docs/review/gate-experiments-2026-12-05.md` 第六節的建議裁決同意，指定從這一項開始；做法的細節在 `docs/harness/74-http-datetime-type-draft.md`）

### Decision

點號對應草稿的題號（第 n 點是 T-n）。

1. **HTTP 契約新增純量型別 `datetime`**：值是字串，寫法是帶時區的 ISO 8601（`Z` 或 `±hh:mm`；秒與小數秒可以省略），而且是存在的日期與時刻。寫法與規格檢查對範例的要求（D-065 第 5 點）相同。只檢查寫法，不比對時間點。
2. **`datetime?` 與鍵結尾的 `?`** 與別的純量相同，涵蓋要求不變。
3. **回應裡的時間一律寫 `datetime`**：寫成 `text` 或 `id` 的欄位，觀察到的值開頭像時間（`yyyy-mm-ddThh:mm`）就算違反。
4. **現有契約的時間欄位全部改成 `datetime`**：`review-case` 34 處、`sampling-batch` 8 處。
5. **前端的型別產生器**：`datetime` 對應 `string`。
6. **一張修法 PR，沒有建構 PR**：後端現在的輸出都帶時區；前端產生的型別檔沒有變。

### Relationship / Evidence

- **起因**：題目清單第 5 題的植入測試（2026-12-05）。十個植入的錯裡，「時間不帶時區」沒有被任何閘門擋下：範例只看 use case 層的時間點；HTTP 契約沒有時間的型別，時間欄位寫的是 `text`。
- **第 4 點的清單怎麼來的**：先只上第 1～3 點、契約不改，跑完整的建置。被擋下 193 個問題，全部是第 3 點，分布在 36 個位置，沒有不是時間的欄位被誤判；這 36 個位置對應契約裡的 42 處。
- **驗證**（本機，JDK 17）：

  | 項目 | 結果 |
  |---|---|
  | 契約改完之後 `./gradlew cleanTest test` | 2066 個測試，0 失敗；`enforced-problems: 0`；已知失敗 0 筆 |
  | 重新植入「修訂歷程的 `submittedAt` 不帶時區」 | 建置未通過，11 個問題，都是「預期帶時區的時間」 |
  | `HttpContractEvaluatorTest` | 93 個通過（新增 5 組、27 個案例） |
  | 前端 `npm run test:contract` | 65 個通過（先加的測試在實作前失敗） |
  | 前端 `npm run contract:check` | 通過，落後 0 項 |

- **守不到的**：請求端（契約只描述回應，收進來的時間由範例守）；只有年月日的日期（現在的回應沒有，出現時要另立型別）；時間點對不對（由範例守）；前端的假回應（`datetime` 在 TypeScript 是 `string`）；包在字串裡的 JSON（稽核的 `detail`，由範例守）。
- **與既有裁決的關係**：D-072（憲法草案第一條：時間是帶時區的時間點）——本裁決讓它在 HTTP 回應這一層有閘門。D-065 第 5 點（範例裡的時間要帶時區）——寫法相同。D-061、D-088（HTTP 契約與它的寫法）多一種純量。D-099（前端的型別由契約產生）多一種對應。
- **漏網紀錄**：不記。這是植入測試找到的閘門弱點，不是實際發生的缺陷；照文件的分工，連同 G01、J14、V01b 記在 `docs/harness/03-harness-plan.md`「閘門實驗（2026-12-05）與沒有擋下的四項」，沿用實驗的編號（B07）。
- **同一次裁決還沒有做的**：實驗紀錄第六節的 G01（建置的測試閘門沒有自己的測試）、J14 與 J12（範例被列出但不執行）、V01b（以整個目錄登記的範圍），負責人同意建議，各自另立裁決。

### Mapping

- `services/quality-inspection-service/src/test/java/.../acceptance/http/JsonShape.java`、`HttpContractEvaluatorTest.java`
- `specs/review-case/http.yaml`、`specs/sampling-batch/http.yaml`、`specs/README.md` 第七節
- `frontends/quality-inspection-frontend/tools/contract/contract-types.js`、`contract-types.test.js`、`README.md`
- 草稿 `docs/harness/74-http-datetime-type-draft.md`；實驗紀錄 `docs/review/gate-experiments-2026-12-05.md`

---

## D-125 — 建置的測試閘門要有自己的測試

### Status

`accepted`（2026-12-05，負責人對 `docs/review/gate-experiments-2026-12-05.md` 第六節的建議裁決同意；做法的細節在 `docs/harness/75-test-gate-selftest-draft.md`）

### Decision

點號對應草稿的題號（第 n 點是 G-n）。

1. **判定的邏輯搬到 `buildSrc` 的 `gate.TestGate`**：拿測試結果、已知失敗清單、HTTP 契約的報告，回傳問題的清單。不讀檔、不依賴 Gradle。訊息不變。
2. **判定要有測試**（`TestGateTest`）：每一種問題各有案例，另有對照組。
3. **`build.gradle` 只留接線**：蒐集結果、讀檔、呼叫判定、把問題變成建置失敗。
4. **接線的自我測試**：樣本 `GateSelfTestSample` 在環境變數 `GATE_SELFTEST=fail` 時失敗；`backend-check` 在 `check` 之前帶著這個變數只跑它，建置必須失敗，而且輸出要有這個樣本的名字。
5. **CI 核對判定的測試確實有執行**（測試結果檔存在）。
6. **一張修法 PR，沒有建構 PR**。

建議原本寫兩個做法擇一（搬到有測試的地方，或 CI 加一步）。兩個都做：只做前者，接線改壞看不出來；只做後者，只驗得到一種問題。

### Relationship / Evidence

- **起因**：實驗 G01（2026-11-27 發現，2026-12-05 重跑相同；`docs/harness/03-harness-plan.md`「閘門實驗（2026-12-05）與沒有擋下的四項」）。`test` 設了 `ignoreFailures = true`，後端每一道檢查都要經過這一段才會變成建置失敗，而它沒有測試。
- **驗證**（本機，JDK 17）：

  | 項目 | 結果 |
  |---|---|
  | `./gradlew cleanTest check` | 2067 個測試，0 失敗；`enforced-problems: 0`；已知失敗 0 筆 |
  | `buildSrc` 的測試 | 19 個通過 |
  | 自我測試（閘門正常） | 建置失敗，輸出有樣本的名字 |
  | G01 重做：判定裡「不在清單上的失敗」不算問題 | 擋下，`buildSrc:test` 失敗 3 個 |
  | 接線有問題也不讓建置失敗／不記錄失敗／不呼叫判定 | 三種都被自我測試發現（建置沒有失敗） |

- **守不到的**：自我測試只在 CI 的 Linux job，本機與 Windows 沒有；接線只驗了「不在清單上的失敗」一條路；`verifyTestsExecuted` 仍然沒有測試；workflow 的步驟被刪掉沒有東西發現（workflow 是律法，要簽章）；前端的建置腳本不在這一題。
- **與既有裁決的關係**：已知失敗清單與測試閘門（`03-harness-plan.md` 第三節 P2 記著「閘門沒有樣本，只有手動弄壞的驗證」）——本裁決補上。D-061（HTTP 契約的報告由同一段判定）不變。
- **閘門弱點的紀錄**（`03-harness-plan.md`）：G01 的回應由本裁決完成。

### Mapping

- `services/quality-inspection-service/buildSrc/`（`build.gradle`、`gate/TestGate.java`、`gate/TestGateTest.java`）
- `services/quality-inspection-service/build.gradle`
- `services/quality-inspection-service/src/test/java/.../acceptance/gate/GateSelfTestSample.java`
- `.github/workflows/backend-check.yml`
- 草稿 `docs/harness/75-test-gate-selftest-draft.md`

---

## D-126 — 列出的驗收範例必須真的執行

### Status

`accepted`（2026-12-05，負責人對 `docs/review/gate-experiments-2026-12-05.md` 第六節的建議裁決同意；做法的細節在 `docs/harness/76-examples-actually-executed-draft.md`）

### Decision

點號對應草稿的題號（第 n 點是 X-n）。

1. **執行器留下執行紀錄**：`ExampleRunner.run` 接到範例時通知一次，驗收測試把「目錄/名稱」記下來，測試 JVM 結束時寫成 `build/reports/acceptance/executed-examples.txt`，第一行是本次執行的識別碼。
2. **列出的都要執行**：`AcceptanceExamplesTest` 的每個測試都要在紀錄裡；有篩選條件時也核對。
3. **規格裡的都要執行**：建置的閘門另外讀一次 `specs/*/examples.yaml`，完整執行時每個範例都要在紀錄裡，矩陣的範例每一列都要。這一份讀法不共用驗收測試的程式。
4. **紀錄必須是本次的**：不存在或識別碼不符，列出的範例一個都不算執行過。
5. **接線的自我測試**：`GATE_SELFTEST=skip-example` 時第一個範例只列出、不執行；`backend-check` 帶著它只跑 `AcceptanceExamplesTest`，建置必須失敗，原因要是「沒有交給執行器（1）」。
6. **一張修法 PR，沒有建構 PR**。

### Relationship / Evidence

- **起因**：實驗 J14（`rejects` 開頭的範例列出但不執行，建置通過）、J12（全部不執行，只被 HTTP 契約的涵蓋要求間接擋下）。2026-11-27 發現，2026-12-05 重跑相同（`docs/harness/03-harness-plan.md`「閘門實驗（2026-12-05）與沒有擋下的四項」）。
- **驗證**（本機，JDK 17）：

  | 項目 | 結果 |
  |---|---|
  | `./gradlew cleanTest check` | 2069 個測試，0 失敗；`enforced-problems: 0`；已知失敗 0 筆；紀錄裡 564 個範例 |
  | `buildSrc` 的測試 | 35 個通過 |
  | J14 重做 | 擋下，「沒有交給執行器」244 個 |
  | J12 重做 | 擋下，執行紀錄不存在 |
  | 驗收測試不列 `rejects` 開頭的範例 | 擋下，「規格裡的範例沒有執行」238 個 |
  | 執行紀錄不記 | 擋下，564 個 |
  | 閘門沒有拿到驗收範例的類別（檢查等於關掉） | 自我測試發現 |

- **守不到的**：紀錄的時間點是執行器接到範例、執行之前，之後的步驟由執行器自己的測試守；故意同時改兩邊擋不下；自我測試只在 CI 的 Linux job；矩陣只比數目；別的測試類別不在這一題。
- **與既有裁決的關係**：D-125（建置的測試閘門要有自己的測試）——判定加在同一個 `gate.TestGate`，自我測試用同一個環境變數。D-061（HTTP 契約的報告）——執行紀錄用同一個識別碼、同樣在測試 JVM 結束時寫出。
- **閘門弱點的紀錄**（`03-harness-plan.md`）：J14、J12 的回應由本裁決完成。

### Mapping

- `services/quality-inspection-service/buildSrc/`（`gate/TestGate.java`、`gate/SpecExamples.java` 與測試、`build.gradle`）
- `services/quality-inspection-service/build.gradle`
- `services/quality-inspection-service/src/test/java/.../acceptance/`（`ExecutedExamples.java`、`ExampleRunner.java`、`AcceptanceExamplesTest.java`、`ExampleRunnerTest.java`）
- `.github/workflows/backend-check.yml`
- 草稿 `docs/harness/76-examples-actually-executed-draft.md`

---

## D-127 — 涵蓋清單全部逐檔登記

### Status

`accepted`（2026-12-05，負責人在兩個做法裡選 A：逐檔登記）

### Decision

1. **涵蓋清單裡以整個目錄登記的六個範圍改成一個檔案一行**：`domain/project/`、`application/project/`、`domain/scoresheet/`、`application/scoresheet/`、`application/audit/`、`interfaces/config/`，共 62 個檔案。對應的規格不變。
2. **整份清單不再有目錄的列**。問題側（`domain`、`application`、`interfaces`、`reporting`）新增任何檔案，都要先修法把它列進清單。
3. **判決程式不改**：目錄的樣式仍然是合法的寫法，本專案不用。
4. **一張修法 PR，沒有建構 PR**。

### Relationship / Evidence

- **起因**：實驗 V01b（2026-11-27）：在以整個目錄登記的範圍新增檔案，`law_check` 通過。例如在 `application/project/` 新增一支沒有規格、沒有範例的 use case：範例不會執行它，規格檢查不知道它存在，`law-check` 也不擋。
- **修法之前的清單**：逐檔登記的 198 個檔案（案件、抽選、共用元件、HTTP 介面、報表），以整個目錄登記的 6 行。逐檔登記早就是多數（D-089 第 6 點把 `interfaces/rest` 的目錄列刪掉時寫明「不在清單內的新檔案由 law-check 擋下」）；這六個目錄是最早立法的專案與評分表留下的例外。
- **兩個做法**：

  | 選項 | 內容 | 代價 |
  |---|---|---|
  | A（採用） | 六個目錄改成逐檔 | 這些範圍之後每加一個檔案都要先修法與簽章，與案件、抽選相同 |
  | B | 維持整個目錄，寫明不另外登記 | 專案與評分表比其他範圍寬鬆；沒有規格的新 use case 不會被機械擋下 |

  過程：負責人先選 B，草擬成 PR #291。起草時查證發現先前對 B 的說明太寬（規格與範例只約束它們點名的 use case，新增的 use case 不受約束），而且清單的多數本來就是逐檔。負責人改選 A，#291 關閉、沒有合併。
- **驗證**（本機）：

  | 項目 | 結果 |
  |---|---|
  | 問題側的檔案與清單 | 260 個檔案，清單 260 行，一一對應：沒有檔案沒登記，也沒有登記了卻不存在的檔案 |
  | V01b 重做：六個範圍各新增一個檔案 | `law_check` 六個都擋下（「不在涵蓋清單內」） |
  | 修改這六個範圍裡既有的檔案 | 通過 |
  | `spec_lint` | 通過 |

- **守不到的**：逐檔登記擋的是「新增檔案」，不是行為。在既有的檔案裡加一段沒有規格的邏輯，清單看不出來；那由範例、契約與審查守。檔案改名等於刪除加新增，新的名稱要先登記。
- **與既有裁決的關係**：D-060（問題側涵蓋清單）；D-089 第 6 點（`interfaces/rest` 逐檔登記）——本裁決把同樣的做法用到剩下的範圍。
- **閘門弱點的紀錄**（`03-harness-plan.md`）：V01b 的回應由本裁決完成。

### Mapping

- `law/coverage.txt`
- `harness-core/README.md`「問題側涵蓋清單」
- `docs/harness/03-harness-plan.md`「閘門實驗（2026-12-05）與沒有擋下的四項」

---

## D-128 — 漏網紀錄的維護：什麼時候記寫進給 AI 的指示，E-06～E-10 的回應

### Status

`accepted`（2026-12-05，負責人對 `docs/harness/77-escaped-defects-maintenance-draft.md` 的 K-1～K-6 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 K-n）。

1. **什麼時候記漏網寫進給 AI 的指示**：`AGENTS.md` 新增 §5.0.2（起草時註明缺陷當時是否已立法；修缺陷的建構 PR 回答「閘門為什麼沒擋到」；已立法範圍的缺陷記進 `docs/harness/12-escaped-defects.md` 並寫明回應；照程式現況立法時，草稿要有「對照權威文件」一節）。`CLAUDE.md` 的 Key rules 加一行指過去。
2. **E-06 放在清單之外**：跨切片的流程改由對執行中的後端實測（`live-run.js`）涵蓋，不要求每個切片都有跨切片的流程範例。
3. **E-07 新增偵測器**：一個測試列出領域事件的每一種稽核 action，要求每一種都被分類成「帶分數」或「不帶分數」；新增一種 action 卻沒有分類時失敗。`ScoredDetailMask` 的白名單與遮罩行為不變。由建構 PR 實作，測試放在 `application/audit/`。
4. **E-08 由 D-123 部分回應**，其餘併入題目清單「還沒有立題」第 13 項（封閉的範例只有一個情境、只到第一層）。
5. **E-09 放在清單之外**：宣告（`build.gradle` 的 `sourceCompatibility`）與 CI（`backend-check.yml`）都是 17，兩者都是律法，落差只會由修法 PR 造成。
6. **E-10 第一項**：之後照程式立法時要對照權威文件（第 1 點的條文）；D-088 照程式立法的 36 個端點不全面回頭核對。`SYSTEM_ADMIN` 的部分已由 D-100、D-123 處理，其他角色等發現時再記漏網。

### Relationship / Evidence

- **起因**：題目清單第 4 題。「什麼時候記」由負責人 2026-11-27 裁決（草稿 48 的 L-3、L-4），之前只寫在不是律法的 `docs/harness/README.md` 與 `12-escaped-defects.md`。E-06～E-10 的偵測器回應一直是「待裁決」。
- **查到的事實**（2026-12-05）：`ScoredDetailMask` 仍用白名單（`SCORED_ACTIONS` 5 個、`SCORED_SUBMISSION_ACTIONS` 2 個），測試只核對清單等於 D-071、D-078 列的值，沒有核對每一種 action 都被分類。細節見草稿 77「查到的事實」。
- **守不到的**：第 1 點是給 AI 的指示，不是閘門，沒有照做不會被擋；第 3 點只保證每一種 action 都被分類，不保證分類正確；第 2、5 點是接受風險。
- **與既有裁決的關係**：D-071、D-078（遮罩）不變；D-123 不變；D-060（涵蓋清單）是第 1 點判斷「當時是否已立法」的依據。

### Mapping

- `AGENTS.md` §5.0.2、`CLAUDE.md` Key rules
- `docs/harness/12-escaped-defects.md`（E-06～E-10 的回應狀態）、`docs/harness/README.md`「接續工作的方式」第 4 點
- 建構 PR：`services/quality-inspection-service/src/test/java/com/tzuchi/his/quality/inspection/application/audit/`（第 3 點的測試）
- 草稿 `docs/harness/77-escaped-defects-maintenance-draft.md`

---

## D-129 — `frontend-check` 判斷 PR 有沒有動到前端的那一段：修兩種判錯，並加上自己的測試

### Status

`accepted`（2026-12-05，負責人對 `docs/harness/78-frontend-scope-detection-draft.md` 的 F-1～F-5 照建議裁決；F-4 的位置在起草修法時發現原建議違反 `harness-core/README.md` 的規則，負責人同日改選 `.github/workflows/`）

### Decision

點號對應草稿的題號（第 n 點是 F-n）。

1. **修兩種判錯**：判斷的指令改成 `git -c core.quotePath=false diff --no-renames --name-only HEAD^1 HEAD`。把前端的檔案搬到 `frontends/` 以外、或前端只動到非 ASCII 檔名的檔案時，PR 都算動到前端。
2. **判斷要有測試**：情境腳本每次從 workflow 把那一段原樣取出，在臨時的 git repo 上對各種 PR 執行，與應該的結果比對。不把判斷抽成獨立的腳本檔。
3. **放在 `frontend-check`**：緊接在判斷那一步之後，每次都跑（不受跳過條件影響）。
4. **腳本的位置**：`.github/workflows/frontend_scope_cases.py`。這個目錄已是律法路徑，改腳本與改 workflow 一樣要核准；不放 `harness-core/`（它不含專案專屬的內容，裡面的程式不得引用目錄外的路徑）。
5. **不符就失敗**：有一個情境不符，那一步失敗，job 失敗。
6. **不改 D-105 的範圍**：哪些路徑算動到前端、哪些步驟被跳過，都不變。
7. **一張修法 PR，沒有建構 PR**。

### Relationship / Evidence

- **起因**：題目清單第 3 題剩下的一項。負責人 2026-12-05 決定要驗 D-105 的跳過條件；結果在 `docs/review/gate-experiments-2026-12-05.md` 第九節：GitHub 上三條路都有實際的執行；取出判斷對 14 種 PR 跑，S12（前端的檔案搬出去）、S13（中文檔名）動到前端卻判成跳過；判斷沒有測試。
- **驗證**（本機）：

  | 項目 | 結果 |
  |---|---|
  | 改指令之前跑情境腳本 | 不符 2 / 14（S12、S13），結束碼 1 |
  | 改指令之後 | 不符 0 / 14，結束碼 0 |
  | 預設改成 `e2e=false` | 失敗，不符 10 |
  | 樣式拿掉 `frontends/` | 失敗，不符 7 |
  | 條件反過來（`if !` 改成 `if`） | 失敗，不符 12 |
  | `main` 的 push 也進入判斷 | 失敗，不符 1（S09） |
  | 拿掉 `--no-renames` | 失敗，不符 1（S12） |
  | 拿掉 `core.quotePath=false` | 失敗，不符 1（S13） |
  | 比不出差異時不再全跑（指令後面加 `\|\| true`） | 失敗，不符 1（S10） |

- **守不到的**：
  - 後面兩步的 `if: steps.scope.outputs.e2e == 'true'` 被拿掉或改寫，情境腳本看不到（它只測輸出的值）。
  - 情境只有 14 個；子模組、符號連結、只改檔案權限沒有試。
  - 同時改判斷與情境腳本擋不下；兩者都是律法路徑，要負責人簽章。
  - 情境是在本機的 git 上驗的；runner 上的結果要看修法 PR 自己的執行（它改了 `frontend-check.yml`，會全跑）。
- **與既有裁決的關係**：D-105（跳過條件）——範圍不變，只修判斷的指令並加測試。D-125、D-126（閘門要有自己的測試）——同一個原則，用在 workflow 裡的判斷。
- **閘門弱點的紀錄**（`03-harness-plan.md`「同日補做：D-105 的跳過條件」）：兩項的回應由本裁決完成。

### Mapping

- `.github/workflows/frontend-check.yml`
- `.github/workflows/frontend_scope_cases.py`
- 草稿 `docs/harness/78-frontend-scope-detection-draft.md`

---

## D-130 — 匯出的分數不受保存中的草稿影響

### Status

`accepted`（2026-12-05，負責人對 `docs/harness/79-export-without-draft-scores-draft.md` 的 R-1～R-5 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 R-n）。

1. **新增 RC-RPT-14**（`ExportReport`）：`initialScore` 是已送出的初審結果，`finalScore` 是案件結算的結果；保存中的草稿（初審或複審）不影響這兩個欄位。
2. **兩個範例**：fixture `rereview_answered`（初審送出 20 分、複審草稿作答 10 分）之後，院區管理者匯出，`initialScore` 是 `"20"`、`finalScore` 是 `null`；同一案件在複審中取消之後匯出，結果相同。
3. **儀表板不立規則**：它沒有分數欄位，HTTP 契約的封閉形狀擋住多出來的欄位。
4. **初審草稿不另外寫範例**：初審草稿只存在於 `INITIAL_REVIEW_IN_PROGRESS`，那時分數一律遮罩（RC-RPT-08，已有範例）。
5. **一張修法 PR，沒有建構 PR**：程式不用改，範例現在就會通過。

### Relationship / Evidence

- **起因**：D-122 留下的事項（題目清單「還沒有立題」第 1 項）：報表與匯出會不會帶出草稿的分數，只搜尋過程式，沒有測試證明。
- **查到的事實**（2026-12-05）：匯出只讀案件的 `initialScore`、`finalScore`；這兩個欄位只在送出與修正時寫入，保存草稿不碰。暫時的範例實測：複審中與複審中取消後，匯出的分數都不是草稿的分數。沒有找到缺陷，不記漏網。細節見草稿 79。
- **守不到的**：範例只走 `rereview_answered` 一條路；複審的修正（`ReviseRereview`）會不會在送出前留下草稿，沒有查。
- **與既有裁決的關係**：D-122（草稿只有作者讀得到）的延伸；RC-RPT-08～11 的遮罩不變；D-106（複審草稿保存時也計分）的分數只在提交上，不在案件上。

### Mapping

- `specs/review-case/usecases.yaml`（`ExportReport` 的 RC-RPT-14）
- `specs/review-case/examples.yaml`（`export_in_rereview_ignores_the_rereview_draft`、`export_of_a_case_cancelled_during_rereview_ignores_the_rereview_draft`）
- 草稿 `docs/harness/79-export-without-draft-scores-draft.md`

---

## D-131 — 保存草稿不改動案件裡其他的提交

### Status

`accepted`（2026-12-06，負責人對 `docs/harness/80-reassigned-draft-unchanged-draft.md` 的 Q-1～Q-4 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 Q-n）。

1. **新增 RC-DRF-S3**（`SaveInitialReviewDraft`）：只改動這次保存的那一份草稿；案件裡其他提交（包括被改派走的醫師留下的草稿）的答案與評語不變。
2. **一個範例** `old_draft_is_unchanged_when_reassigned_back`：u-r1 作答 → 退回、重開、改派給 u-r2 → u-r2 開始並保存 → 退回、重開、改派回 u-r1；u-r1 讀自己的舊草稿，評語仍是「初審評語」、分數 20。原本斷言減弱的 `restarts_with_a_new_draft_after_reopen_and_reassign` 不動。
3. **改派回原醫師時拿到空白的新草稿，不改**：RC-STI-S4、S5（D-081）以案件目前的初審提交判斷，照寫的在做；D-122 第 8 點也說被改派之後草稿沒有意義。要讓原醫師接回原本的作答，是另一題。
4. **一張修法 PR，沒有建構 PR**：程式不用改，範例現在就會通過。

### Relationship / Evidence

- **起因**：D-122 留下的事項（題目清單「還沒有立題」第 2 項）。D-122 之後沒有人讀得到被改派走的醫師的草稿，原本守著「內容沒有被改動」的範例斷言被拿掉。
- **查到的事實**（2026-12-06，暫時的範例實測）：改派回原醫師之後，他用 `GetSubmissionDetail` 讀得到自己的舊草稿，內容沒有被改動；他重新開始初審拿到的是第三份新的提交。沒有找到缺陷，不記漏網。細節見草稿 80。
- **守不到的**：只走初審，複審改派之後的舊草稿沒有查；只守「別的醫師作答時不改動」，管理者的操作沒有走到。
- **與既有裁決的關係**：D-122 第 1、8 點不變（舊草稿只有作者讀得到；作者被改派走時沒有人讀得到）；D-081（RC-STI-S4、S5）不變。

### Mapping

- `specs/review-case/usecases.yaml`（`SaveInitialReviewDraft` 的 RC-DRF-S3）
- `specs/review-case/examples.yaml`（`old_draft_is_unchanged_when_reassigned_back`）
- 草稿 `docs/harness/80-reassigned-draft-unchanged-draft.md`

---

## D-132 — 分頁的四個欄位寫進輸出欄位表；案件列表與稽核軌跡的分頁預設值立成規則

### Status

`accepted`（2026-12-06，負責人對 `docs/harness/81-page-fields-in-output-draft.md` 的 P-1～P-5 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 P-n）。

1. **輸出欄位表（P-1）**：`ListReviewCases`、`ListAuditTrails`、`ListSamplingBatches` 的 `output.fields` 在 `content` 之後加 `page`、`size`、`totalElements`、`totalPages`，型別都是 `int`，寫法照 `ExportReport`。`output.source` 加本裁決。
2. **預設值的規則（P-2 選 A）**：`ListReviewCases` 新增 RC-LST-09、`ListAuditTrails` 新增 RC-AUD-05：「size 沒有給或不是正數時是 20，最大 100；page 從 0 開始，沒有給或是負數時是 0；輸出的 page、size 是實際使用的值。totalPages 是 totalElements 除以 size 無條件進位」。案件列表的數值依 D-066 第 4 點；稽核軌跡在權威文件裡找不到數值，照程式立，與另外兩支一致，規則上註明。`ListSamplingBatches` 的 SB-LST-04 補上後兩句（輸出的值、`totalPages` 的算法），讓三支的寫法一致。`ListReviewCases` 輸入上「沒有規則」的註解改成指向 RC-LST-09。
3. **範例（P-3）**：三支查詢各三個範例：第二頁（`size` 1 或 2，斷言四個欄位與 `content` 的筆數）、`size: 0` 與 `page: -1`（斷言 `page: 0`、`size: 20`）、`size: 500`（斷言 `size: 100`）。稽核軌跡的第二頁是 9 筆、每頁 2 筆、5 頁，順帶守住無條件進位。上限只看輸出的 `size`，不必建立超過 100 筆資料，所以 `specs/sampling-batch/examples.yaml` 的 `not_covered` 刪掉「列表的 size 預設 20、上限 100，page 是負數（SB-LST-04 的後半）」。
4. **範例引用欄位表裡沒有的欄位，這一題不處理（P-4）**：沒有檢查擋下這種情況，本題就是這樣漏掉的。要擋是 `spec_lint` 的新檢查，另外立題。
5. **一張修法 PR，沒有建構 PR（P-5）**：程式現在就符合；不動 `http.yaml`（契約本來就有這四個欄位）。

### Relationship / Evidence

- **起因**：D-123 第 6 點留下的事項（題目清單「還沒有立題」第 12 項）。
- **查到的事實**：三支查詢的程式都回 `application.common.Page`，`*QueryCriteria` 把 `page` 負數當 0、`size` 不是正數時當 20、上限 100。HTTP 契約與範例都已經在用這四個欄位。沒有找到缺陷，不記漏網（`AGENTS.md` §5.0.2）。對照權威文件的結果見草稿 81。
- **驗證**（本機，JDK 17）：新增的 9 個範例先以錯的稽核筆數（99）跑過一次，確認範例會失敗（實際 9 筆、5 頁）；改成實際值之後 `AcceptanceExamplesTest` 全過。完整的結果見修法 PR。
- **守不到的**：範例可以引用輸出欄位表沒有的欄位（第 4 點）；其他查詢的輸出欄位表與 HTTP 契約之間有沒有同樣的落差，沒有逐一核對。
- **與既有裁決的關係**：D-066 第 4 點、D-086（SB-LST-04）、D-096 第 5 點（有分頁的列表的形狀）不變；D-123 第 6 點留下的事項由本裁決完成。

### Mapping

- `specs/review-case/usecases.yaml`（`ListReviewCases` 的輸出與 RC-LST-09；`ListAuditTrails` 的輸出與 RC-AUD-05）
- `specs/sampling-batch/usecases.yaml`（`ListSamplingBatches` 的輸出與 SB-LST-04）
- `specs/review-case/examples.yaml`、`specs/sampling-batch/examples.yaml`（9 個範例；`not_covered` 刪一項）
- 草稿 `docs/harness/81-page-fields-in-output-draft.md`

---

## D-133 — 範例斷言的輸出欄位必須寫在輸出欄位表

### Status

`accepted`（2026-12-06，負責人對 `docs/harness/82-example-fields-in-output-table-draft.md` 的 K-1～K-7 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 K-n）。

1. **檢查什麼（K-1）**：範例執行一支 use case、結果是 `SUCCESS` 時，斷言的 `output` 的鍵、`only` 的路徑與 `.` 列出的欄位，以及步驟 `save` 的路徑，取第一層，必須是那支 use case 輸出欄位表的欄位。`absent` 不檢查。
2. **只檢查第一層（K-2）**，與 D-123 相同。
3. **另一種形狀寫成 `output.variants`（K-3 選 A）**：名稱自訂，每一種有 `rule`（必須是這支 use case 自己的規則）與 `fields`。檢查時欄位在 `fields` 或任何一種 variant 裡就算有。
4. **沒有輸出欄位表、範例卻用到輸出，算問題（K-4）**；沒有斷言輸出的命令不要求補表。
5. **補齊現有的三處（K-5）**：
   - `GetReviewCaseDetail` 加 `variants.metadata`（RC-DTV-04 的七欄）。
   - `GetReviewProjectDetail` 加 `scoreSheetVersionRef`（`ListReviewProjects` 的 `items` 註明與它相同，一起補上）。
   - `SaveInitialReviewDraft` 加輸出欄位表：`submissionId`、`status`、`stage`、`totalScore`，與 HTTP 契約和程式相同。
6. **放在 `spec_lint`（K-6）**：擋下的目錄算問題，`spec-draft/` 只列出。工具的修改先寫測試；格式寫進 `specs/README.md` 第九節。
7. **一張修法 PR，沒有建構 PR（K-7）**：執行器看的是實際的輸出，不用改；程式不用改。

### Relationship / Evidence

- **起因**：D-132 第 4 點（題目清單「還沒有立題」第 14 項）。分頁的四個欄位，範例早就在斷言，輸出欄位表卻沒有，沒有檢查發現。
- **查到的事實**：274 個斷言裡 14 處用到表外的欄位：9 處是刻意的 `absent`（複審命令的回應不帶出分數），另外三處是第 5 點的缺漏。都是規格沒寫齊，程式的行為沒有錯，不記漏網。細節見草稿 82。
- **先紅後綠**：`harness-core/tests/test_spec_lint.py` 新增 10 個案例（`output`、`only`、`only` 的路徑鍵、`observe`、`save` 用到表外的欄位，沒有表卻斷言輸出，`variants` 的欄位算有、`rule` 必須存在，`absent` 不擋）；實作前 9 個失敗（`absent` 那個本來就會過），實作後全部通過。打開檢查之後對 `specs/` 跑，報的正好是第 5 點的三處；補齊之後通過。
- **守不到的**：第二層以下；`absent` 寫錯欄位名稱；表上寫了、程式卻沒回的欄位；經過 HTTP 的範例（由 `http.yaml` 的契約比對守）。
- **與既有裁決的關係**：D-123（封閉的範例）的「物件欄位」仍只看 `output.fields`，不看 `variants`；D-132 第 4 點留下的事項由本裁決完成。

### Mapping

- `harness-core/spec_lint.py`、`harness-core/tests/test_spec_lint.py`、`harness-core/README.md`
- `specs/README.md` 第九節
- `specs/review-case/usecases.yaml`（`GetReviewCaseDetail` 的 `variants.metadata`、`SaveInitialReviewDraft` 的輸出）
- `specs/review-project/usecases.yaml`（`GetReviewProjectDetail` 的 `scoreSheetVersionRef`）
- 草稿 `docs/harness/82-example-fields-in-output-table-draft.md`

---

## D-134 — `medicalRecordType`、`entityType`、`reportType` 立成列舉

### Status

`accepted`（2026-12-06，負責人對 `docs/harness/83-remaining-text-fields-draft.md` 的 E-1～E-10 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 E-n）。只改契約、列舉與輸出型別，不改程式的行為。

1. **`medicalRecordType`（E-1）**：HTTP 契約的 7 處（review-case 的案件列表、案件詳情、分派頁；sampling-batch 的批次明細與匯出的 `selectedCases`）與 review-case `usecases.yaml` 的兩處輸出，改成 `enum review-project.MedicalRecordType`（案件詳情的可為 null）。
2. **`ListReviewCases` 的輸入 `medicalRecordType` 維持 `text`（E-2）**：錯誤的值照舊查不到，不變成 400。
3. **`entityType`（E-3）**：新的列舉 `AuditEntityType`（`specs/review-case/model.yaml`），值是 `ReviewCase`、`ReviewProject`、`ReviewSubmission`、`SamplingBatch`、`ScoreSheetDefinition`，照程式現況，不改名。用在稽核軌跡與案件生命週期的契約，以及 `output_types` 的 `AuditEntry`。
4. **`action` 這一輪不立（E-4）**。
5. **`reportType`（E-5）**：新的列舉 `ReportType`（`REVIEW_COMPLETION`），用在匯出的兩種形狀與 `ExportReport` 的輸出。輸入維持 `text`，由 RC-RPT-01 擋下。
6. **`samplingPolicy` 這一輪不立（E-6）**，等題目清單第 1 題。
7. **`failureReason` 與自由文字的欄位維持 `text`（E-7）**。
8. **`qualityThreshold` 的型別不在本裁決（E-8）**，加進題目清單「還沒有立題的事項」。
9. **觀察不到的值（E-9）**：立法時 HTTP 測試沒有讀到 `AuditEntityType` 的 `ReviewProject`、`ReviewSubmission`、`SamplingBatch`、`ScoreSheetDefinition`，與 `MedicalRecordType` 的 `INPATIENT`、`EMERGENCY`，共 6 個，先登記在 `specs/enum-values-unobserved.txt`。建構 PR 補測試之後刪掉；確定到不了的才留著。
10. **分批（E-10）**：
    1. **本修法 PR**：本裁決、契約、兩個列舉、輸出型別、觀察不到的值 6 行、前端落後清單 11 項。
    2. **建構 PR**：後端補讀到這 6 個值的 HTTP 測試，刪掉清單的行；前端重新產生型別、清掉落後清單。依據寫 D-134。

### Relationship / Evidence

- **起因**：題目清單「還沒有立題」第 3 項（E-12 的第一項回應、D-121）。
- **查到的事實**：契約裡 `text` 的欄位逐一看了程式送出的值，細節見草稿 83。review-project、score-sheet 兩份契約的 `text` 都是自由文字。契約寫得太寬不是程式的缺陷，不記漏網。
- **驗證**（本機，JDK 17）：改完契約後 `./gradlew cleanTest check` 的測試 1790 個全過，HTTP 契約只報上面 6 個觀察不到的值；登記之後通過（見修法 PR）。前端 `contract:check` 報 11 項落後，登記之後通過。
- **守不到的**：資料庫裡已經存著的值；`action`、`samplingPolicy` 仍是 `text`；輸入端錯誤的值照舊不是 400。
- **與既有裁決的關係**：D-115、D-118、D-121 的做法；D-120（每個值都要觀察到）由第 9 點的登記與建構 PR 處理。

### Mapping

- `specs/review-case/model.yaml`（`AuditEntityType`、`ReportType`）、`specs/review-case/http.yaml`、`specs/review-case/usecases.yaml`
- `specs/sampling-batch/http.yaml`
- `specs/enum-values-unobserved.txt`
- `frontends/quality-inspection-frontend/contract-lag.txt`
- 草稿 `docs/harness/83-remaining-text-fields-draft.md`

---

## D-135 — 案件列表的每一筆標出是否輪到操作者（`awaitingMyAction`）

### Status

`accepted`（2026-12-06，負責人對 `docs/harness/84-continue-initial-review-everywhere-draft.md` 的 F-1～F-8 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 F-n）。補上 D-109 第 11 點留下的欄位。

1. **每個頁籤都照 UI-009 §4.2.2 顯示按鈕（F-1）**：「初審完成、還沒固定」的案件，對它的初審醫師在任何頁籤都顯示「繼續初審」，拿掉「只在我的佇列」的限制。
2. **列表每一筆多一個布林 `awaitingMyAction`（F-2）**，值是這一筆是否符合 RC-LST-07 的條件，對登入者本人計算。**不回「初審是否已固定」**：列表本院的人都看得到（RC-LST-01），固定之後還停在初審完成就表示分數沒有超過品質線（D-054 第 3 點），回這一欄會讓同院的人推出別人案件的分數落在品質線哪一邊。
3. **`SYSTEM_ADMIN` 的 metadata 形狀不加（F-3）**，白名單不變（RC-LST-03）。
4. **規則 RC-LST-10（F-4）**：每一筆的 `awaitingMyAction` 是這一筆是否符合 RC-LST-07 的條件，與輸入有沒有給 `awaitingMyAction` 無關；不是本案目前醫師的人一律是 `false`。
5. **範例（F-5）**：新增 6 個（沒固定是 `true`、已固定是 `false`、同院別的醫師與管理者是 `false`、複審中的複審醫師是 `true`、經過 HTTP 一個）；既有的 `awaiting_me_lists_a_submitted_initial_review_that_is_not_fixed` 多斷言 `awaitingMyAction: true`（`awaitingMyAction=true` 列出的就是 `true`）。
6. **前端（F-6）**：建構時改用每一筆的 `awaitingMyAction` 決定「繼續初審」，拿掉 `listedAsAwaitingActor`；UI-009 §4.2.2 同步改。
7. **案件詳情不在本裁決（F-7）**。
8. **分批（F-8）**：契約是封閉的，程式還沒回這一欄時直接加會被 HTTP 契約的閘門擋下，所以照 D-094 第 10 點用過渡形狀，分三步。
    1. **本修法 PR**：本裁決、`usecases.yaml`（`CaseSummary`、RC-LST-10）、範例、`api-spec.md` §10.1、凍結 7 個範例、前端落後清單 2 項。`http.yaml` 的 `GET /review-cases` 加一種形狀 `full_with_awaiting_flag`（有 `awaitingMyAction`），它與原本的 `full` 都標 `transition: D-135`。
    2. **建構 PR**：後端算出欄位、解凍範例；前端重新產生型別、改按鈕與 UI-009、清掉落後清單。依據寫 D-135。
    3. **收尾的修法 PR**：刪掉舊的 `full`，`full_with_awaiting_flag` 改名為 `full`、拿掉 `transition`。

### Relationship / Evidence

- **起因**：題目清單「還沒有立題」第 5 項（D-109 第 11 點）。
- **不是缺陷**：程式照 D-109 第 11 點做，不記漏網。
- **凍結 7 個範例**（`known-test-failures.txt`），現在的程式每一筆沒有這一欄：`awaiting_me_lists_a_submitted_initial_review_that_is_not_fixed`、`list_flags_an_unfixed_completed_initial_review_for_its_reviewer`、`list_does_not_flag_a_fixed_initial_review`、`list_does_not_flag_another_doctors_case`、`list_does_not_flag_cases_for_the_manager`、`list_flags_a_case_in_rereview_for_its_rereviewer`、`list_flag_over_http`。
- **驗證**（本機，JDK 17）：凍結前 `./gradlew cleanTest test` 2097 個測試，失敗的就是這 7 個。先把欄位直接加進 `full` 試過：HTTP 契約報 12 個問題（每筆列表回應都缺這一欄），所以改用第 8 點的過渡形狀；之後 `./gradlew cleanTest check` 通過（失敗的 7 個與清單相同）。`spec_lint` 照 CI 的參數通過。前端 `contract:check` 報 2 項落後（端點、新的形狀），登記之後通過。
- **守不到的**：前端怎麼用這個欄位只有前端的單元測試守；值是讀取當下的。

- **收尾的修法 PR**（2026-12-06，建構 PR #317 之後）：`specs/review-case/http.yaml` 刪掉舊的 `full`，`full_with_awaiting_flag` 改名為 `full`、拿掉 `transition: D-135`，形狀從此受涵蓋檢查。修法 PR 不能夾帶前端的修改（P4），所以前端落後清單登記 3 項（端點、`full`、`full_with_awaiting_flag`）；前端的建構 PR 重新產生型別、假回應改用 `full`（E2E 的假回應補 `awaitingMyAction`），清掉這 3 項。

### Mapping

- `specs/review-case/usecases.yaml`（`CaseSummary`、RC-LST-10）、`specs/review-case/http.yaml`（`GET /review-cases` 的過渡形狀）、`specs/review-case/examples.yaml`
- `services/quality-inspection-service/known-test-failures.txt`
- `docs/03-contracts/api-spec.md` §10.1
- `frontends/quality-inspection-frontend/contract-lag.txt`
- 草稿 `docs/harness/84-continue-initial-review-everywhere-draft.md`
- 後續：後端（`ReviewCaseSummary`、`ReviewCaseQueryAdapter` 或 `ListReviewCasesUseCase`）；前端（`case-row-action-set`、`case-work-queue-table`、`case-list-page`、UI-009）

---

## D-136 — 抽選執行脈絡的 `qualityThreshold` 改成整數

### Status

`accepted`（2026-12-06，負責人對 `docs/harness/85-sampling-context-quality-threshold-type-draft.md` 的 G-1～G-9 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 G-n）。補上 D-134 第 8 點留下的型別。

1. **型別（G-1）**：`GetSamplingExecuteContext` 的 `qualityThreshold` 改成整數。`usecases.yaml` 的輸出欄位表寫 `int`；`http.yaml` 寫 `'int?'`，因為草稿專案可以沒有品質線（D-019）。與專案明細的同名欄位（`int`，D-046）一致。
2. **規則 SB-CTX-05（G-2）**：`qualityThreshold` 是專案目前版本的品質線（整數）；沒有品質線時是 null。
3. **範例（G-3）**：`context_of_an_active_project_without_batches` 加斷言 `qualityThreshold: 5`；新增 `context_of_a_project_without_a_quality_threshold`（草稿專案沒給品質線時是 null）。
4. **過渡形狀（G-4）**：照 D-094 第 10 點分三步。本修法 PR 把端點改成兩種形狀：原本的 `context` 與新的 `context_with_int_threshold`，都標 `transition: D-136`；建構 PR 改程式；收尾的修法 PR 刪掉 `context`、改回單一形狀並拿掉標記。
5. **null 的涵蓋（G-5）**：新增經過 HTTP 的範例 `reads_a_context_without_a_quality_threshold_over_http`，讓收尾之後的涵蓋檢查觀察到 null。
6. **`ruleSummary` 不動（G-6）**。
7. **`api-spec.md` §9.1（G-7）**：回應範例補上 `projectStatus`、`versionNo`、`scoreSheetId`、`qualityThreshold`（數字），並寫明可為 null。
8. **前端（G-8）**：本修法 PR 只登記 `contract-lag.txt`（`law-check` P4）。收尾之後的前端建構 PR 重新產生型別，`sampling.service.ts` 改 `number | null`，頁面在 null 時顯示「尚未提供」，單元測試的假資料改成程式真的會送的值。
9. **分批（G-9）**：修法 PR → 後端建構 PR → 收尾的修法 PR → 前端建構 PR。

### Relationship / Evidence

- **起因**：題目清單「還沒有立題」第 15 項（D-134 第 8 點）。
- **不是缺陷**：程式照契約的 `text` 在做，不記漏網。契約寫 `text`（不可為 null）而程式在沒有品質線時送 null，因為現有範例的專案都帶品質線，經過 HTTP 沒有觀察到 null；本裁決的 `'int?'` 與第 5 點的範例一併處理。
- **驗證**（本機，JDK 17）：`./gradlew cleanTest check` 通過，沒有範例要凍結：用例層的比對不分 `5` 與 `"5"`，型別由 HTTP 契約守；null 的兩個範例在現在的程式上本來就是 null。HTTP 契約報告 `context_with_int_threshold` 過渡中、觀察到 1 次（null 的那一筆）。`spec_lint` 照 CI 的參數通過。前端 `contract:check` 報 3 項落後（端點與兩種形狀），登記之後通過。
- **守不到的**：前端怎麼顯示只有前端單元測試守；`ruleSummary` 裡的品質線文字與這個欄位沒有檢查一致；用例層的範例分不出整數與數字字串。

- **收尾的修法 PR**（2026-12-06，建構 PR #325 之後）：`specs/sampling-batch/http.yaml` 刪掉舊的 `context`，端點改回單一形狀（`qualityThreshold: 'int?'`）、拿掉 `transition: D-136`，從此受涵蓋檢查（null 與非 null 都觀察到）。型別檔與單一形狀的端點只差端點這一項，前端落後清單刪掉兩種形狀、留下端點一項，由前端的建構 PR 清掉。

### Mapping

- `specs/sampling-batch/usecases.yaml`（輸出欄位表、SB-CTX-05）、`specs/sampling-batch/http.yaml`（過渡形狀）、`specs/sampling-batch/examples.yaml`
- `docs/03-contracts/api-spec.md` §9.1
- `frontends/quality-inspection-frontend/contract-lag.txt`
- 草稿 `docs/harness/85-sampling-context-quality-threshold-type-draft.md`
- 後續：後端（`SamplingExecuteContextView`、`SamplingExecuteContextResponse`、`GetSamplingExecuteContextUseCase`）；前端（`sampling.service.ts`、`sampling-execute-page.component.ts` 與兩支 spec）

---

## D-137 — `SYSTEM_ADMIN` 的白名單寫進規格，在每一個情境、每一層都檢查

### Status

`accepted`（2026-12-06，負責人對 `docs/harness/86-closed-output-every-scenario-draft.md` 選 A：H-1～H-8 照建議；起草時對照 §5.1 的不一致照現況補進 §5.1）

### Decision

點號對應草稿的題號（第 n 點是 H-n）。補上 D-123 Evidence「守不到的」前兩項。

1. **白名單寫成可執行的形式（H-1 選 A）**：`closed_output_roles` 的角色讀得到的每一支查詢，`usecases.yaml` 的 `output` 加 `visible_to: { 角色: { 路徑: [屬性…] } }`，寫法同範例的 `only`，每一層有物件的地方都要寫路徑。現在 17 支，照各自現有的封閉範例寫。
2. **影子執行（H-2 選 A）**：範例執行器在每個範例的斷言全部做完之後，把這個範例裡任何操作者成功執行過的這些查詢，用同樣的輸入以這個角色再執行一次；成功時，輸出裡每一個不是 null 的屬性都必須在 `visible_to` 之內，沒有寫路徑的物件算違反。
3. **影子執行的邊界（H-3）**：在斷言之後執行，不影響範例原本的結果；以這個角色執行被拒絕時略過；只對查詢。報告列出每支查詢被影子執行的次數。
4. **`spec_lint`（H-4）**：沒有 `visible_to` 這個角色的清單、清單沒有 `.`、`.` 的欄位不在輸出欄位表、給了物件卻沒寫它的路徑，擋下；`visible_to` 的角色不在 `actor.roles` 也擋下。D-123 的封閉範例規則保留。
5. **對照 §5.1（H-5）**：15 支一致。修訂歷程（RC-VIS-05）與提交明細（RC-SBV-02）多給的 `submissionId`、提交的 `status`、`supersededBySubmissionId` 照現況補進 `permission-matrix.md` §5.1 的 UI-014；`maskedFields` 比照 `projectionType` 是視角的標記。UI-014 原本寫的 `submittedBy`、`isCurrentEffective` 在規格裡是 `reviewerId` 與 `supersededBySubmissionId`。
6. **格式（H-6）**：`visible_to` 是 `usecases.yaml` 的新欄位，寫進 `specs/README.md` 第九節與第十節的格式表；角色名稱不寫死在 `spec_lint`。
7. **分批（H-7）**：本修法 PR（本裁決、`specs/README.md`、17 支的 `visible_to`、`spec_lint` 與測試、§5.1）→ 建構 PR（`ExampleRunner` 的影子執行與報告、`ExampleRunnerTest`）。影子執行找到超出清單的欄位時，是真的漏網：記進 `12-escaped-defects.md`，另立題目修，建構 PR 先凍結。
8. **題目清單第 13 項（H-8）**：建構 PR 合併後標完成。

### Relationship / Evidence

- **起因**：題目清單「還沒有立題」第 13 項（D-123 Evidence）。閘門的弱點，不是缺陷，不記漏網。
- **事實**：17 支查詢每支剛好 1 個封閉範例；以 `SYSTEM_ADMIN` 成功執行的次數每支 1～3 次。查詢不寫讀取紀錄，影子執行沒有副作用。
- **驗證**（本機）：`python -m unittest tests.test_spec_lint` 172 個通過（新增 6 個：沒有清單、沒有 `.`、欄位不在表、物件沒寫路徑、角色不在 `actor.roles`、沒有設定檔時不要求）；`spec_lint` 照 CI 的參數通過。
- **守不到的**：範例沒走到的情境；`visible_to` 寫得太寬（靠審查與 §5.1 對照）；HTTP 層由 `http.yaml` 的契約守。影子執行在建構 PR 之前還沒有作用。
- **與既有裁決的關係**：D-123（封閉的範例）保留；D-100（白名單是上限）不變；D-133（輸出欄位表）的檢查延伸到 `visible_to`。

### Mapping

- `specs/*/usecases.yaml`（17 支的 `output.visible_to`）、`specs/README.md` 第九節、第十節
- `harness-core/spec_lint.py`、`harness-core/tests/test_spec_lint.py`、`harness-core/tests/fixtures/spec-format-v2-trial/review-case/usecases.yaml`
- `docs/02-ddd/permission-matrix.md` §5.1
- 草稿 `docs/harness/86-closed-output-every-scenario-draft.md`
- 後續：`services/quality-inspection-service/src/test/java/.../acceptance/ExampleRunner.java`、`ExampleRunnerTest.java`

---

## D-138 — 案件列表的到期日區間篩選

### Status

`accepted`（2026-12-06，負責人對 `docs/harness/87-case-list-due-range-draft.md` 的 V-1～V-9 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 V-n）。補上 D-110 Evidence 留下的「到期日區間」。

1. **比對目前階段的期限（V-1 選 A）**：也就是列表每一筆的 `dueAt`（RC-LST-08）。待複審、複審中比對複審期限，其他狀態比對初審期限。
2. **參數（V-2）**：`ListReviewCases` 新增選填的 `dueFrom`、`dueTo`（`datetime`，帶時區），可以只給一端。
3. **邊界（V-3 選 A）**：`dueFrom` 含、`dueTo` 不含（`dueFrom <= dueAt < dueTo`）。前端選「到某一天」時送隔天 00:00（台北時間）。
4. **沒有期限的案件（V-4）**：給了任一端時，`dueAt` 是 null 的案件不列出。
5. **不合理的輸入（V-5）**：兩端都給而且 `dueFrom` 不早於 `dueTo`：`BAD_REQUEST`，在角色檢查之後（RC-LST-12）。不帶時區照 D-075。
6. **角色（V-6）**：五個角色都可以用；`dueAt` 在 `SYSTEM_ADMIN` 的白名單內（RC-LST-03）。
7. **建立時間區間不在本裁決（V-7）**，加進題目清單「還沒有立題」第 18 項。
8. **規則與範例（V-8）**：RC-LST-11（第 1、3、4 點）、RC-LST-12（第 5 點）。範例 10 個。
9. **分批（V-9）**：本修法 PR（本裁決、`usecases.yaml` 的輸入與規則、範例、`api-spec.md` §10.1）→ 後端建構 PR（查詢條件、controller 的 query 參數、解凍範例）→ 前端建構 PR（UI-009 的日期區間）。HTTP 契約不涵蓋 query 參數，不用過渡形狀，前端型別不會落後。

### Relationship / Evidence

- **起因**：題目清單「還沒有立題」第 6 項（D-110 Evidence）。律法沒有說，不是缺陷，不記漏網。
- **凍結 9 個範例**（`known-test-failures.txt`）：用例層的 9 個在現在的程式上是紅的（沒有 `dueFrom`、`dueTo` 的輸入）。經過 HTTP 的 `due_range_over_http` 現在是綠的：程式忽略不認得的 query 參數，而這個案件本來就在區間內；建構之後它守的是參數真的被採用時結果不變。
- **驗證**（本機，JDK 17）：凍結前 `./gradlew cleanTest test` 2115 個測試，失敗的就是這 9 個；`spec_lint` 照 CI 的參數通過。
- **守不到的**：前端把日期換成時間點只有前端單元測試守；規格的範例不管畫面上的日期選擇器；HTTP 範例不能證明參數被採用（見上）。

### Mapping

- `services/quality-inspection-service/known-test-failures.txt`
- `specs/review-case/usecases.yaml`（`ListReviewCases` 的 `dueFrom`、`dueTo`，RC-LST-11、RC-LST-12）、`specs/review-case/examples.yaml`
- `docs/03-contracts/api-spec.md` §10.1
- 草稿 `docs/harness/87-case-list-due-range-draft.md`
- 後續：後端（`ReviewCaseQueryCriteria`、`ReviewCaseQueryAdapter.buildPredicates`、`ListReviewCasesUseCase`、`ReviewCaseController`）；前端（案件列表的篩選列、UI-009）

---

## D-139 — 專案選擇器留下的事：匯出加專案的條件、`SYSTEM_ADMIN` 填院區時清單縮小

### Status

`accepted`（2026-12-06，負責人對 `docs/harness/88-project-selector-leftovers-draft.md` 的 W-1～W-7 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 W-n）。處理 D-117 Evidence 留下的四件事。

1. **匯出加專案的條件（W-1）**：`ExportReport` 新增選填 `projectId`；`rows`、`totalElements` 與 `summary` 都只算這個專案的案件。不存在或不在範圍內的專案得到空的結果，不報錯。`SYSTEM_ADMIN` 也可以用（`projectId` 是參照，`permission-matrix.md` §5.1），它的每一列照舊沒有 `projectId`（RC-RPT-07）。
2. **`SYSTEM_ADMIN` 填了院區時專案清單縮小（W-2）**：儀表板（UI-015）與匯出頁（UI-017），`SYSTEM_ADMIN` 填了院區時，專案選單以 `GET /review-projects?hospitalId=` 重新載入（RP-LST-02）；已選的專案不在新清單時改回「全部專案」。只改前端。
3. **可搜尋的選單不做（W-3）**：沒有資料量的依據，結案；之後真的太多再另立。
4. **醫師列出專案不做（W-4）**：沒有畫面需要，結案；D-051 不變。
5. **規則與範例（W-5）**：RC-RPT-15。範例 4 個：指定的專案列得出、別的專案是空的、不存在的專案是空的、`SYSTEM_ADMIN` 用 `projectId` 篩選。
6. **分批（W-6）**：本修法 PR（本裁決、`usecases.yaml`、範例、`api-spec.md` 匯出）→ 後端建構 PR → 前端建構 PR（匯出頁的專案選單、兩頁的院區縮小清單、UI-015 與 UI-017 的頁面規格）。匯出的請求本文不在 HTTP 契約的涵蓋內，不用過渡形狀。
7. **題目清單第 7 項（W-7）**：前端建構合併後標完成。

### Relationship / Evidence

- **起因**：題目清單「還沒有立題」第 7 項（D-117 Evidence）。律法沒有說，不是缺陷，不記漏網。
- **凍結 4 個範例**（`known-test-failures.txt`）：第 5 點的 4 個在現在的程式上是紅的（沒有 `projectId` 的輸入）。
- **驗證**（本機，JDK 17）：`./gradlew cleanTest test` 2119 個測試，失敗的就是這 4 個；`spec_lint` 照 CI 的參數通過。第一次跑另有 50 個與本裁決無關的測試失敗（H2 找不到 `initial_review_reader` 等資料表，機器負載約 11），重跑沒有出現；與 #318 記下的 `PROJECT_NOT_ACTIVE` 偶發同類，CI 沒有出現過，沒有追。
- **守不到的**：第 2 點只有前端單元測試守；院區打錯時清單是空的。匯出的 CSV 由前端組，規格的範例只看 use case 的輸出。

### Mapping

- `services/quality-inspection-service/known-test-failures.txt`
- `specs/review-case/usecases.yaml`（`ExportReport` 的 `projectId`、RC-RPT-15）、`specs/review-case/examples.yaml`
- `docs/03-contracts/api-spec.md` §15（`POST /reports/export`）
- 草稿 `docs/harness/88-project-selector-leftovers-draft.md`
- 後續：後端（`ExportReportUseCase` 與匯出的查詢）；前端（匯出頁、儀表板、`ProjectSelect`、UI-015、UI-017）

---

## D-140 — 案件列表的建立時間區間篩選

### Status

`accepted`（2026-12-06，負責人對 `docs/harness/89-case-list-created-range-draft.md` 的 X-1～X-6 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 X-n）。補上 D-138 第 7 點留下的「建立時間區間」。

1. **參數與邊界（X-1）**：`ListReviewCases` 新增選填的 `createdFrom`、`createdTo`（`datetime`，帶時區），可以只給一端；`createdFrom` 含、`createdTo` 不含，與 D-057、D-138 一致；`createdAt` 是 null 的案件給了區間就不列出（RC-LST-13）。
2. **不合理的輸入（X-2）**：兩端都給而且 `createdFrom` 不早於 `createdTo`：`BAD_REQUEST`，在角色檢查之後（RC-LST-14）。
3. **`SYSTEM_ADMIN` 當成沒有給（X-3 選 A）**：`createdAt` 不在它的白名單，用它篩選會透露值，比照 RC-LST-05（RC-LST-15）。第 2 點照常檢查。前端對它不顯示這個篩選。
4. **規則與範例（X-4）**：RC-LST-13～15。範例 9 個。
5. **分批（X-5）**：本修法 PR（本裁決、`usecases.yaml`、範例、`api-spec.md` §10.1）→ 後端建構 PR → 前端建構 PR（UI-009 的日期區間，與到期日相同的寫法；`SYSTEM_ADMIN` 不顯示）。query 參數不在 HTTP 契約的涵蓋內。
6. **題目清單第 18 項（X-6）**：前端建構合併後標完成。
7. **實作詞彙的檢查不再把 `createdTo` 當成 DTO（起草時發現，負責人 2026-12-06 裁決）**：`specs/forbidden-vocabulary.txt` 是不分大小寫比對，`\w+(…|Dto|DTO|…)\b` 把 `createdTo`（create**dTo**）判為實作詞彙。只讓 `Dto`、`DTO` 這一組區分大小寫（`(?-i:Dto|DTO)`），其餘照舊；參數名照 UI-009 用 `createdTo`，與 `dueTo` 對稱。

### Relationship / Evidence

- **起因**：題目清單「還沒有立題」第 18 項（D-138 第 7 點）。律法沒有說，不是缺陷，不記漏網。
- **凍結 8 個範例**（`known-test-failures.txt`）：用例層的 8 個在現在的程式上是紅的（沒有 `createdFrom`、`createdTo` 的輸入）。經過 HTTP 的 `created_range_over_http` 現在是綠的：程式忽略不認得的 query 參數，而這個案件本來就在區間內。
- **驗證**（本機，JDK 17）：凍結前 `./gradlew cleanTest test` 2128 個測試，失敗的就是這 8 個；`spec_lint` 照 CI 的參數通過；`test_spec_lint` 全過。第 7 點的正規表示式：`createdTo` 不再命中，`UserDto`、`CaseDTO`、`CaseService` 照舊命中。
- **守不到的**：前端把日期換成時間點只有前端單元測試守；`createdAt` 是 null 的舊案件（V6 之前）範例沒有走到，正式環境不存在；第 7 點之後全小寫的 `xxxdto` 不再被當成實作詞彙。

### Mapping

- `specs/review-case/usecases.yaml`（`ListReviewCases` 的 `createdFrom`、`createdTo`，RC-LST-13～15）、`specs/review-case/examples.yaml`
- `specs/forbidden-vocabulary.txt`（第 7 點）
- `docs/03-contracts/api-spec.md` §10.1
- 草稿 `docs/harness/89-case-list-created-range-draft.md`
- 後續：後端（`ReviewCaseQueryCriteria`、`ReviewCaseQueryAdapter`、`ListReviewCasesUseCase`、`ReviewCaseController`）；前端（案件列表的篩選列、UI-009）

---

## D-141 — 前端納入問題側（權限與可見性），試寫頁面行為的可執行範例

### Status

`accepted`（2026-12-06，負責人對 `docs/harness/90-frontend-problem-side-draft.md` 的 Y-1～Y-8 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 Y-n）。修訂 D-060 第 2 點：前端納入問題側，但只納入權限與可見性相關的檔案。

1. **問題側加前端（Y-1）**：`law/coverage.txt` 加 `@problem-side`：新增的守衛（`guards/*.guard.ts`）、`shared/access/` 的服務、模型、指令，以及路由設定四個、角色來源兩個、案件列表每一列的按鈕一個，共 15 個檔案逐一列為 `grandfathered`。測試檔（`*.spec.ts`）不在問題側。
2. **效果（Y-2）**：改到這 15 個檔案時報告列為提醒，AI 照 D-060 第 4 點先停下來問；新增守衛或權限判斷的檔案不在清單裡，`law-check` 未通過。其他前端檔案不受影響。
3. **頁面元件本身的可見性判斷這一輪不納入（Y-3）**，要先抽成可以單獨執行的函式，另立題目。
4. **頁面行為範例的格式（Y-4）**：新的規格種類 `kind: ui-rules`，放在 `specs-ui/<頁面>/rules.yaml`（格式見 `specs-ui/README.md`）。第一份是 `specs-ui/case-list/rules.yaml`：UI-009 §4.2.2 每一列的按鈕，規則 UI009-ROW-01～05，範例 11 列（內容即草稿 90 附錄）。它放在下一個 PR：`law/manifest.txt` 讀 base 上的版本，本 PR 合併前 `specs-ui/` 還不是律法，修法 PR 夾帶它會被 `law-check` P4 擋下。
5. **執行（Y-5）**：建構 PR 加轉換腳本（YAML → JSON，含格式檢查）與前端單元測試的執行器，逐列執行 `resolveCaseRowWorkAction` 與元件。
6. **判決程式不用改（Y-6，與草稿不同）**：草稿以為 `law_check.py` 的 `legislated` 只接受 `specs/`；實際上只要求規格路徑存在於 base，`specs-ui/case-list/` 照樣可以用。`law/manifest.txt` 把 `specs-ui/` 列為 `spec`。`spec_lint` 不檢查 `specs-ui/`。
7. **試寫之後（Y-7）**：記錄實際成本，負責人決定要不要擴大到其他頁面。
8. **分批（Y-8）**：本修法 PR（本裁決、`coverage.txt`、`manifest.txt`、`specs-ui/README.md`、漏網紀錄的回應）→ 修法 PR 2（`specs-ui/case-list/rules.yaml`）→ 建構 PR（轉換腳本與執行器；起草時查 `law/manifest.txt`，若屬於閘門就是修法）→ 修法 PR 3（`case-row-action-set` 改 `legislated`，指向 `specs-ui/case-list/`）。

### Relationship / Evidence

- **起因**：題目清單第 21 題；D-060 第 2 點；漏網紀錄 E-04、E-05 的「修訂律法」回應，E-12 是頁面行為的漏網。
- **驗證**（本機）：以 `law_check.Coverage` 讀新的清單：`guards/role.guard.ts` 是暫准、新的 `guards/new.guard.ts` 與 `shared/access/x.directive.ts` 不在清單（會未通過）、`role.guard.spec.ts` 與 `cases.module.ts` 不在問題側。
- **守不到的**：15 個檔案以外的前端可見性判斷；暫准範圍只提醒；`specs-ui/` 在建構 PR 之前沒有被執行，只是文件。
- **與既有裁決的關係**：修訂 D-060 第 2 點；D-127（逐檔登記）照用；D-099、D-113（前端的契約閘門）不變。

- **修法 PR 2**（2026-12-06，#347 之後）：加入 `specs-ui/case-list/rules.yaml`（內容即草稿 90 附錄）。在建構 PR 之前沒有被執行。
- **修法 PR 3**（2026-12-07，建構 PR #349 之後）：`case-row-action-set.component.ts` 改 `legislated`，指向 `specs-ui/case-list/`。CI 接上：`test:contract` 加轉換腳本的測試，`contract:check` 加 `generate.js --check`（產生的檔案與 `specs-ui/` 不同步就失敗）；`tools/ui-rules/` 列為閘門。`specs-ui/README.md` 拿掉「`rules` 沒有被任何範例用到時判為失敗」：範例的列沒有規則編號，做不到（負責人 2026-12-07 決定拿掉）。

### Mapping

- `law/coverage.txt`、`law/manifest.txt`
- `specs-ui/README.md`（`specs-ui/case-list/rules.yaml` 在修法 PR 2）
- `docs/harness/12-escaped-defects.md`（E-04、E-05 的回應）、`docs/harness/25-topic-backlog.md`
- 草稿 `docs/harness/90-frontend-problem-side-draft.md`
---

## D-142 — 三個讀取出口的授權：案件生命週期、稽核軌跡、修訂歷程

### Status

`accepted`（2026-12-07，負責人對 `docs/harness/91-read-authorization-gaps-draft.md` 的 Z-1～Z-9 全部照建議裁決；Z-2、Z-3 選 A）

### Decision

點號對應草稿的題號（第 n 點是 Z-n）。

1. **案件生命週期的院區（Z-1）**：`GetCaseLifecycle` 檢查院區範圍（RC-G-03）；`SYSTEM_ADMIN` 的讀取不受院區限制（D-047）。程式原本就這樣做，規格補上。
2. **找不到案件（Z-2 選 A）**：`GetCaseLifecycle` 的 `caseId` 找不到案件時 `CASE_NOT_FOUND`（RC-G-02），不再回空清單。檢查順序：角色、找不到案件、院區。補上 D-071 列為「不在本裁決」的那一項。
3. **與本案無關的醫師（Z-3 選 A）**：操作者具備的角色只有 `REVIEWER`、`REREVIEWER`（其中一個或兩個），而且不是本案的初審醫師、沒有提交過本案的初審，也不是本案目前的複審醫師、沒有提交過本案的複審時，`ACCESS_DENIED`（RC-LCY-06）。同時持有 `HOSPITAL_MANAGER` 或 `AUDITOR` 的人不受這條限制。在院區檢查之後、遮罩之前判斷。`api-spec.md` §14.1 的「合法範圍內」就是這個意思；`permission-matrix.md` §9 第 4 點的待確認項目定案。
4. **漏網紀錄（Z-4）**：E-13 的回應是修訂律法（第 3 點的規則與範例），修正在建構 PR。
5. **稽核軌跡的院區（Z-5）**：操作者不是 `SYSTEM_ADMIN` 時只列出院區等於操作者院區的紀錄，輸入的 `hospitalId` 不採用、也不拒絕（RC-AUD-06）；`SYSTEM_ADMIN` 列出所有院區，輸入有 `hospitalId` 時只列出那個院區的（RC-AUD-07）。程式原本就這樣做。
6. **修訂歷程的歷史複審身分（Z-6）**：`GetRevisionHistory` 加上與案件詳情 RC-DET-03 相同的拒絕（RC-RVH-07）。程式原本就這樣做（三支查詢共用 `ReviewReadAccessPolicy`）。
7. **範例（Z-7）**：`specs/review-case/examples.yaml` 加 11 個。第 2、3 點的 4 個一開始是紅的，照 D-066 第 5 點列進 `known-test-failures.txt`，由建構 PR 移除。「複審指派歷史不完整」做不出範例，理由寫在 `not_covered`。
8. **文件（Z-8）**：`api-spec.md` §14.1、§14.2 與 `permission-matrix.md` §9 第 4 點同步。
9. **分批（Z-9）**：本修法 PR → 後端建構 PR（第 2、3 點的程式）。沒有前端的工作。

### Relationship / Evidence

- **起因**：`docs/review/ddd-spec-reconciliation-2026-12-07.md` 第三節第 1～3、15 項；題目清單第 23 題。
- **實測**（草稿 91）：`main` = `67f9e81` 上以暫時的驗收範例執行 `AcceptanceExamplesTest`。別院讀生命週期被拒、別院查稽核軌跡 0 筆、輸入別的院區不採用、曾經的複審醫師讀修訂歷程被拒，都是程式的現況；找不到案件回空清單、與本案無關的 `REVIEWER` 拿得到結案案件的初審總分，是這次要改的。
- **與既有裁決的關係**：補足 D-071（當時只處理遮罩）；沿用 D-042、D-047（院區）、D-035、D-055（歷史複審身分）；RC-LCY-01～05 的遮罩規則不變。
- **守不到的**：「複審指派歷史不完整」的拒絕沒有範例；稽核紀錄的 `hospitalId` 是 null 時的行為沒有查；多角色（含 `HOSPITAL_MANAGER` 或 `AUDITOR`）的操作者讀生命週期沒有新的規則。

### Mapping

- `specs/review-case/usecases.yaml`（`GetCaseLifecycle` 的 guards、RC-LCY-06；RC-AUD-06、RC-AUD-07；RC-RVH-07）、`specs/review-case/examples.yaml`
- `services/quality-inspection-service/known-test-failures.txt`
- `docs/03-contracts/api-spec.md` §14.1、§14.2；`docs/02-ddd/permission-matrix.md` §9
- `docs/harness/12-escaped-defects.md`（E-13）、`docs/harness/25-topic-backlog.md`、草稿 `docs/harness/91-read-authorization-gaps-draft.md`
- 後續：後端建構 PR（`GetCaseLifecycleUseCase`）
---

## D-143 — DDD 對照留下的五件事：`ReviewCaseCreated`、評分分布、`revisionNo` 的唯一性、修正的錯誤代碼、`AUDITOR` 的院區

### Status

`accepted`（2026-12-07，負責人對 `docs/harness/92-ddd-reconciliation-rulings-draft.md` 的 K-1～K-7 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 K-n）。

1. **`ReviewCaseCreated` 不採用（K-1 選 A）**：建立案件時不發事件。抽選由批次的四個事件記錄，案件以 `createdAt` 與 `batchId` 追溯。`domain-events.md` §6.1 保留標題並標為不採用；`SB-EXE-S2` 的出處拿掉 §6.1。
2. **評分分布延後（K-2 選 B）**：需求書 12.6 列了這一項，現在不做，登記在題目清單。做之前要先裁決：算哪個分數、哪些案件算進去、怎麼分組、遮罩（D-055 第 6 點；件數少的時候分布等於逐案的分數）。
3. **`revisionNo` 的唯一性限於送出過的提交（K-3 選 A）**：同一個案件、同一個階段，`SUBMITTED`、`SUPERSEDED` 的提交 `revisionNo` 不重複；`DRAFT` 不在此限（D-081 第 2 點留下的舊草稿）。規則 RS-INV-07。不加資料庫的唯一約束，程式不用改。修訂 `domain-model.md` §5.5 與 `persistence-model.md` §8.2 原本「一律唯一」的寫法。
4. **修正時提交者不符的代碼維持 `NOT_SUBMISSION_OWNER`（K-4 選 A）**：照 D-053、D-054、D-083。不是受指派的複審醫師是 `NOT_ASSIGNED_REREVIEWER`。`REVISION_ACTOR_MISMATCH`、`REVISION_NOT_ALLOWED`、`SUBMISSION_STAGE_MISMATCH` 三個代碼沒有任何規則、程式或前端使用，從 `api-spec.md` §4.2 的總表拿掉。
5. **`AUDITOR` 的授權院區（K-5 選 A）**：現階段，D-009 的「授權院區」就是登入脈絡的那一個院區，與其他角色的院區判斷相同（D-042）。一個稽核員看多個院區，要等登入端能提供授權院區的清單，登記在題目清單。
6. **分批（K-6）**：一張修法 PR，不用改程式，沒有建構 PR。
7. **題目清單（K-7）**：第 24 題完成；評分分布、`AUDITOR` 多院區各列一項。

### Relationship / Evidence

- **起因**：`docs/review/ddd-spec-reconciliation-2026-12-07.md` 第三節第 9、10、13、14、16 項；題目清單第 24 題。
- **驗證**（本機，`main` = `dc88e65`）：新範例 `submitted_revision_numbers_stay_unique_after_reopen_and_reassign` 以 `AcceptanceExamplesTest` 執行通過（重開後改派、新醫師提交之後，修訂歷程的初審只有一筆 `revisionNo = 1`；舊草稿仍是 `DRAFT`、`revisionNo = 1`）。其餘各點是文件的修改。
- **與既有裁決的關係**：第 3 點補上 D-081 沒有提到的不變量；第 4 點沿用 D-053、D-054、D-083，結束 D-067 留下的「要不要改用 `REVISION_ACTOR_MISMATCH`」；第 5 點釐清 D-009。
- **守不到的**：第 1 點由抽選範例的完整事件清單守；第 3 點只有一個範例，沒有資料庫約束；第 4 點沒有閘門檢查文件裡的錯誤代碼是否存在於規格。

### Mapping

- `specs/review-submission/model.yaml`（RS-INV-07）、`specs/review-case/examples.yaml`、`specs/sampling-batch/usecases.yaml`（`SB-EXE-S2` 的出處）
- `docs/02-ddd/domain-events.md` §5.3、§6.1、§9.1；`docs/02-ddd/domain-model.md` §5.4、§5.5；`docs/02-ddd/permission-matrix.md` §5、§8
- `docs/03-contracts/api-spec.md` §4.2；`docs/03-contracts/persistence-model.md` §8.2；`docs/04-testing/test-scenarios.md`（TS-RV-002、TS-RV-004）
- `docs/harness/25-topic-backlog.md`、草稿 `docs/harness/92-ddd-reconciliation-rulings-draft.md`

## D-144 — 程式有做、規格沒有規則的五項：固定者、手工送複審的事件、`updatedAt`、幾種稽核 `detail`、`AuditEntry` 的欄位

### Status

`accepted`（2026-12-07，負責人對 `docs/harness/93-unruled-behaviours-draft.md` 的 M-1～M-7：「全部照建議；M4 另外盤點補完」）

### Decision

點號對應草稿的題號（第 n 點是 M-n）。這幾條都是照程式現況立法，草稿已對照權威文件（D-128）。

1. **固定者與被固定的提交（M-1 選 A）**：案件有 `initialFixedBy`、`initialFixedSubmissionId` 兩個屬性（D-054 第 2 點），固定時寫入（RC-FIX-S7）。沒有任何查詢輸出它們；看得到的是稽核紀錄 `INITIAL_REVIEW_FIXED`：操作者是固定的醫師，`detail` 是 `{"submissionId":…}`（RC-FIX-S6）。
2. **手工送複審的事件（M-2 選 A）**：`ReviewCaseEscalatedToRereview` 帶有 `caseId`、`projectId`、`initialScore`（固定的初審分數）；`triggeredBySubmissionId`、`qualityThreshold` 沒有值；稽核 `detail` 是 `{"trigger":"manual"}`（改寫 RC-SND-S2）。
3. **`updatedAt` 何時推進（M-3 選 A）**：案件或它的任何一份提交有成功的變更時，推進到當時的時間，不倒退；被拒絕的操作（包括內容相同的草稿回 `NO_CHANGES`）不改變它（RC-INV-09，出處 D-037）。草稿原本說範例看不出來，起草修法時發現範例可以推進時鐘（`advance`），所以推進與不推進都寫成範例；不倒退與交易失敗時回復仍然做不出範例，寫進 `not_covered`。`UpdatedAtContractIntegrationTest` 不列為律法路徑（沒有選 B）。
4. **稽核 `detail` 的內容（M-4 選 A，其餘另外立題）**：這一輪補五種。
   - 初審修正：新提交的 `REVISED` 是 `{"caseId":…,"oldSubmissionId":…,"stage":"INITIAL","revisionNo":…}`（RC-RVI-S4）。
   - 複審修正：案件的 `REREVIEW_REVISED` 是 `{"newSubmissionId":…,"oldSubmissionId":…,"rereviewScore":…,"finalScore":…}`；新提交的 `REVISED` 同上，`stage` 是 `REREVIEW`（RC-RVR-S5）。
   - 複審指派與改派：見第 5 點。
   - 綁定評分表：`SCORE_SHEET_BOUND` 是 `{"scoreSheetId":…}`，值是評分表版本 id（RP-BND-S3）。
   - 保存草稿：提交的 `DRAFT_SAVED` 是 `{"caseId":…,"totalScore":…}`，初審與複審相同（RC-DRF-S4、RC-RDR-S3）。
   - 其餘稽核 action 的 `detail` 另外盤點、逐一實測之後補齊（題目清單第 26 題）。
5. **複審指派的 `detail` 不帶 `dueAt`（M-5 選 A）**：指派是 `{"rereviewerId":…}`（RC-ARR-S3），改派是 `{"rereviewerId":…,"reassignment":true}`（RC-RRR-S4）。事件本身有 `dueAt`。與初審指派（`ASSIGNED` 的 `detail` 有 `dueAt`）不一致，照現況保留。
6. **`AuditEntry` 補上 `actorUserName`（M-6）**：`usecases.yaml` 的 `output_types.AuditEntry` 與同一個檔的 `visible_to`、`http.yaml` 一致。
7. **分批（M-7）**：一張修法 PR，不用改程式，沒有建構 PR。

### Relationship / Evidence

- **起因**：`docs/review/ddd-spec-reconciliation-2026-12-07.md` 第三節第 4～8 項；題目清單第 25 題。
- **驗證**（本機，`main` = `a1d3a39`）：新增 13 個範例、修改 1 個（`sends_to_rereview_manually` 的事件加上 `initialScore`），以 `AcceptanceExamplesTest` 在現有程式上執行通過。預期值都是實測得到的。
- **對遮罩的觀察**（實測）：帶分數的 `detail` 與手工送複審的 `{"trigger":"manual"}` 在結案前被遮罩（RC-LCY-02、RC-AUD-02），所以那幾個範例先結案；`INITIAL_REVIEW_FIXED`、`REREVIEWER_ASSIGNED`、初審的 `REVISED` 在結案前就看得到。這一點沒有另立規則。
- **與既有裁決的關係**：第 1 點補上 D-054 第 2 點在規格裡缺的兩個屬性；第 3 點把 D-037 第 1、2、5 點寫成不變量；第 4 點把 D-098 由建構者的測試守住的格式，其中五種改由範例守。
- **守不到的**：第 1 點的兩個欄位本身；第 2 點「沒有值」的兩個欄位（執行器分不出 null 與沒有欄位）；第 3 點的不倒退與失敗時回復；`detail` 裡數字的格式只由範例裡出現的那幾個值守；第 4 點之外的二十種左右稽核 action。D-037 第 6 點（舊案件的 `updatedAt` 保留 null）沒有查。

### Mapping

- `specs/review-case/model.yaml`（兩個屬性、RC-INV-09）、`specs/review-case/usecases.yaml`（`AuditEntry`、RC-FIX-S6、RC-FIX-S7、RC-SND-S2、RC-ARR-S3、RC-RRR-S4、RC-RVI-S4、RC-RVR-S5、RC-DRF-S4、RC-RDR-S3）、`specs/review-case/examples.yaml`
- `specs/review-project/usecases.yaml`（RP-BND-S3）
- `docs/02-ddd/domain-events.md` §6.5、§6.6、§6.12
- `docs/harness/25-topic-backlog.md`、草稿 `docs/harness/93-unruled-behaviours-draft.md`

## D-145 — 其餘稽核 action 的 `detail`

### Status

`accepted`（2026-12-07，負責人對 `docs/harness/94-audit-detail-inventory-draft.md` 的 N-1～N-6：「依照建議裁決」）

### Decision

點號對應草稿的題號（第 n 點是 N-n）。都是照程式現況立法，草稿已對照權威文件（D-128）。

1. **21 種全部照現況補（N-1 選 A）**。`…` 是值，鍵與順序如下。
   - `ReviewCase`：`ASSIGNED` 是 `{"reviewerId":…,"dueAt":…}`（RC-ASG-S4）；`INITIAL_REVIEW_STARTED` 是 `{"reviewerId":…,"submissionId":…}`（RC-STI-S6）；`INITIAL_REVIEW_COMPLETED` 是 `{"projectId":…,"submissionId":…,"reviewerId":…,"totalScore":…,"qualityThreshold":…}`（RC-SUB-S6）；自動進複審的 `CASE_ESCALATED_TO_REREVIEW` 是 `{"score":…,"threshold":…}`（RC-FIX-S8）；`REREVIEW_STARTED` 是 `{"submissionId":…}`（RC-STR-S5）；`REREVIEW_SUBMITTED` 是 `{"rereviewScore":…,"finalScore":…}`（RC-SRR-S6）；`CASE_CLOSED_AFTER_REREVIEW` 是 `{"submissionId":…}`（RC-CLR-S4）；`CASE_CLOSED_WITHOUT_REREVIEW` 是 `{"finalScore":…}`（RC-CWR-S3）；`REOPENED` 是 `{"reviewerId":…,"dueAt":…}`（RC-REO-S3）。
   - `ReviewSubmission`：`SUBMITTED` 是 `{"caseId":…,"totalScore":…,"reviewerId":…}`，初審與複審相同（RC-SUB-S6、RC-SRR-S6）。
   - `SamplingBatch`：`STARTED` 是 `{"projectId":…,"executionMode":…}`；`CANDIDATES_PREPARED` 是 `{"populationCount":…,"eligibleCount":…,"excludedCount":…}`；`CASES_SELECTED` 是 `{"selectedCount":…}`；`COMPLETED` 是 `{"projectId":…,"selectedCount":…,"populationCount":…,"eligibleCount":…,"excludedCount":…}`（SB-EXE-S10）。
   - `ScoreSheetDefinition`：`DRAFT_CREATED`、`DRAFT_UPDATED`、`VERSION_PUBLISHED` 都是 `{"projectId":…}`（SS-CRT-S3、SS-UPD-S5、SS-PUB-S3）。
2. **`ReviewProject` 沒有 `detail` 的五種（N-2 選 A）**：`CREATED`、`DRAFT_UPDATED`、`VERSION_PUBLISHED`、`ACTIVATED`、`DEACTIVATED` 沒有 `detail`（RP-INV-05）。之後要加 `detail` 就要修法。
3. **`SamplingBatch` 的 `FAILED`（N-3）**：不立規則。沒有任何行為會產生失敗的批次（D-086）；等有的時候一起立。
4. **鍵的名稱不統一（N-4 選 A）**：自動進複審的 `score`、`threshold` 照現況，不改名。
5. **`EventDetailCharacterizationTest`（N-5 選 A）**：不動，不列為律法路徑。
6. **分批（N-6）**：一張修法 PR，不用改程式，沒有建構 PR。

### Relationship / Evidence

- **起因**：草稿 93 的 M-4，負責人：「M4 另外盤點補完」；題目清單第 26 題。D-144 第 4 點留下的部分。
- **驗證**（本機，`main` = `ab9601c`）：新增 5 個範例（一個範例斷言多種 action），5 個既有範例的 `basis` 加上新規則；以 `AcceptanceExamplesTest` 在現有程式上執行通過。預期值都是實測得到的。
- **與既有裁決的關係**：D-071 第 1 點列過帶分數的 action 與它們的鍵，這裡寫成規則；D-068 的 `COMPLETED` 五個鍵；D-072 的 `dueAt` 帶時區；D-098 把格式交給建構者的測試守，現在 32 種 action 裡 31 種有規則。
- **守不到的**：規則寫的是鍵與順序，數字的寫法只由範例裡出現的值守；`FAILED` 與重試批次的 `STARTED`（`executionMode` 是 `RETRY`）沒有範例；之後新增事件而沒有補規則，沒有閘門會擋。

### Mapping

- `specs/review-case/usecases.yaml`、`specs/review-case/examples.yaml`
- `specs/review-project/model.yaml`（RP-INV-05）、`specs/sampling-batch/usecases.yaml`（SB-EXE-S10）、`specs/score-sheet/usecases.yaml`
- `docs/harness/25-topic-backlog.md`、草稿 `docs/harness/94-audit-detail-inventory-draft.md`

## D-146 — DDD 列了、規格與程式都沒有的四個屬性：登記延後

### Status

`accepted`（2026-12-07，負責人：「這四個屬性納入延後清單，在母體介接完後再考慮」）

### Decision

1. 抽選批次的 `messageLog`，案件的 `departmentId`、`reviewTargetRef`、`medicalRecordIdentity`：`domain-model.md` 列了，規格與程式都沒有。現在不做，登記在各自規格的 `deferred_behaviors`，等母體來源的介接完成後再考慮。
2. 這不是裁決「將來要做」，也不是「從 DDD 拿掉」；`domain-model.md` 保留這四個欄位並標上延後。
3. 案件現在以 `sourceCaseKey` 指向病歷。`medicalRecordIdentity` 與它是不是同一件事，留到重新考慮時決定。

### Relationship / Evidence

- **起因**：`docs/review/ddd-spec-reconciliation-2026-12-07.md` 第三節第 12 項；題目清單「還沒有立題的事項」第 21 項的後半。
- **不在本裁決**：同一項的前半（通知，報告第 11 項）沒有裁決，留在題目清單。
- **守不到的**：延後清單是文字，沒有閘門檢查它與 DDD 是否一致。

### Mapping

- `specs/sampling-batch/model.yaml`、`specs/review-case/model.yaml`（`deferred_behaviors`）
- `docs/02-ddd/domain-model.md`（批次與案件的主要欄位）
- `docs/harness/25-topic-backlog.md`

## D-147 — 評分題目的權重保留四位小數；`SYSTEM_ADMIN` 讀抽選批次詳情的回應形狀

### Status

`accepted`（2026-12-10，負責人對 `docs/harness/96-weight-precision-and-batch-detail-shape-draft.md` 的 W-1～W-8 全部照建議裁決；W-3、W-5 選 A。W-9 是起草修法時發現、同日另外裁決）

### Decision

點號對應草稿的題號（第 n 點是 W-n）。

1. **權重的精度（W-1）**：題目的權重保留到四位小數，與 `ScoreItem.weight` 的 `decimal(4)` 相同；規則不變，程式改成照做。正式資料庫還沒有上線（D-045），不需要轉換資料。
2. **權重的規則與範例（W-2）**：新增不變式 SS-INV-07（權重保留到四位小數，寫入後讀回的值不變）。範例兩個：權重 `0.1234` 讀回不變（`score-sheet`）；滿分 10、權重 `0.1234` 的 FIXED 題目得 1.23（`review-case`，RC-INV-08）。兩個一開始是紅的，照 D-066 第 5 點列進 `known-test-failures.txt`，由建構 PR 移除。`review-case` 的 `not_covered` 拿掉「權重不是 1 時的四捨五入」。
3. **`SYSTEM_ADMIN` 讀抽選批次詳情（W-3 選 A）**：`GetSamplingBatchDetail` 的 HTTP 契約改成兩種形狀：`full`（現在的形狀）與 `metadata`（沒有 `selectedCases`），寫法同案件列表、詳情、匯出（D-100）。程式為 `SYSTEM_ADMIN` 回另一種形狀，不輸出 `selectedCases`。SB-DET-02 不變。
4. **過渡（W-4）**：`metadata` 形狀標 `transition: D-147`。建構 PR 改程式，並加一支以 `SYSTEM_ADMIN` 讀批次詳情的 HTTP 測試；收尾的修法 PR 拿掉 `transition`。
5. **偵測器（W-5 選 A）**：`spec_lint` 加一項檢查：查詢有 `visible_to`、而 HTTP 契約只有一種形狀時，契約 `data` 裡不在 `visible_to` 的欄位必須可為 null；否則契約要有 `variants`。
6. **權重不另做偵測器（W-6）**：第 2 點的範例守住這個欄位。migration 列進律法清冊另外處理（`docs/review/harness-gap-inventory-2026-12-07.md` 第 4 項）。
7. **漏網紀錄（W-7）**：E-14 的回應是修訂律法（第 2 點）；E-15 的回應是修訂律法（第 3、4 點）與新增偵測器（第 5 點）。
8. **分批（W-8）**：本修法 PR → 後端建構 PR（第 1、3 點的程式與 HTTP 測試，移除凍結的失敗）→ 收尾的修法 PR（拿掉 `transition`）。
9. **範例執行器從資料表讀回（W-9）**：範例整個在一個會回滾的交易裡執行，後面的步驟讀到的是持久化脈絡裡的同一個物件，資料表的型別與限制看不見；第 2 點的範例因此一開始是綠的。執行器在每一步成功之後（use case 步驟成功、http 步驟的回應不是錯誤）送出寫入並清空持久化脈絡，下一步從資料表讀回。實測：加上之後 644 個範例只有第 2 點的兩個變紅。

### Relationship / Evidence

- **起因**：`docs/review/requirements-spec-reconciliation-2026-12-10.md` 第 3.3 節第 1 項、第 3.4 節第 1 項；漏網 E-14、E-15。負責人 2026-12-10：「E14 和 E15 都要補」。
- **實測**（草稿 96）：`main` = `80cb82a` 上以暫時的 MockMvc 測試執行。權重 `0.1234` 讀回 `0.12`；`SYSTEM_ADMIN` 讀批次詳情得到 `selectedCases: null`，契約比對判為違反。
- **與既有裁決的關係**：沿用 D-050（權重）、D-086 第 12 點（SB-DET-02）、D-100（`SYSTEM_ADMIN` 的形狀）、D-137（白名單）。
- **守不到的**：第 9 點只在成功的步驟之後清空；同一步裡讀自己剛寫的資料仍然不經過資料表。其他小數欄位將來改精度時，migration 與規格的不一致仍然沒有閘門；第 5 點只判斷第一層、名稱與 use case 輸出欄位表對得上的欄位（更深的層，例如專案列表的 `items[*]`，契約與 use case 的名稱不同，看不出來）；第 5 點只看欄位可不可以是 null，`SYSTEM_ADMIN` 拿到值是 null 的欄位（例如修訂歷程的 `totalScore`）不擋；執行器分不出 null 與「沒有欄位」的限制不變。

### Mapping

- `specs/score-sheet/model.yaml`（SS-INV-07）、`specs/score-sheet/examples.yaml`、`specs/review-case/examples.yaml`
- `specs/sampling-batch/http.yaml`（`GetSamplingBatchDetail`）
- `harness-core/spec_lint.py` 與測試、`harness-core/README.md`、`specs/README.md`（`VERSION` 不變，同 D-123、D-133、D-137）
- 範例執行器：`acceptance/PersistenceContextSettler.java`、`SpringUseCaseInvoker.java`、`SpringHttpInvoker.java`、`AcceptanceExamplesTest.java`（第 9 點）
- `services/quality-inspection-service/known-test-failures.txt`、`frontends/quality-inspection-frontend/contract-lag.txt`（建構 PR 重新產生型別檔之後刪掉）
- `docs/harness/12-escaped-defects.md`（E-14、E-15）、草稿 `docs/harness/96-weight-precision-and-batch-detail-shape-draft.md`
- 後續：後端建構 PR（`V9`、`GetSamplingBatchDetailUseCase`）；收尾的修法 PR

## D-148 — use case 的輸出與 HTTP 契約一致；專案詳情補上計分輸入、開始複審回 `submissionId`

### Status

`accepted`（2026-12-11，負責人對 `docs/harness/97-usecase-http-output-consistency-draft.md` 的 W-1～W-7 全部照建議裁決；W-1、W-2、W-3 選 A）

### Decision

點號對應草稿的題號（第 n 點是 W-n）。

1. **偵測器（W-1 選 A）**：`spec_lint` 加一項檢查：每個端點，HTTP 契約 `data` 第一層的欄位要等於 use case 的輸出欄位表（兩邊都把各種形狀合起來看）。名稱不同時，端點寫 `output_names: { 契約的欄位: use case 的欄位 }`；`data` 直接是陣列時，端點寫 `output_from: <use case 的清單欄位>`。`data` 是 `'null'` 時，use case 不能有輸出欄位。沒寫對照又不一致就擋下。只比第一層，與 D-133、D-147 相同。
2. **專案詳情（W-2 選 A，漏網 E-16）**：HTTP 契約與程式補上 use case 輸出已有的 `medicalRecordTypes`、`qualityThreshold`、`initialReviewWeight`、`rereviewWeight`（D-043）。`ListReviewProjects` 的每一項與詳情相同（D-062 第 1 點），一起補。照 `specs/README.md` 第七節的過渡寫法：本修法 PR 加上新形狀 `after`，新舊兩種都標 `transition: D-148`。
3. **開始複審（W-3 選 A，漏網 E-17）**：`POST /review-cases/{caseId}/start-rereview` 回 `{ submissionId }`，狀態碼維持 200。與開始初審、`RereviewStarted` 事件一致；提交複審要在請求裡帶 `submissionId`（D-058）。過渡寫法同第 2 點。
4. **名稱與包裝不同的欄位（W-4）**：在 `http.yaml` 寫第 1 點的對照，不改名、不改程式、不改前端。專案詳情的 `scoreSheetVersionId`、`currentVersionNumber`、`currentVersionPublished`，專案版本的 `versionNumber`，評分表詳情與版本的 `version`，修訂歷程的 `submissions`；案件的候選人與生命週期的 `data` 直接是陣列（`output_from`）。
5. **use case 輸出表漏寫的欄位（W-5）**：只在 HTTP 契約的欄位補進 use case 的輸出欄位表，不改程式：案件詳情的 `owner`；提交初審的 `caseId`、`status`；保存複審草稿的 `submissionId`、`status`、`stage`、`totalScore`；建立專案的 `status`；重跑批次的 `batchId`；抽選執行頁的 `ruleSummary`、`previewReady`、`executing`、`executeFailed`、`previewStats`、`postExecuteSummary`（固定值與顯示文字，行為仍列在 `deferred_behaviors`，D-086 第 10 點）。
6. **漏網紀錄（W-6）**：E-16 的回應是修訂律法（第 2 點）與新增偵測器（第 1 點）；E-17 的回應是修訂律法（第 3 點）與新增偵測器（第 1 點）。
7. **分批（W-7）**：本修法 PR → 後端與前端建構 PR（第 2、3 點的程式；HTTP 測試觀察到 `after` 形狀，含 `qualityThreshold` 是 null 與不是 null；前端重新產生型別檔、補假回應、刪掉落後清單的項目）→ 收尾的修法 PR（刪掉 `before` 形狀、拿掉 `transition`，漏網紀錄改成已完成）。

### Relationship / Evidence

- **起因**：`docs/review/requirements-spec-reconciliation-2026-12-10.md` 第 3.4 節第 2、4、5、6 項與第六節第 3 點。負責人 2026-12-11：「同意建議，從 1 開始」。
- **實測**（草稿 97）：`main` = `9f40ce7` 上以暫時的 MockMvc 測試執行。以品質線 7、權重 0.7／0.3 建立專案，詳情回應沒有這四個欄位；開始複審回 `data: null`。53 支端點中 14 支的 use case 輸出與 HTTP 契約第一層不一致，第 1 點的檢查加上之後剛好擋下這 14 支。
- **與既有裁決的關係**：沿用 D-043（專案的計分輸入）、D-062（專案列表與版本）、D-088（HTTP 契約搬進 `specs/`）、D-133（輸出欄位表）、D-147（同類的第一層檢查）。`api-spec.md` §7.8、§12.1 沒有寫回應。
- **守不到的**：只比第一層，巢狀欄位兩邊的名稱仍然可以不同；只比兩份律法，程式少回欄位仍然要靠 HTTP 契約的比對與涵蓋；`output_names` 寫錯對象時檢查照樣通過；D-147 的檢查仍然只判斷名稱相同的欄位，不讀 `output_names`。

### Mapping

- `harness-core/spec_lint.py` 與測試、`harness-core/README.md`、`specs/README.md`（`VERSION` 不變，同 D-123、D-133、D-137、D-147）
- `specs/review-project/http.yaml`（`GetReviewProjectDetail`、`ListReviewProjects`、`GetReviewProjectVersion`）、`specs/review-case/http.yaml`（`StartRereview`、`GetRevisionHistory`、`ListCaseAssignmentCandidates`、`GetCaseLifecycle`）、`specs/score-sheet/http.yaml`
- `specs/review-case/usecases.yaml`、`specs/review-project/usecases.yaml`、`specs/sampling-batch/usecases.yaml`（第 5 點）
- `frontends/quality-inspection-frontend/contract-lag.txt`（建構 PR 重新產生型別檔之後刪掉）
- `docs/harness/12-escaped-defects.md`（E-16、E-17）、草稿 `docs/harness/97-usecase-http-output-consistency-draft.md`
- 後續：後端與前端建構 PR；收尾的修法 PR

## D-149 — 使用者輸入的文字長度：評語 1000 字，其他 255 字

### Status

`accepted`（2026-12-11，負責人對 `docs/harness/98-text-length-draft.md` 裁決：W-1 選 A，W-2～W-9 照建議）

### Decision

點號對應草稿的題號（第 n 點是 W-n）。

1. **上限（W-1 選 A）**：評語（`comment`）1000 字；取消與退回的原因、專案的名稱與描述、評分表章節的標題、題目的代碼、標題與條件式 255 字。
2. **規則（W-2）**：收這些輸入的 use case 各加一條拒絕規則，超過上限時 `REJECTED`、`VALIDATION_ERROR`：RC-DRF-05、RC-RVI-11、RC-RDR-12、RC-SRR-12、RC-RVR-11（評語）；RC-CAN-03、RC-RET-03（原因）；RP-CRT-05、RP-UPD-06（名稱、描述）；SS-UPD-14（章節與題目的文字）。長度以字元計算（Unicode 字元，不是 bytes），照輸入原樣計算，不先去掉空白。
3. **範例（W-3）**：每個欄位一個「剛好上限」的範例（評語、專案、評分表讀回不變；原因的命令成功，寫入資料表），以及每條規則至少一個「多一字被拒絕」的範例。範例執行器加上 `${text:N}`，代換成 N 個「字」。一開始是紅的範例列進 `known-test-failures.txt`，由建構 PR 移除。
4. **程式（W-4）**：新增 `V10`：`review_submission.comment_text` 改成 `varchar2(1000 char)`。其他欄位的資料表維持 255 字。
5. **未處理的資料庫例外（W-5）**：不在這裡處理，列進題目清單。第 2 點之後，這些輸入在寫入前就被拒絕。
6. **章節業務鍵的唯一約束（W-6）**：不加。SS-INV-05 由 domain 與範例守住。
7. **偵測器（W-7）**：不另外做。第 3 點的上限範例經過資料表讀回（D-147 第 9 點），資料表比規格短時會變紅。
8. **漏網紀錄（W-8）**：E-18 的回應是修訂律法（第 2、3 點）。
9. **分批（W-9）**：本修法 PR → 建構 PR（第 4 點的 `V10` 與驗證，移除凍結的失敗）。HTTP 契約不變，沒有收尾的修法 PR。

### Relationship / Evidence

- **起因**：`docs/review/requirements-spec-reconciliation-2026-12-10.md` 第 3.3 節第 2、3 項；漏網 E-18。負責人 2026-12-11：「可以繼續」。
- **實測**（草稿 98）：`main` = `6e0e2e4` 上，暫時把既有的 HTTP 測試改成寫入 300 字。評語、取消原因、專案描述都是 `Value too long for column`，例外一路丟出 controller。
- **與既有裁決的關係**：沿用 D-147 第 9 點（範例從資料表讀回）與第 6 點（不另做偵測器的理由相同）。`persistence-model.md` §5.14 把評語寫成 `text`，本裁決把它定為 1000 字。
- **守不到的**：將來新增的文字輸入要起草的人記得寫上限；資料表與規格的長度仍然沒有機械比對；繞過 domain 直接寫資料表時，章節的業務鍵可能重複；未處理的例外仍然回框架的 500。

### Mapping

- `specs/review-case/usecases.yaml`、`examples.yaml`；`specs/review-project/usecases.yaml`、`examples.yaml`；`specs/score-sheet/usecases.yaml`、`examples.yaml`
- 範例執行器：`acceptance/ExampleRunner.java`（`${text:N}`）與 `ExampleRunnerTest.java`；`specs/README.md`
- `services/quality-inspection-service/known-test-failures.txt`
- `docs/harness/12-escaped-defects.md`（E-18）、草稿 `docs/harness/98-text-length-draft.md`
- 後續：建構 PR（`V10`、驗證）

## D-150 — 需求書列了、規格沒有也沒有延後登記的九項：登記延後

### Status

`accepted`（2026-12-11，負責人：「3.1 的 9 項先登記為延後處理」）

### Decision

1. `docs/review/requirements-spec-reconciliation-2026-12-10.md` 第 3.1 節的九項，現在不做，登記在各自規格的 `deferred_behaviors`：
   - 抽選批次：病歷來源的兩種模式（同步查詢、批次匯入；需求書 §8.2、§12.3、§6 第 11 點）；母體依專案的病歷類型篩選（§8.3）。
   - 專案：審查週期（§8.1、§9.3、§12.1）；科別主檔（§9.2）；院區主檔（§9.1）；系統管理員維護共用參數與主檔、管理院區、帳號、角色與權限（§5.1）；同一院區可建立多個審查專案（§6 第 2 點）。
   - 案件：系統自動分派初審醫師、自動指派複審醫師（§7.3 第 1 點、§7.4 第 2 點）；複審醫師輸入的結論與案件的最終結論（§5.4、§9.5）。
2. 這不是裁決「將來要做」，也不是「從需求書拿掉」；需求書不改。每一項要不要做、屬不屬於本系統（院區主檔、科別主檔、帳號與權限可能由外部系統負責）、是不是有意不做（結論），留到重新考慮時逐項裁決。
3. 「同一院區可建立多個審查專案」：程式現在允許。本裁決不立規則、不加範例，只登記規格沒有寫明。
4. 規則、範例、HTTP 契約都不變，不用改程式。

### Relationship / Evidence

- **起因**：`docs/review/requirements-spec-reconciliation-2026-12-10.md` 第 3.1 節。那九項在規格沒有規則，也沒有延後登記；延後登記是讓「沒做」看得見的唯一機制（同一份報告第六節）。
- **事實的來源**：九項的現況照報告第 3.1 節。報告標「已核對」的是第 1、2、3、9 項，第 4～8 項報告標「沒有核對」；本裁決起草時沒有另外重查程式。
- **與既有裁決的關係**：作法同 D-146（DDD 列了、規格與程式都沒有的屬性登記延後）。第 9 項的 `finalConclusion` 由 D-084 第 9 點移除（RC-INV-06），D-084 沒有處理需求書要不要結論。第 1、4 項與題目清單第 1 題（母體來源的介接）相關。
- **守不到的**：延後清單是文字，沒有閘門檢查它與需求書是否一致；需求書的條目沒有編號，沒有辦法機械地追。

### Mapping

- `specs/sampling-batch/model.yaml`、`specs/review-project/model.yaml`、`specs/review-case/model.yaml`（`deferred_behaviors`）
- `docs/harness/25-topic-backlog.md`

## D-151 — 規格點名的三支測試與執行頁面行為範例的測試列進律法清冊

### Status

`accepted`（2026-12-11，負責人：「harness 缺口先從 2 開始」；第 3 點是同日另外裁決：「migrate 應該是實作的一部分」）

### Decision

1. **後端三支測試列為 `gate`**：`UpdatedAtContractIntegrationTest`、`EventDetailCharacterizationTest`、`RereviewSliceEventPropertiesTest`。規格的 `not_covered` 或範例註解點名由它們驗證（RC-INV-09 的不倒退與交易失敗時回復；事件 `detail` 裡範例執行器分不出來的部分；稽核 `detail` 的數字格式）。列進清冊之後，改這三個檔案要修法紀錄與核准簽章。
2. **前端執行頁面行為範例的測試列為 `gate`**：`case-row-action-set.ui-rules.spec.ts`。它執行 `specs-ui/` 產生的範例（D-141）；清冊原本只列了轉換腳本 `tools/ui-rules/`。
3. **`db/migration/` 不列進律法清冊**：migration 是實作的一部分，與程式放在同一個建構 PR，依據的裁決照 D-097 宣告。資料表該是什麼樣子由規格決定；資料表與規格不一致，由經過資料表讀回的範例（D-147 第 9 點）發現。D-147 第 6 點的「migration 列進律法清冊另外處理」到此結案，不另外立題。
4. 規則、範例、程式都不變。`specs/review-case/examples.yaml` 兩處 `not_covered` 的說明原本寫這兩支測試「不是律法路徑」，跟著改。

### Relationship / Evidence

- **起因**：`docs/review/harness-gap-inventory-2026-12-07.md` 第三節第 2、3 項與第九節順序 2。
- **查到的事實**（2026-12-11，`main` = `a1bd0f8`）：四個檔案都存在，都不在清冊；`specs/review-case/examples.yaml` 點名了這三支後端測試。migration 的 `V9`（D-147）、`V10`（D-149）都是在建構 PR 與程式一起進來的。
- **代價**：建構 PR 要改這四個檔案時，得先有修法 PR。2026-11-25 之後，三支後端測試各被改過 2 次。
- **守不到的**：`not_covered` 寫「建構者的測試」「既有的整合測試」而沒有點名的規則（同一份報告第三節第 2 項的其餘各列）仍然只靠不是律法的測試守；列進清冊只管「改了要修法」，不檢查測試的內容夠不夠；資料表與規格的型別、長度、約束仍然沒有機械比對，只有經過資料表讀回的範例（D-147 第 9 點）看得到；改寫已經套用過的 migration 沒有律法擋。
- **與既有裁決的關係**：D-141（`specs-ui/` 與轉換腳本）、D-144（RC-INV-09）、D-147 第 6 點（migration 列進清冊另外處理；由本裁決第 3 點結案）。

### Mapping

- `law/manifest.txt`
- `specs/review-case/examples.yaml`（兩處 `not_covered` 的說明文字）
- `docs/review/harness-gap-inventory-2026-12-07.md`（起因）

## D-152 — 每支查詢的授權範例：拒絕逐支寫、允許的角色各有成功的範例

### Status

`accepted`（2026-12-11，負責人對 `docs/harness/100-read-endpoint-authorization-examples-draft.md` 的 R-1～R-8 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 R-n）。

1. **偵測器（R-1 選 A）**：`spec_lint` 加一項檢查。每支查詢的 `guards` 裡屬於授權拒絕的每一條（錯誤代碼的分類是 `denied`），要有一個範例是「這支查詢被這個代碼拒絕」。由設定檔的 `role_denied_code` 啟用。
2. **補範例（R-2）**：補上盤點到的 9 組：評分表四支查詢的角色不符、其中兩支（章節、版本）的院區不符、稽核軌跡的角色不符、專案詳情的院區不符、分派候選人的院區不符。
3. **觸發不了的拒絕（R-3 選 A）**：查詢的 `actor.roles` 已經列了全部角色時，「角色不符」那一條不要求範例。
4. **允許的角色（R-4 選 A）**：`spec_lint` 再加一項：`actor.roles` 的每個角色，要有一個只有這個角色的操作者成功執行這支查詢的範例。補上 `AUDITOR` 的 6 個（專案詳情、專案列表、評分表四支查詢）。查詢的成功規則全部列在 `not_covered` 時不要求（目前只有 `ListCaseAssignmentCandidates`，等草稿 99）。
5. **被拒絕的角色不逐一要求（R-5 選 B）**：一支查詢一個代表就算數。角色的檢查是共用的同一段判斷；記為接受的風險。
6. **別的院區的其他角色不要求（R-6 選 B）**：理由同第 5 點。
7. **範圍只有查詢（R-7 選 A）**：命令沒有盤點過，不在這次。
8. **分批（R-8）**：一張修法 PR（檢查與測試、說明文件、15 個範例、E-01 的回應）。15 個範例都是綠的，沒有建構 PR。

### Relationship / Evidence

- **起因**：漏網 E-01 的回應「每個讀取端點都要有權限測試」一直沒有裁決；`docs/review/harness-gap-inventory-2026-12-07.md` 第九節順序 6。
- **盤點**（草稿 100）：23 個讀取端點、53 組「端點 × 授權拒絕」，38 組有範例、1 組列在 `not_covered`、14 組兩者都沒有（實質 9 組，另 5 組觸發不了）。新的檢查在加範例之前擋下的正好是這 9 組，加上 `AUDITOR` 的 6 組。
- **實測**（2026-12-11，本機）：補完之後驗收範例 674 個全部通過，所以這 15 個情形程式都做對了，沒有找到缺陷，不記漏網。
- **起草時發現**：`ListCaseAssignmentCandidates` 的參數名稱是 `roleName`，規格的輸入是 `role`，`run` 步驟執行不了；它的院區不符範例因此走 HTTP。這件事記進草稿 99 的範圍。
- **與既有裁決的關係**：D-103（每條規則要有範例或列在 `not_covered`）管查詢自己的規則，本裁決補上共用的前置檢查；D-123、D-137 只管 `SYSTEM_ADMIN`；D-142 補過三個讀取出口。
- **守不到的**：只檢查規格寫了的拒絕，規格本身少一條規則（E-13 那一類）看不出來；同一個代碼來自查詢自己的規則時分不出來；被拒絕的角色與別的院區的角色只有代表；命令不檢查；多角色的操作者不檢查。

### Mapping

- `harness-core/spec_lint.py` 與測試、`harness-core/README.md`、`specs/README.md`（`VERSION` 不變，同 D-123、D-133、D-137、D-147、D-148）
- `specs/spec-profile.yaml`（`role_denied_code`）
- `specs/score-sheet/examples.yaml`（10 個，新增操作者 `auditor_h1`）、`specs/review-project/examples.yaml`（3 個）、`specs/review-case/examples.yaml`（2 個）
- `docs/harness/12-escaped-defects.md`（E-01）、草稿 `docs/harness/100-read-endpoint-authorization-examples-draft.md`


## D-153 — 分派候選人的範例：程式照規格回 `candidates`，執行器只替換宣告過的埠操作

### Status

`accepted`（2026-12-11，負責人對 `docs/harness/99-assignment-candidates-examples-draft.md` 的 Q-1～Q-5 全部照建議裁決）

### Decision

點號對應草稿的題號（第 n 點是 Q-n）；第 6 點是裁決之後起草 D-152 時發現、併入本裁決的。

1. **做（Q-1 選 A）**：RC-ACD-01～04 改由範例驗證，從 `specs/review-case/examples.yaml` 的 `not_covered` 移除。
2. **最外層的清單（Q-2 選 A）**：程式照規格改。`ListCaseAssignmentCandidates` 回帶 `candidates` 欄位的物件，controller 拆成陣列；HTTP 的回應不變。執行器與路徑語法不為此修改。
3. **人員目錄的資料（Q-3 選 A）**：範例執行器只替換 `model.yaml` 的 `ports` 列出的操作；介面上沒有列出的方法，範例期間呼叫原本的實作。`review-case` 宣告埠 `AssignmentCandidateDirectory`，只列 `findCandidates`。這改掉一條現有的語意（原本是整個介面都替換）；`sampling-batch` 的母體來源只有一個操作，不受影響。
4. **範例（Q-4）**：6 個。RC-ACD-01 兩個（不在職不可選；在職而且允許分派時可選，後者是草稿沒有列、起草時補的正向對照）、RC-ACD-02 兩個（初審開始後不能再選初審者；還沒到複審階段不能選複審者）、RC-ACD-03 一個、RC-ACD-04 一個。
5. **分批（Q-5）**：本修法 PR（執行器、規格、6 個範例列進已知失敗清單、`specs/README.md`）→ 建構 PR（第 2、6 點的程式，移除凍結的失敗）。
6. **參數名稱**：`execute` 的參數 `roleName` 改名為 `role`，與規格的輸入一致。建構 PR 一起做。

### Relationship / Evidence

- **起因**：D-103 第 3 點說 RC-ACD-01～04 的執行器擴充「另列一題」，題目清單上沒有這一題；`docs/review/harness-gap-inventory-2026-12-07.md` 第九節順序 5。
- **實測**（2026-12-11，本機，修法 PR 的內容）：驗收範例 680 個，失敗的正好是新增的 6 個，訊息都是「`execute` 沒有這些參數：role（現有參數：caseId、roleName、keyword）」；其餘 674 個通過，含走到 `findByUserId` 的 `GetCaseAssignmentContext` 範例與走 HTTP 的 `rejects_assignment_candidates_of_another_hospital`。執行器的自我測試 12 個通過，含新增的「沒宣告的操作呼叫原本的實作」。
- **範例的期望值已經對過程式**（2026-12-11，本機，建構 PR 的分支）：程式照第 2、6 點改完之後，6 個範例全部通過（`./gradlew check` 2210 個測試 0 失敗），`returns` 轉成目錄項目沒有問題。再逐條把程式弄壞 5 次（不在職的判斷、允許分派的判斷、與初審者相同、讀過初審、兩個原因代碼對調），每次都有對應的範例變紅（1、2、1、1、2 個）。本修法 PR 單獨看時，6 個範例是紅的，卡在參數名稱。
- **沒有找到缺陷**：四條規則在不是律法的測試裡都有斷言（`ListCaseAssignmentCandidatesUseCaseTest`、`ReviewCaseQueryApiTest`），不記漏網。
- **與既有裁決的關係**：D-084、D-103（這支查詢的立法與 `not_covered`）；D-065（埠的格式；本裁決收窄「替換」的範圍，不加新的格式鍵）；D-152 第 4 點對這支查詢的豁免，在 RC-ACD-01～04 移出 `not_covered` 之後不再適用，6 個範例的操作者是 `QUALITY_MANAGER`，滿足該檢查。
- **守不到的**：`returns` 不看呼叫的參數，關鍵字篩選、依角色與院區查詢、排序都在轉接器裡，範例驗不到；`findByUserId` 仍走空資料表的後備分支，分派頁顯示的姓名沒有範例；HTTP 的回應是陣列，走 HTTP 的範例不能對內容斷言。

### Mapping

- `services/quality-inspection-service/src/test/java/com/tzuchi/his/quality/inspection/acceptance/`（`AcceptancePorts`、`SpecFiles`、`AcceptanceWorldConfiguration`、`AcceptanceWorldTest`）
- `specs/review-case/model.yaml`（`ports`）、`specs/review-case/examples.yaml`（6 個範例、`not_covered`）、`specs/README.md`
- `services/quality-inspection-service/known-test-failures.txt`（6 行，建構 PR 移除）
- 草稿 `docs/harness/99-assignment-candidates-examples-draft.md`

## D-154 — `not_covered` 說「由測試驗證」的地方寫上測試的名稱；專門守規則的六支小測試列進律法清冊

### Status

`accepted`（2026-12-11，負責人對 `docs/harness/101-unnamed-guarding-tests-draft.md` 的 T-1～T-7 全部照建議裁決）

### Decision

1. **點名（T-1）**：`specs/*/examples.yaml` 的 `not_covered` 裡理由提到測試、卻沒有寫是哪一支的 12 筆（`review-case` 9、`review-project` 1、`sampling-batch` 2），改成寫出「類別#方法」，並寫明那支測試在不在律法清冊、斷言在哪一層。草稿盤點時是 13 筆；RC-ACD-01～04 那一筆已由 D-153 改成範例。
2. **補測試（T-2、T-3、T-4 都選補）**：五處沒有測試的斷言由建構 PR #388 補上（依據 D-103）：RC-AUD-03、RC-RPT-13 的不發事件、SB-INV-01 的合格數與排除數為負、SB-INV-02 的 `FAILED`、「啟用中卻沒有已發布版本」的專案執行抽選。最後一項沒有對應的規則，測試照程式現況斷言（`INVALID_STATE_TRANSITION`、不建立批次、不發事件），`not_covered` 寫明。
3. **RC-INV-06 不補測試（T-5 選 A）**：`not_covered` 改寫成「沒有測試斷言」。三個欄位已經不在模型裡；再加回來要改模型，輸出端由回應契約的封閉形狀擋。原本寫的「由單元測試與 migration 驗證」與現況不符。
4. **列進清冊（T-6 選 B）**：專門守這些規則的小測試列為 `gate`：`ExportScoreMaskingIntegrationTest`、`AuditTrailListenerIntegrationTest`、`ListAuditTrailsSideEffectsIntegrationTest`（#388 新增）、`ScoreCalculationServiceTest`、`SamplingBatchTest`、`BindScoreSheetToProjectUseCaseTest`。草稿列的 `ListCaseAssignmentCandidatesUseCaseTest` 不列：D-153 之後 RC-ACD-01～04 由範例守。大的介面層測試類別與各 use case 的測試類別不列（常被建構 PR 改）。
5. **順序（T-7）**：#388（建構）要先合併，本修法 PR 才合併：清冊新列的檔案有兩支是 #388 改的、一支是 #388 新增的，`not_covered` 點名的方法有六個是 #388 加的。順序反過來，#388 會變成要修法才能合併。

### Relationship / Evidence

- **起因**：`docs/review/harness-gap-inventory-2026-12-07.md` 第三節第 2 項、第九節順序 4。
- **核對**（2026-12-11，本機）：點名的每一個方法，在 #388 的分支上以方法名稱逐一搜尋，都找得到。「這個斷言守得住這條規則」多數是讀程式的查證回報，沒有逐條做弄壞實驗；#388 的五處新斷言也沒有做。
- **與既有裁決的關係**：D-151（規格點名的測試列進清冊，本裁決照同一個作法）；D-103（`not_covered` 的格式與各筆的出處）；D-153（RC-ACD-01～04 移出 `not_covered`）。
- **守不到的**：列進清冊只管「改了要修法」，不檢查測試的內容夠不夠。沒有列進清冊的測試（指派歷史不完整的三支、RC-SUB-04、RC-STR-S4 與 RS-INV-05、RC-FIX-S7、抽選的白箱測試）被改弱或刪掉，沒有東西會發現；`not_covered` 寫的名稱也沒有程式核對它還存在。

### Mapping

- `specs/review-case/examples.yaml`、`specs/review-project/examples.yaml`、`specs/sampling-batch/examples.yaml`（只改 `not_covered` 的說明文字）
- `law/manifest.txt`（六列 `gate`）
- 草稿 `docs/harness/101-unnamed-guarding-tests-draft.md`；建構 PR #388

## D-155 — `not_covered` 分成缺口、到不了、說明三類；BOOLEAN 題目補範例

### Status

`accepted`（2026-12-11，負責人：「同意建議，先做 E、A、B」）

### Decision

1. **分類**：`not_covered` 每一筆加 `kind`。
   - `gap`：規則存在，範例驗不了，交給範例以外的測試。只有這一類算缺口。
   - `unreachable`：照規格的操作到不了：前面的規則一定先擋下，或沒有任何路徑做得出來。規則當作防禦性的檢查保留。
   - `note`：說明，不對應任何規則；不能有 `rules`。
2. **檢查**：設定檔寫 `not_covered_kind_required: true` 時，`spec_lint` 對擋下的 v2 目錄要求每一筆都有 `kind`、值是三種之一、`note` 沒有 `rules`；各類的筆數列在報告裡。分類對不對不檢查，靠人審。
3. **現有的 24 筆**：`gap` 13、`unreachable` 6、`note` 4，另 1 筆（BOOLEAN）照第 4 點改成範例。逐筆的分類見各 `examples.yaml`。
4. **BOOLEAN 題目補範例**：`review-case` 加一個準備步驟（一題 BOOLEAN，滿分 10、權重 0.5）與三個範例：`true` 得 5、`false` 得 0、其他值被 `VALIDATION_ERROR` 拒絕。`not_covered` 的「BOOLEAN 題目的作答檢查與計分」移除。`ScoreCalculationServiceTest` 仍留在律法清冊（D-154）。
5. **`gap` 的 13 筆怎麼縮**（執行器加觀察點、讓範例擺出指名的破損狀態）不在本裁決，等變異測試試跑的數字（草稿 102）再定。

### Relationship / Evidence

- **起因**：D-065 第 13 點把做不出範例的情形交給「建構者的白箱測試」，D-103 要求留下理由；#388 補的五處沒有測試的斷言全部出在 `not_covered`。但 24 筆裡有 10 筆不是缺口，混在一起時 `not_covered` 的筆數不代表缺口的大小。
- **實測**（2026-12-11，本機）：三個 BOOLEAN 範例通過，不用改程式。弄壞實驗兩次：拿掉 BOOLEAN 的作答檢查，`rejects_a_boolean_answer_that_is_neither_true_nor_false` 變紅；把 `true`、`false` 的得分對調，另外兩個變紅。做完已還原。`spec_lint` 通過，新增的 6 個檢查的測試通過。
- **分類的依據**：我（起草者）讀各筆的理由判斷，沒有逐筆實驗「到不了」是否真的到不了；那些理由本身來自 D-083、D-084、D-085、D-094 當時的實測或推論。
- **與既有裁決的關係**：D-103（`not_covered` 的 `rules` 與擋下）；D-152 第 4 點的豁免看的是 `rules`，不看 `kind`，不受影響；D-154（點名測試）。
- **守不到的**：`unreachable` 寫錯（其實到得了）不會被發現；規格之後多了一條路徑讓它到得了，也沒有東西提醒要改分類。

### Mapping

- `harness-core/spec_lint.py` 與測試、`harness-core/README.md`、`specs/README.md`
- `specs/spec-profile.yaml`（`not_covered_kind_required`）
- `specs/review-case/examples.yaml`（準備步驟 `boolean_item_case`、三個範例、`kind`）、`specs/review-project/`、`specs/sampling-batch/`、`specs/score-sheet/` 的 `examples.yaml`（`kind`）

## D-156 — 每支命令的授權範例：D-152 的兩項檢查擴到命令

### Status

`accepted`（2026-12-12，負責人對 `docs/harness/103-command-authorization-examples-draft.md` 的 C-1～C-6「全部照建議」。第 3 點的豁免方式與草稿寫的不同，見下）

### Decision

點號對應草稿的題號（第 n 點是 C-n）。

1. **偵測器（C-1 選 A）**：`spec_lint` 的 D-152 第 1 項檢查擴到命令。每支命令的 `guards` 裡屬於授權拒絕的每一條（錯誤代碼的分類是 `denied`），要有一個範例是「這支命令被這個代碼拒絕」。
2. **補範例（C-2）**：補上盤點到的 42 個：角色不符 20 個、院區不符 22 個（`review-case` 34、`review-project` 7、`score-sheet` 1）。
3. **允許的角色（C-3 選 A）**：D-152 第 4 點的檢查也擴到命令：`actor.roles` 的每個角色，要有一個只有這個角色的操作者成功執行這支命令的範例。成功的情形照規格到不了的 use case 不要求，**用登記的**：`examples.yaml` 的 `not_covered` 裡 `kind: unreachable` 的項目可以寫 `usecases`，列出這種 use case。登記只免除成功的範例，第 1 點照樣檢查；登記了卻有成功的範例，擋下。目前只登記 `RetrySamplingBatch`（沒有任何行為會產生失敗的批次，D-086）。
   - 草稿寫的豁免條件是「沒有任何成功規則的 use case 不要求」。實作時發現 30 支命令裡 23 支沒有明寫成功的規則（成功寫在 `success` 區塊，不是 `rules`），照那個條件會把它們全部豁免，這項檢查就沒有作用。所以改成明確登記。這一點在修法 PR 上提請負責人確認，簽章即確認。
4. **被拒絕的角色、別的院區的角色不逐一要求（C-4 選 B）**：一支命令一個代表就算數，與 D-152 第 5、6 點相同；記為接受的風險。
5. **分批（C-5）**：一張修法 PR（檢查與測試、說明文件、42 個範例、一筆登記）。範例都是綠的，沒有建構 PR。
6. **設定檔（C-6 選 A）**：沿用 `role_denied_code`，啟用後查詢與命令都檢查，不另加鍵。

### Relationship / Evidence

- **起因**：草稿 102（pitest 試跑）的 M-1：把 use case 的授權呼叫拿掉的 96 個變異，驗收範例殺不掉 48 個，分布在 28 支 use case，其中 23 支是命令。D-152 第 7 點明寫命令沒有盤點。
- **盤點**（草稿 103）：30 支命令、59 組「命令 × 授權的前置檢查」，17 組有範例、42 組沒有。醫師操作的 10 支命令一個都沒有。新的檢查在加範例之前擋下的正好是這 42 組，加上 `RetrySamplingBatch` 的成功範例 1 筆。
- **實測**（2026-12-12，本機）：補完之後驗收範例全部通過，所以這 42 個情形程式都做對了，沒有找到缺陷，不記漏網。
- **弄壞實驗**（2026-12-12，本機，草稿 103 第 1.5 節）：註解掉四個授權呼叫（`CancelReviewCaseUseCase` 的角色、`ReviseInitialReviewUseCase` 的院區、`ActivateReviewProjectUseCase` 的角色與院區），變紅的正好是 4 個新範例；原本的範例沒有一個變紅。
- **與既有裁決的關係**：延伸 D-152（第 7 點的「不在這次」到此結束）；`not_covered` 的 `usecases` 延伸 D-155 的分類（`sampling-batch` 那一筆由 `note` 改為 `unreachable`，D-155 的筆數隨之變成 `note` 3、`unreachable` 7）；D-103 管命令自己的規則，包含「不是受指派的醫師」這類授權規則。
- **守不到的**：只檢查規格寫了的拒絕；同一個代碼來自命令自己的規則時分不出來；被拒絕的角色與別的院區的角色只有代表；多角色的操作者不檢查；前置檢查的順序不檢查；`usecases` 的登記理由寫得對不對靠人審（有成功的範例時才會被擋）。

### Mapping

- `harness-core/spec_lint.py` 與測試（新增 `SpecLintCommandAuthorizationTest` 11 個；`SpecLintQueryAuthorizationTest` 有兩個斷言改成只看查詢的訊息）、`harness-core/README.md`、`specs/README.md`（`VERSION` 不變，同 D-152）
- `specs/spec-profile.yaml`（註解）
- `specs/review-case/examples.yaml`（34 個）、`specs/review-project/examples.yaml`（7 個）、`specs/score-sheet/examples.yaml`（1 個）、`specs/sampling-batch/examples.yaml`（登記 `RetrySamplingBatch`）
- 草稿 `docs/harness/103-command-authorization-examples-draft.md`、`docs/harness/102-mutation-testing-trial-draft.md`（M-1）

## D-157 — 測試用的資料庫方言列進律法清冊；在真的 Oracle 上驗證 schema 立題

### Status

`accepted`（2026-12-12，負責人對 `docs/review/harness-gap-inventory-2026-12-12.md` 第三節的這一項裁決：「同意 A+E」）

### Decision

1. **`H2OracleCompatibleDialect` 列為 gate（選項 A）**：只列這一個檔案。同目錄的 `OracleSchemaMigrationTest`、`DecimalColumnDeclarationTest` 不列：前者會隨資料表的增減而修改，列進清冊之後正常的建構也要修法。
2. **在真的 Oracle 上驗證 schema（選項 E，負責人傾向 E1）**：立為題目清單第 27 題，不在這次做。方向是只把「migration 建得出資料表、entity 與資料表對得上」這一段放到真的 Oracle 上跑（一支測試或一個獨立的 CI 工作），補上 Oracle 特有的保留字、欄位型別、migration 語法。其餘的測試照舊跑在 H2 的 Oracle 相容模式，所以第 1 點的方言仍然需要。
   - 這不是把測試升級成驗收測試：驗的東西沒有變，只是資料庫這一個替身換成真的。母體來源、人員目錄、身分仍是替身；在接近正式的環境做系統層的驗收是另一個題目，不在本裁決。
   - 討論過、沒有選的做法：全部測試都跑在 Oracle（墊片可以拿掉，但 CI 時間明顯變長）；平常用 H2、定期用 Oracle 跑全部；把人工的 `live-run.js` 自動化（需要常駐的測試環境）。
3. **`db/migration/` 與 `application.yml` 不列進清冊**：migration 的角色等同於程式碼，是解法側的實作；寫錯要靠閘門發現（測試環境的 `ddl-auto: validate`、`DecimalColumnDeclarationTest`），不是靠簽章。`application.yml` 是程式的設定，測試用的是已在清冊的 `application-test.yml`。

### Relationship / Evidence

- **起因**：`docs/review/harness-gap-inventory-2026-12-07.md` 第三節第 4 項列了三樣不在清冊的東西；2026-12-12 的現況核對照搬了「列進清冊」的建議，負責人指出 migration 等同於程式碼。
- **為什麼方言不同**（2026-12-12 讀過內容）：它在 `src/test/`，由 `application-test.yml`（已是 gate）指定。它覆寫 `equivalentTypes`，目前只把 `NUMERIC`／`DECIMAL` 與整數、布林視為相同。這個方法是「entity 與資料表對不對得上」的判定標準；把它改成一律回傳相同，不用動任何律法路徑，型別不符就不會再讓測試啟動失敗。這符合清冊「改弱它，紅燈就會消失」的條件。
- **沒有做的**：沒有實際把它改弱來驗證測試會不會照樣通過（弄壞實驗）；判斷來自讀程式。這個檔案自 2026-11-16 建立後沒有被修改過。
- **與既有裁決的關係**：D-045（schema 由 Flyway 建立，測試以 H2 的 Oracle 相容模式驗證）；D-151、D-154（把個別的測試檔列進清冊的前例）。

### Mapping

- `law/manifest.txt`（一列）
- `docs/harness/25-topic-backlog.md`（第 27 題）

## D-158 — 變異測試找到、沒有範例守的行為：補 12 個範例；權重的格式寫成規則

### Status

`accepted`（2026-12-12，負責人看過完整變異測試的判讀後裁決：「同意甲123起草修法，甲4開測試pr，補丙的範例」）

### Decision

1. **初審草稿清空作答（甲 1）**：補一個範例：草稿原本有作答，以空的清單保存之後分數歸零（`RC-DRF-S1`）。複審原本就有同樣的範例，初審沒有。
2. **權重的格式寫成規則（甲 2）**：新增 `RP-CRT-06`、`RP-UPD-07`：`initialReviewWeight` 或 `rereviewWeight` 有給，但小數超過兩位，或整數部分超過一位，回 `VALIDATION_ERROR`。只檢查格式；數值規則（D-020）仍然到發布才檢查（D-047 第 4 點）。補 6 個範例（建立 2、更新 4，其中一個是「格式合乎、數值不合乎 D-020 的權重，草稿照樣收下」）。
   - 這一點是**照程式現況立法**：程式自 2026-11-15 起就有這項檢查，規格只在輸入欄位寫了型別 `decimal(2)`，沒有規則。對照見下。
3. **章節改名（甲 3）**：補 2 個範例：把既有章節的標題改成 255 字成功、256 字拒絕（`SS-UPD-14`）。原本沒有任何範例成功改過章節的標題。
4. **檢查的先後（丙）**：補 3 個範例，各自同時違反兩條規則，釘住先回哪一個：
   - 複審提交、複審修正：輸入的答案不合法，同時必答題沒有作答，回 `VALIDATION_ERROR`（`RC-SRR-10`、`RC-RVR-10`；D-085 第 8 點）。
   - 提交明細：別的院區的管理者讀還沒送出的草稿，回 `HOSPITAL_SCOPE_MISMATCH`（`RC-G-03` 在 `RC-SBD-04` 之前）。
5. **不用改程式**：12 個範例全部是綠的。HTTP 層的輸入對應（甲 4）是 `interfaces` 的測試，另開建構 PR，不在這次修法。

### 對照權威文件（第 2 點，D-128）

| 項目 | 權威文件 | 程式 | 一致 |
|---|---|---|---|
| 權重的型別 | `specs/review-project/usecases.yaml`：輸入與輸出都是 `decimal(2)` | 小數最多兩位 | 是 |
| 整數部分 | 沒有明文。D-020：發布時各自大於 0、小於等於 1 | 絕對值小於 10（資料表欄位是三位數、兩位小數，收得下的範圍） | 沒有牴觸：草稿可以存放發布時才會被擋的數值（D-047 第 4 點），上限來自欄位收得下的範圍 |
| 負數 | 沒有明文 | 格式合乎就收下（例如 -0.50），發布時被 D-020 擋下 | 沒有牴觸；沒有寫成範例 |
| 檢查的時機 | D-047 第 4 點：建立與更新時可填，發布時依 D-020 驗證 | 建立與更新時只檢查格式 | 是 |
| 權限 | `docs/02-ddd/permission-matrix.md`：不涉及（沒有動到誰可以操作） | — | — |

### Relationship / Evidence

- **起因**：2026-12-12 負責人在開發環境跑完整的變異測試（版本 `575f0b86`，2946 筆變異，`examples` 與 `others` 兩輪）。「都殺不掉」的 291 筆裡，逐筆讀程式之後確認沒有任何測試守的有四項（甲 1～4），另有三處只是檢查的先後沒有被釘住（丙）。
- **是不是漏網**：這幾項範圍當時都已立法，但沒有找到缺陷（程式都做對了），所以不記漏網；它們是範例沒有覆蓋到的行為。
- **實測**（2026-12-12，雲端容器）：補完之後驗收範例 737 個全部通過（原本 725 個＋12 個）。
- **弄壞實驗**（2026-12-12，雲端容器）：把對應的九行程式註解掉（初審草稿清空時的更新、`ReviewProject` 建立與更新的四個權重格式檢查、章節改名的長度檢查、複審提交與複審修正的作答檢查、提交明細的院區檢查），變紅的正好是 10 個新範例，其餘 727 個沒有變紅。另外 2 個新範例是成功的情形（255 字的章節標題、9.99 的權重），本來就不該變紅。實驗後程式已還原。
- **與既有裁決的關係**：D-047（權重的輸入管道）、D-020（權重的數值規則）、D-085 第 8 點（作答的檢查在必答題之前）、D-122（草稿只有作者讀得到）、D-149（255 字）、D-156（上一批由變異測試補的範例）。
- **守不到的**：「把初審草稿清空時的保存拿掉」這個變異只由「分數歸零」間接守住；負數的權重沒有範例；檢查的先後只釘了這三處，其餘仍不檢查（D-156「守不到的」同）。

### Mapping

- `specs/review-project/usecases.yaml`（`RP-CRT-06`、`RP-UPD-07`）
- `specs/review-case/examples.yaml`（4 個）、`specs/review-project/examples.yaml`（6 個）、`specs/score-sheet/examples.yaml`（2 個）
- 草稿 `docs/harness/102-mutation-testing-trial-draft.md`（完整一輪的數字與判讀，另由文件 PR 更新）

## D-159 — 變異測試第二批判讀：補 13 個範例（發布的複審權重、必答題、多章節、分頁的位移）

### Status

`accepted`（2026-12-12，負責人看過 `docs/harness/102-mutation-testing-trial-draft.md` 7.4a 之後裁決：「9件事都照建議補」）

### Decision

編號對應草稿 102 的 7.4a「甲」的九件事。第 6、9 件是測試，另開建構 PR；第 5 件查證後不補，見第 6 點。

1. **發布時複審權重是 0（第 1 件）**：補 1 個範例：初審 1.00、複審 0.00，發布被拒絕（`RP-PUB-03`）。既有的範例只有初審權重是 0。
2. **必答題只看必答的題目（第 2 件）**：補 3 個範例：評分表有一題不是必答、沒有作答，初審提交、初審修正、複審提交都成功（`RC-SUB-03`、`RC-RVI-08`、`RC-SRR-09`）。
3. **兩個章節、每個章節兩題（第 3 件）**：補 6 個範例：刪第二個章節的一題，其他三題還在；只改第二個章節的標題；改題目的代碼時別的章節有題目，照樣成功；代碼改成別的章節已經用的，拒絕（`SS-UPD-11`）；對不存在的章節改名、加題目，拒絕（`SS-UPD-02`）。
4. **分頁的位移（第 4 件）**：補 2 個範例：三個案件、三個批次，一頁兩筆的第二頁只剩一筆（`RC-LST-09`、`SB-LST-04`）。既有的第二頁範例是一頁一筆，頁碼乘或除每頁筆數結果相同。
5. **其他（第 7、8 件）**：既有的複審指派範例補上 `reassignment: false` 的斷言（修改 1 個）；查不存在的評分表的章節，補 1 個範例（`SS-G-02`）。
6. **不補的**：
   - 第 5 件（提交過、已經不是受指派醫師的人讀生命週期與評分表）：查證後照規格到不了。改派只在 `PENDING_INITIAL_REVIEW`（`RC-RAS-02`）與複審開始前；提交之後案件不會回到可以改派的狀態，退回只在初審進行中而且提交維持草稿（`RC-RET-01`、`RC-RET-S1`）。所以「提交過」的人一定還是受指派的醫師。規格裡「或提交過」的寫法保留（與 D-084、D-142 的條文一致），不另立規則。
   - 第 7 件的另一半（評分表綁定事件的評分表 id）：那個取值的方法與已有斷言的 `scoreSheetVersionId` 讀的是同一個欄位，不用補。
7. **不用改程式**：範例全部是綠的。

### Relationship / Evidence

- **起因**：草稿 102 的 7.4a：完整變異測試（版本 `575f0b86`）「都殺不掉」的邏輯類別其餘 120 筆，逐筆讀程式之後確認沒有測試守的九件事。
- **是不是漏網**：範圍都已立法，沒有找到缺陷（程式都做對了），不記漏網。第 1 點最接近：把複審權重的下限從「不大於 0」改成「小於 0」，原本沒有任何測試會變紅。
- **實測**（2026-12-12，雲端容器）：驗收範例 750 個全部通過（原本 737 個＋13 個）。
- **弄壞實驗**（2026-12-12，雲端容器）：把變異測試報告裡存活的 13 個改法逐一用手套上（複審權重下限、三處必答題的判斷、評分表的五處、兩個列表的位移、複審指派事件的旗標、評分表章節查詢的找不到），變紅的是 12 個新範例與那 1 個修改過的範例，原本的範例沒有變紅。另 1 個新範例（代碼改成別的章節已經用的）對應的是「只有其他測試殺得掉」的一筆，把那個檢查拿掉時它變紅。實驗後程式已還原。
  - 過程中換掉了兩個起初寫的範例：它們是綠的，但套上對應的改法之後沒有變紅（走的不是那段程式），所以沒有收進來。
- **與既有裁決的關係**：D-020（權重的數值規則）、D-050（評分表更新的相位與檢查）、D-132（分頁）、D-082 第 5 點（改派的旗標）、D-156、D-158（前兩批由變異測試補的範例）。
- **守不到的**：分頁只釘了「一頁兩筆的第二頁」這一個位移；多章節只有兩個章節的情形。

### Mapping

- `specs/review-case/examples.yaml`（新增 4、修改 1）、`specs/review-project/examples.yaml`（1）、`specs/sampling-batch/examples.yaml`（1）、`specs/score-sheet/examples.yaml`（7）
- 草稿 `docs/harness/102-mutation-testing-trial-draft.md` 7.4a（另由文件 PR 更新）

## D-160 — 輸出欄位的值要有成功的範例斷言：先列出、延後的登記不要求、先補有規則依據的 20 個

### Status

`accepted`（2026-12-13，負責人對 `docs/harness/104-output-field-value-assertions-draft.md` 第三節 V-1～V-6 裁決：「全部照建議」；看過起草內容的逐項盤點後：「同意建議，甲類另外立題」）

### Decision

1. **偵測器，先列出（V-1）**：`spec_lint` 檢查每支 use case 的輸出欄位表（含 `variants`，照 `output_types` 展開到最底層）的每個欄位，有沒有至少一個成功的範例斷言它的值。`spec-profile.yaml` 寫 `output_values: list`：只列出，不擋。剩下的補完之後改成 `required`（擋下），那是另一次修法。
2. **`save` 算斷言（V-2）**：存下來、而且變數在同一個範例裡有用到的欄位算。系統產生的識別碼寫不出固定的值，後面的步驟用得到就是驗到了。`only`、`absent` 不算（只管欄位在不在）；只斷言到上層（例如 `content: []`）不算斷言了底下的欄位。
3. **延後的行為與固定值登記為不要求（V-3）**：在欄位上寫 `unasserted: <理由>`，理由指到 `deferred_behaviors` 的條文。登記 15 個：抽選執行頁的 `ruleSummary`、`previewReady`、`executing`、`executeFailed`、`previewStats`、`postExecuteSummary`（D-086 第 10 點）；批次的 `failureReason`（D-086 第 1 點）、`retryOfBatchId`（第 2 點）、規則快照的 `samplingPolicy`（第 8 點），在型別與查詢各登記一次；`RetrySamplingBatch` 的 `batchId`（成功的情形到不了，D-156）；提交明細的 `attachmentRefsJson`（D-085 第 12 點）。登記了卻有範例斷言它，兩種模式都擋：行為做出來之後要把登記拿掉。
4. **先補有規則依據的（V-4）**：這次補 20 個斷言，都寫在既有的成功範例裡，沒有新增範例：
   - 匯出的摘要 `rereviewRate`、`overdueCases`、`overdueRate`（`RC-RPT-12`、`RC-DSH-08`、`RC-DSH-09`）。
   - 提交初審的 `caseId`、`status`（`RS-T-02`）；保存初審草稿的 `stage`；保存複審草稿的 `stage`、`totalScore`。
   - 批次匯出的 9 個欄位，值與同一個批次的詳情相同（`SB-EXP-01`）。
   - 批次列表的 `eligibleCount`、`excludedCount`（`SB-EXE-S8`）、`projectVersionNumber`（`SB-EXE-S9`）。
   - **沒有規則說它的值的欄位不補**：照程式現況寫斷言，等於把還沒決定的行為立法。作業頁脈絡的 `blocked`、案件詳情的 `owner`、批次的 `startedAt`、`finishedAt` 屬於這一類（9 個），要先立規則：另立題目清單第 28 題（負責人 2026-12-13）。兩個 `stage` 的斷言沒有明寫的規則，是照「初審的草稿是 INITIAL、複審的草稿是 REREVIEW」寫的，負責人看過盤點後同意留著。
5. **補上型別的宣告（V-5）**：`SubmissionRef`、`AnswerDetail`（`review-case`）、`ReviewProjectSummary`（`review-project`）、`PostExecuteSummary`（`sampling-batch`）、`ScoreSheetSummary`、`Section` 與它的題目 `SectionItem`（`score-sheet`），欄位取自各目錄的 `http.yaml`。`PreviewStats` 不宣告：契約寫的是 `'null'`（D-093），沒有任何來源說它有哪些欄位。作業頁的三種提交參照（`currentSubmission`、`editableSubmission`、`basedOnVersion`）共用一個 `SubmissionRef`；契約裡 `submittedAt` 在三者之間可不可以沒有值的差別，型別的宣告不表現，仍由 `http.yaml` 管。`SectionItem` 是這次取的名稱。
6. **一個成功的範例就夠（V-6）**：不要求每個角色、每種狀態各一個；角色的差異由 `visible_to` 與封閉的範例管（D-123、D-137）。
7. **不用改程式**：補的斷言全部是綠的。

### Relationship / Evidence

- **起因**：草稿 102 的 M-7。變異測試看到範例有讀到、卻沒有斷言值的輸出欄位；草稿 104 只讀規格做了盤點。
- **數字**（2026-12-13，`main` = `f87e8fc` 加上本次修法）：盤點是 331 個欄位裡 107 個沒有斷言（草稿 104 第 2.7 節）。登記 15 個、`save` 算 7 個之後 85 個；宣告型別之後原本看不到的欄位露出來，變成 110 個；補 20 個之後 `spec_lint` 列出 **90 個**。
- **實測**（2026-12-13，雲端容器，JDK 17）：`spec_lint` 通過；`harness-core/tests` 331 個全部通過（新增 18 個）；驗收範例 750 個全部通過。完整的後端測試沒有跑。
- **弄壞實驗**（2026-12-13，雲端容器）：把新補的斷言各挑一處改成錯的值（六處），對應的六個範例變紅，其他範例沒有變紅；還原後全綠。新的測試在還沒有改 `spec_lint` 時失敗（起初的 16 個裡 14 個；其餘 2 個是「沒有開關就不檢查」與「值不合法」）。PR 上自動審查指出兩處：別的目錄的 fixture 裡的 `save` 算錯目錄、沒有加引號的時間讓掃描中止；各補一個測試，修正前失敗、修正後通過，`spec_lint` 列出的 90 個沒有變。
- **是不是漏網**：沒有找到缺陷（補的斷言都與程式相符），不記漏網。
- **與既有裁決的關係**：D-133（斷言的欄位要在輸出欄位表）、D-148（輸出與 HTTP 契約一致）是反方向的檢查；D-123、D-137（封閉的範例）只管欄位在不在；D-086、D-085（延後的行為）。
- **守不到的**：「有一個範例斷言過」不等於每種情形都對；斷言的值寫得對不對靠人審；沒有輸出欄位表的 15 支 use case 不在範圍；`save` 的變數「有用到」只看同一個範例裡有沒有出現，不看用在哪裡；走 HTTP 的步驟的 `save` 不算。

### Mapping

- `harness-core/spec_lint.py`、`harness-core/tests/test_spec_lint.py`、`harness-core/README.md`
- `specs/spec-profile.yaml`、`specs/README.md`
- `specs/review-case/usecases.yaml`、`specs/review-project/usecases.yaml`、`specs/sampling-batch/usecases.yaml`、`specs/score-sheet/usecases.yaml`
- `specs/review-case/examples.yaml`（修改 4 個範例）、`specs/sampling-batch/examples.yaml`（修改 2 個範例）
- 草稿 `docs/harness/104-output-field-value-assertions-draft.md`；`docs/harness/25-topic-backlog.md`（第 28 題、未立題事項第 27 項）

## D-161 — 沒有規則說它的值的 9 個輸出欄位：`owner`、作業頁的 `blocked`、批次的開始與完成時間

### Status

`accepted`（2026-12-14，負責人對 `docs/harness/105-unruled-output-field-values-draft.md` 第三節 O-1、B-1、B-2、T-1～T-3：「同意建議」）

### Decision

1. **`owner`（O-1 選 A，RC-DTV-07）**：案件詳情的 `owner` 在操作者是本案**目前的**初審醫師（`reviewerId`）或目前的複審醫師（`rereviewerId`）時為 true，其他是 false（管理者、稽核都是 false）。不看案件狀態與投影：結案、取消後仍然是 true。這就是 UI-010 動作表的「僅本人」；前端用它決定案件詳情頁的模式。
2. **作業頁脈絡的 `blocked`（B-1 選 A，RC-DTC-04）**：`initialReviewContext`、`rereviewContext` 的 `blocked` 為 true，若且唯若該頁的 `pageMode` 是 `READONLY_BLOCKED`（也就是 `blockedReason` 有值）。
3. **分派作業頁的 `blocked`（B-2 選 A，RC-ACX-07）**：`GetCaseAssignmentContext` 的 `blocked` 用同一句規則。它的值原本就有範例斷言，只是沒有規則可指。
4. **批次的 `startedAt`（T-1 選 A）與 `COMPLETED` 批次的 `finishedAt`（T-2 選 A），SB-EXE-S11**：`startedAt` 是執行抽選那一刻的時間；整個執行在一個交易裡完成，`finishedAt` 與 `startedAt` 相同。之後有非同步的執行（題目清單第 1 題）再改。UI-007 範例資料裡兩個時間的差是示意，不改。
5. **寫在哪（T-3）**：時間的規則寫在 `ExecuteSampling`，詳情、匯出、列表的範例各補斷言。進行中的批次 `finishedAt` 是 null（D-121，HTTP 測試觀察）、`FAILED` 的批次（D-086 第 1 點延後）維持原本的作法。
6. **不用改程式**：補的斷言都與程式相符。

### Relationship / Evidence

- **起因**：D-160 第 4 點；題目清單第 28 題。
- **實測**（2026-12-14，`main` = `21e84adf`，Windows、JDK 17）：暫時加 10 個範例讀出實際值（草稿 105 第一節）。`blocked` 與 `pageMode` 在 6 種情形都一致；`owner` 對初審醫師、複審醫師（含結案後）是 true，管理者、稽核是 false；批次的兩個時間都是執行的那一刻（`2026-11-19T09:00:00Z`，推進一小時後的那一個是 `10:00:00Z`）。
- **更正草稿 105**：草稿第五節說「同時具備 `HOSPITAL_MANAGER` 與 `REVIEWER` 的醫師以管理者身分讀」沒有實測；這個情形讀不到案件詳情（RC-DET-01，範例 `rejects_case_detail_for_a_manager_who_is_also_a_reviewer`），不存在。以 `AUDITOR` 登入的目前複審醫師也讀不到（RC-DET-03）。所以規則不寫「與角色無關」。
- **對照權威文件（D-128）**：需求書 §9.4（只有「執行時間」）、`domain-model.md`、UI-010（僅本人）、UI-012、UI-013（blocked 模式）一致；UI-007 範例資料的時間差與程式不同，判為示意。
- **是不是漏網**：沒有找到缺陷（斷言都與程式相符），不記漏網。
- **與既有裁決的關係**：D-160（輸出欄位要有值的斷言）；D-088、D-148（`owner` 照程式登記、補進欄位表）；D-084（作業頁脈絡）；D-121（進行中的批次 `finishedAt` 是 null）；D-086（`FAILED` 延後）。
- **守不到的**：`owner` 對「以前被指派過、現在不是」的醫師：只寫過草稿的讀不到案件詳情，提交過、之後改派的情形沒有範例。`FAILED` 批次的時間（沒有行為會產生）。

### Mapping

- `specs/review-case/usecases.yaml`（RC-DTC-04、RC-DTV-07、RC-ACX-07；`owner` 欄位的註記）、`specs/review-case/examples.yaml`（修改 8 個範例）
- `specs/sampling-batch/usecases.yaml`（SB-EXE-S11）、`specs/sampling-batch/examples.yaml`（修改 3 個範例）
- 草稿 `docs/harness/105-unruled-output-field-values-draft.md`；`docs/harness/25-topic-backlog.md`（第 28 題）

## D-162 — 其餘輸出欄位的值：分批的作法，以及第 2 批（照抄別處的值、時間、分派候選人、作答分數）的 47 個

### Status

`accepted`（2026-12-14，負責人對 `docs/harness/106-remaining-output-field-values-draft.md` 第二節 W-1～W-7：「同意建議，可以開始」）

### Decision

1. **分批（W-1）**：草稿 106 的七類依序補，一批一張修法 PR：甲（已有規則，第 1 批，PR #420）→ 乙、丙、己、庚（本批）→ 丁（另寫草稿 107）→ 戊。
2. **專案名稱（W-2 選 A）**：批次列表、執行頁、分派頁、案件詳情的 `projectName` 是專案的名稱。專案發布後不能修改（RP-UPD-01），批次只能對 `ACTIVE`（已發布）的專案執行，所以「執行後改名」不會發生，現在的名稱就是執行時的名稱；不必另外記下。
3. **最後一次指派的時間（W-3，實測後）**：改派之後，案件詳情的 `assignedAt` 與分派頁的 `currentReviewer.assignedAt` 是改派的時間，不是第一次指派的（RC-RAS-S4）；複審醫師相同（RC-RRR-S5）。期限也是最後一次輸入的（RC-ACX-08）。
4. **照抄別處的值寫成「與 X 相同」（W-4 選 A）**：專案列表的每一筆與專案詳情相同（RP-LST-03）；評分表列表的 `status`、`versionNo` 與評分表詳情相同（SS-LST-03）；分派頁的案件來源與案件詳情相同（RC-ACX-08）；批次列表的專案版本與詳情的規則快照相同（SB-LST-06）；報表的 `closedAt` 與案件詳情相同（RC-RPT-16）。值本身的規則寫在決定它的地方：案件的專案、批次、病歷代碼在執行抽選時記下（SB-EXE-S12）。
5. **時間寫在決定它的命令上（比照 D-161）**：提交的 `createdAt`（RC-STI-S7、RC-STR-S6）、複審醫師的 `assignedAt` 與 `rereviewerDueAt`（RC-ARR-S4）、`closedAt`（RC-CLR-S5、RC-CWR-S4）、`cancelledAt`（RC-CAN-S4）；查詢的規則引用它們（RC-DTV-08、RC-SBV-04）。
6. **案件的評分表版本**：還沒開始初審是 null；開始初審時記下專案綁定的評分表版本（RC-STI-S7，與 RS-INV-05 一致）。
7. **專案版本的識別碼（SB-EXE-S13）**：專案版本沒有自己的識別碼；規則快照與批次列表的 `projectVersionId` 是專案 id 加上「-v」與版本號。照程式現況寫成規則，讓它的形式看得見；改成真正的識別碼要另外立題。
8. **分派候選人（RC-ACD-06）**：`displayName`、`displayLabel`、`role` 是人員目錄回傳的值。
9. **作答的 `derivedScore`（庚）**：RC-INV-08 已經寫了題目分數怎麼算，移到甲類，只補 RC-SBV-04 引用它。
10. **丁、戊與最後一步（W-5～W-7）**：丁類（作業頁脈絡的提交參照與分數、最新提交）照程式現況立規則，另寫草稿 107，逐一實測並對照 UI-012、UI-013；戊類稽核紀錄的 `id` 登記為不要求斷言，要放寬 D-160 第 3 點，戊類那一批一起修法；全部補完後把 `spec-profile.yaml` 的 `output_values` 改成 `required`。
11. **不用改程式**：補的斷言都與程式相符。

### Relationship / Evidence

- **起因**：D-160 第 1、4 點；未立題事項第 27 項；草稿 106。
- **實測**（2026-12-14，`main` = `05c1ad18`，Windows、JDK 17）：暫時加範例讀出實際值，每一步之間推進時鐘。改派初審醫師（10:00 指派、11:00 改派）後 `assignedAt` 是 11:00；複審醫師相同；結案、取消的時間各是那一刻，取消的案件 `closedAt` 是 null、報表的 `closedAt` 也是 null；提交的 `createdAt` 是開始的時間、`submittedAt` 是送出的時間；開始初審之前案件的 `scoreSheetVersionRef` 是 null；`projectVersionId` 是 `<projectId>-v1`；評分表列表兩個章節三個題目得到 2、3；候選人的三個欄位就是人員目錄回傳的值。
- **對照權威文件（D-128）**：api-spec §10.3 的分派頁範例（`currentReviewer.assignedAt`、`reviewerDueAt`、`rereviewerDueAt`，沒有複審醫師時是 null）一致；§8.5 評分表列表有 `sectionCount`、`itemCount`，範例的版本欄位叫 `version`，程式與規格的輸出表是 `versionNo`，以規格為準、不改；§3.4 只列出 `projectVersionId` 這個名稱，沒有寫形式；`domain-model.md` §5.4 只寫案件保存 `scoreSheetVersionRef`。需求書與頁面規格沒有寫改派後顯示哪一個指派時間。
- **是不是漏網**：沒有找到缺陷，不記漏網。
- **與既有裁決的關係**：D-160（輸出欄位要有值的斷言）；D-161（時間寫在命令上的作法）；D-082（改派）；D-085（計分與評分表版本）；D-153（人員目錄）；RP-UPD-01（發布後不能修改）。
- **守不到的**：分派頁目前醫師的名稱在人員目錄**找得到**時的值：範例設定不了 `findByUserId`（`model.yaml` 刻意只宣告 `findCandidates`，宣告之後每個讀分派頁的範例都要設定回傳值），由 `GetCaseAssignmentContextUseCaseTest` 驗證。重開後沿用草稿時 `createdAt` 不變，沒有範例。

### Mapping

- `specs/review-case/usecases.yaml`（RC-STI-S7、RC-STR-S6、RC-ARR-S4、RC-RAS-S4、RC-RRR-S5、RC-CLR-S5、RC-CWR-S4、RC-CAN-S4、RC-DTV-08、RC-SBV-04、RC-ACX-08、RC-ACD-06、RC-RVH-08、RC-RPT-16）、`specs/review-case/examples.yaml`（新增 9 個範例，修改 2 個）
- `specs/sampling-batch/usecases.yaml`（SB-EXE-S12、SB-EXE-S13、SB-CTX-06、SB-LST-06）、`specs/sampling-batch/examples.yaml`（修改 4 個範例）
- `specs/review-project/usecases.yaml`（RP-LST-03）、`specs/review-project/examples.yaml`（新增 1 個範例）
- `specs/score-sheet/usecases.yaml`（SS-LST-03）、`specs/score-sheet/examples.yaml`（新增 1 個範例）
- 草稿 `docs/harness/106-remaining-output-field-values-draft.md`（第四節）

## D-163 — 作業頁脈絡的提交參照與初審資料、案件最新的提交：值的規則，並把脈絡的型別拆成兩個

### Status

`accepted`（2026-12-14，負責人對 `docs/harness/107-work-context-values-draft.md` 第三節 P-1～P-4：「同意建議」）

### Decision

1. **型別（P-1 選 A）**：`usecases.yaml` 的 `ReviewPageContext` 拆成 `InitialReviewPageContext`、`RereviewPageContext`，欄位照 `http.yaml`（D-084）。初審脈絡沒有 `initialReviewerId`、`initialTotalScore`、`finalScore`（原本誤列）；兩個脈絡補上 `hasDraft`、`hasSubmittedBase`、`readonly`、`scoreSheetVersionId`，複審脈絡另補 `closedRevisionException`、`initialSubmissionId`、`initialSubmissionRevisionNo`、`initialReviewerName`、`initialSubmittedAt`。
2. **提交參照（RC-DTC-05）**：脈絡只看操作者自己的提交。`editableSubmission` 是自己的草稿，`basedOnVersion` 是自己的 `SUBMITTED` 提交，`currentSubmission` 有草稿時是草稿、否則是 `basedOnVersion`；管理者、稽核三個都是 null。
3. **衍生的旗標（RC-DTC-06）**：`hasDraft`、`hasSubmittedBase` 分別等於 `editableSubmission`、`basedOnVersion` 不是 null；`readonly` 與 `blocked` 相同；`scoreSheetVersionId` 是案件的 `scoreSheetVersionRef`；`closedRevisionException` 一律 false（D-032）；`initialReviewerName` 一律 null（D-093 第 4 點）。
4. **複審脈絡的初審資料（RC-DTC-07；P-3 選 A，照程式）**：取目前有效的初審提交（`SUBMITTED`，不限醫師）。還沒有時，`initialSubmissionId` 是案件的 `latestInitialSubmissionId`（可能是草稿）、`initialReviewerId` 是案件的 `reviewerId`、`initialTotalScore` 是案件的 `initialReviewScore`，版本與時間是 null。`finalScore` 與案件的 `finalScore` 相同。
5. **案件最新的提交（RC-DTV-09；P-2 選 A，照程式）**：`latestInitialSubmissionId`、`latestRereviewSubmissionId` 指向該階段最新的提交，包括草稿：開始時就指向草稿，修正後改指新提交，重開改派後指向新醫師的草稿。
6. **不用改程式**：補的斷言都與程式相符。

### Relationship / Evidence

- **起因**：草稿 106 丁類（D-162 第 10 點，W-5）。
- **實測**（2026-12-14，`main` = `05c1ad18`，Windows、JDK 17）：10 種情形讀出兩個脈絡與 `latest*SubmissionId` 的全部內容（草稿 107 第一節）。
- **對照權威文件（D-128）**：UI-012、UI-013 的各模式作答來源（草稿、上一版已提交、本人最近的 `currentSubmission`）與固定初審的目標 `basedOnVersion` 一致；UI-010 第 8.3、8.4 節與 api-spec §10.2 沒有說最新的提交包不包括草稿；`http.yaml` 的兩個脈絡形狀不同，規格的型別與它不一致（第 1 點更正）。
- **是不是漏網**：沒有找到缺陷，不記漏網。型別的錯是規格的錯，程式與 `http.yaml` 一致。
- **與既有裁決的關係**：D-084（作業頁脈絡）；D-032（結案後沒有例外修正）；D-033（盲審，RC-DTV-03）；D-093（`initialReviewerName`）；D-160、D-162。
- **守不到的**：同時具備 `REVIEWER`、`REREVIEWER` 的醫師讀自己案件時的參照；複審第 2 版之後的參照（程式與初審相同）。

### Mapping

- `specs/review-case/usecases.yaml`（型別 `InitialReviewPageContext`、`RereviewPageContext`；RC-DTC-05、RC-DTC-06、RC-DTC-07、RC-DTV-09）、`specs/review-case/examples.yaml`（新增 7 個範例）
- 草稿 `docs/harness/107-work-context-values-draft.md`、`docs/harness/106-remaining-output-field-values-draft.md`（第四節）

## D-164 — 稽核紀錄的所屬與操作者名稱、紀錄的 id 不要求斷言；輸出欄位的值改為擋下

### Status

`accepted`（2026-12-14。第 1、5 點是負責人對 `docs/harness/106-remaining-output-field-values-draft.md` W-6、W-7 的裁決「同意建議」；第 3 點是負責人 2026-12-14 對「範例怎麼驗 `actorUserName`」的選擇：「讓範例的操作者能寫名稱」）

### Decision

1. **紀錄的 `id` 不要求斷言（W-6 選 A，放寬 D-160 第 3 點）**：`unasserted` 原本只用於延後的行為與固定值；另外允許「系統產生、對外沒有意義、後續步驟也用不到的識別碼」。這次只登記 `AuditEntry.id`（稽核軌跡與案件生命週期共用）。之後要登記別的識別碼，同樣要寫明三個條件都成立。
2. **紀錄的所屬（RC-AUD-08、RC-LCY-07）**：`entityType`、`entityId` 是紀錄所屬的 aggregate 與它的識別碼（`ReviewCase` 是 caseId、`ReviewSubmission` 是 submissionId、`ReviewProject` 是 projectId、`SamplingBatch` 是 batchId、`ScoreSheetDefinition` 是 scoreSheetId）；`hospitalId` 是那個 aggregate 的院區。案件生命週期每一筆都是 `ReviewCase` 與輸入的 caseId。
3. **操作者名稱（RC-AUD-08）**：`actorUserId`、`actorUserName` 是執行那支 use case 的操作者在登入資訊裡的識別碼與名稱（登入權杖的 `user_id`、`user_name`）。範例要驗得出「寫的是名稱不是識別碼」，所以**執行器的操作者可以寫 `name`**：直接執行 use case 時當成操作者的名稱，走 HTTP 時放進登入權杖的 `user_name`；沒有寫時與 `user` 相同（原本的作法）。`spec-profile.yaml` 的 `actor_fields` 加上 `name`；`review-case` 的 `manager_h1`、`reviewer_h1` 寫了名稱。
4. **不用改程式**（產品程式）：補的斷言都與程式相符。改的是執行器（律法清冊的 `gate`）。
5. **改為擋下（W-7）**：`spec-profile.yaml` 的 `output_values` 從 `list` 改成 `required`。之後新增的輸出欄位沒有成功的範例斷言它的值、也沒有登記 `unasserted`，`spec_lint` 擋下。

### Relationship / Evidence

- **起因**：D-160 第 1 點；草稿 106 戊類（8 個）；W-6、W-7。至此草稿 106 的 81 個都處理完：甲 9 個（PR #420）、乙丙己庚 47 個（D-162）、丁 17 個（D-163，型別拆開後實際 27 個）、戊 8 個（本裁決，其中 `id` 2 個登記不要求）。
- **實測**（2026-12-14，`main` = `de4d286a`，Windows、JDK 17）：讀出案件、提交、專案、批次、評分表五種紀錄的全部欄位：`entityType`、`entityId` 是所屬的 aggregate 與它的 id，`hospitalId` 是 H-01；範例的執行器原本把 userId 當名稱傳入（`SpringUseCaseInvoker`、`SpringHttpInvoker`），所以 `actorUserName` 都等於 `actorUserId`。程式（`TzJwtParser`）從登入權杖的 `user_name` 取名稱。
- **弄壞實驗**：稽核紀錄寫入時把名稱寫成 userId、查詢時改掉 `entityType` 與 `entityId`：新範例 4 個都變紅（`entityType` 也牽動遮罩，另有 12 個既有範例變紅）；只把名稱寫成 userId：寫了名稱的 3 個範例變紅；執行器不傳名稱：同樣 3 個變紅。都已還原。
- **對照權威文件（D-128）**：`http.yaml` 與 api-spec 的稽核軌跡只列出欄位；D-134 立了 `entityType` 的列舉，D-144 補了 `actorUserName` 的欄位，都沒有寫值。
- **是不是漏網**：沒有找到缺陷，不記漏網。
- **與既有裁決的關係**：D-160（第 3 點放寬，第 1 點的 `required`）；D-134、D-144；D-064（`actor_fields` 由設定檔決定）。
- **守不到的**：登入權杖裡沒有 `user_name` 時的名稱（`TzJwtParser` 的行為）沒有範例；其他目錄的 fixture 的操作者沒有寫名稱。

### Mapping

- `specs/review-case/usecases.yaml`（RC-AUD-08、RC-LCY-07；`AuditEntry.id` 的 `unasserted`）、`specs/review-case/examples.yaml`（`manager_h1`、`reviewer_h1` 的名稱；新增 4 個範例）
- `specs/spec-profile.yaml`（`actor_fields.name`、`output_values: required`）、`specs/README.md`（操作者的 `name`）
- 執行器：`services/quality-inspection-service/src/test/java/.../acceptance/` 的 `SpringUseCaseInvoker`、`SpringHttpInvoker`、`HttpInvoker`、`ExampleRunner`
- 草稿 `docs/harness/106-remaining-output-field-values-draft.md`（第四節）；`docs/harness/25-topic-backlog.md`（未立題事項第 27 項）

## D-165 — 在真的 Oracle 上驗證 schema

### Status

`accepted`（2026-12-14，負責人對 `docs/harness/108-oracle-schema-check-draft.md` O-1～O-6 的裁決：「同意建議」）

### Decision

1. **資料庫（O-1）**：`gvenzl/oracle-free:23.26.4-slim-faststart`（Oracle Database 23 Free），固定標籤。不是正式環境的版本（19c 以上，D-045）；院內 19c 上實際執行 migration 仍是部署前的人工步驟。
2. **提供方式（O-2）**：GitHub Actions 的 service 容器與環境變數 `QI_ORACLE_URL`、`QI_ORACLE_USER`、`QI_ORACLE_PASSWORD`。測試只在 `QI_ORACLE_URL` 有值時執行；CI 的工作最後檢查測試結果檔存在、執行數大於 0、沒有跳過、沒有未通過。
3. **跑什麼（O-3）**：`OracleDatabaseSchemaTest`：Flyway 從空的 schema 套用全部 migration；Hibernate 以正式的 `Oracle12cDialect` 做 `validate`（不經過 `H2OracleCompatibleDialect`）；表名、欄名讀 Oracle 的資料字典（`USER_TABLES`、`USER_TAB_COLUMNS`）比對保留字；來回寫讀（長文字、布林與集合、identity 與外鍵、分頁）與 H2 共用抽象類別 `SchemaRoundTripTests`。`OracleSchemaMigrationTest` 改為繼承它，行為不變。
4. **時機（O-4）**：`backend-check` 新增工作 `oracle-schema`，只在 ubuntu，每個 PR 與 `main` 都跑、不設路徑篩選；設為必要檢查（GitHub 的分支保護設定，由負責人設定）。
5. **驅動（O-5）**：`testRuntimeOnly 'com.oracle.database.jdbc:ojdbc11'`，版本由 Spring Boot 的 BOM 管理。正式部署的驅動不在本裁決。
6. **清冊（O-6）**：`OracleDatabaseSchemaTest`、`SchemaRoundTripTests` 列為 `gate`。與 D-157 第 1 點不列 `OracleSchemaMigrationTest` 的理由不同：這兩支不列資料表；共用類別用到幾個 entity 的欄位，那些欄位改名時要修法。

### Relationship / Evidence

- **起因**：D-157 第 2 點；題目清單第 27 題。
- **實測**（2026-12-14，`main` = `de4d286a`，Windows、Docker Desktop、JDK 17）：容器約 30 秒可以連線。`OracleDatabaseSchemaTest` 7 個全過（V1～V10 套用，V9、V10 第一次在 Oracle 上跑）；`OracleSchemaMigrationTest` 7 個照舊全過。沒有設定 Oracle 時 `./gradlew check` 2328 個，只有這 7 個跳過。
- **弄壞實驗**（暫時加一支 V11，做完刪掉並重建 schema）：(a) 用保留字 `uid` 當欄名：Oracle 的 7 個都紅（migration 失敗），H2 的保留字檢查也紅；(b) 用 H2 接受、Oracle 不接受的 `ADD COLUMN`：Oracle 的 7 個都紅（`ORA-03050`），**H2 的 7 個照樣綠**——這是這次補上的。
- **對照權威文件（D-128）**：D-045 第 5、6 點（schema 由 Flyway 建、以 H2 的 Oracle 相容模式驗證，「無法取代在院內 19c 實際執行」）；本裁決不改變它，只多一層。
- **與既有裁決的關係**：D-045、D-157；D-125（`gate tests ran` 的作法）。
- **守不到的**：19c；院內的字元集、表空間、權限；正式部署的驅動與連線；業務行為仍然只在 H2 上測。映像的授權（Oracle 的免費使用條款）負責人裁決時同意照建議，沒有逐條讀過。CI 上的實際時間等這張 PR 的檢查結果。

### Mapping

- `.github/workflows/backend-check.yml`（`oracle-schema`）、`services/quality-inspection-service/build.gradle`（驅動）、`law/manifest.txt`（兩列）
- `services/quality-inspection-service/src/test/java/.../infrastructure/persistence/`：`OracleDatabaseSchemaTest`、`SchemaRoundTripTests`（新）、`OracleSchemaMigrationTest`（改為繼承），由先合併的建構 PR #426 加入；新的 gate 檔案要先在 `main` 才能列進清冊（`law_check` 的 P4 以 base 的清冊判斷）
- 草稿 `docs/harness/108-oracle-schema-check-draft.md`；`docs/harness/25-topic-backlog.md`（第 27 題）

## D-166 — 未處理的例外與框架的錯誤回應改成回應外殼

### Status

`accepted`（2026-12-14，負責人對 `docs/harness/109-unhandled-error-envelope-draft.md` U-1～U-4 的裁決：「都按建議裁決」）

### Decision

1. **未預期的例外（U-1 選 A）**：沒有被其他處理器接住的例外，回 500 與回應外殼，`error.code` 是 `INTERNAL_ERROR`，訊息固定，不帶例外的細節（訊息、類別、堆疊、SQL 錯誤）。`IllegalArgumentException`、`IllegalStateException` 的兩個處理器併進兜底，行為不變。記錄層級統一成 `ERROR`，帶堆疊。
2. **框架自己產生的錯誤（U-2 選 A）**：狀態碼不變，回應改成回應外殼。不存在的路徑 404 `NOT_FOUND`、方法不符 405 `METHOD_NOT_ALLOWED`、內容類型不符 415 `UNSUPPORTED_MEDIA_TYPE`；三個代碼列進 `http-common.yaml` 的 `transport_codes` 與 `api-spec.md` §4.1。
3. **寫進律法的方式（U-3 選 A）**：`http-common.yaml` 新增 `unexpected_error: { code: INTERNAL_ERROR, status: 500 }`，**不列進** `transport_codes`：契約範圍內不應觀察到它，範例不能寫它。`HttpContract` 載入時檢查它要有代碼與整數狀態碼、不可以同時列在 `transport_codes`；`HttpContractFilesTest` 檢查規格有寫它。
4. **怎麼測（U-4 選 A）**：建構 PR 加一支在真的伺服器（隨機埠）上跑的 HTTP 測試：讓 use case 丟出 `RuntimeException`、`NullPointerException`、資料庫例外，斷言 500、回應外殼、`unexpected_error` 的代碼、訊息固定、回應裡沒有例外的訊息；另外打不存在的路徑、錯的方法、錯的內容類型。代碼與狀態碼從 `http-common.yaml` 讀，不寫死。這支測試先不列進清冊。
5. **前端不用改**：它照回應外殼讀錯誤（`error.error?.error?.code`）。

### Relationship / Evidence

- **起因**：D-149 第 5 點；題目清單第 29 題（原「還沒有立題的事項」第 25 項）。
- **實測**（2026-12-14，草稿 109 第二節）：`RuntimeException`、NPE、`DataIntegrityViolationException`、`QueryTimeoutException` 與 404、405、415 都回 Spring Boot 預設的 `{timestamp,status,error,path}`；沒有洩漏例外訊息（`include-message` 預設 `never`），但不是回應外殼、沒有 `error.code`。
- **弄壞實驗（修法這一半）**：拿掉 `http-common.yaml` 的 `unexpected_error`，`HttpContractFilesTest` 變紅；`HttpContract` 的三個載入情形各有單元測試。已還原。
- **對照權威文件（D-128）**：`api-spec.md` §4.1 原本就有 `INTERNAL_ERROR`（500，未預期系統錯誤）與 `NOT_FOUND`（404）；`http-common.yaml` 原本的註解「INTERNAL_ERROR 刻意不列：契約範圍內不應觀察到它」保留，改成指向 `unexpected_error`。
- **是不是漏網**：`GlobalExceptionHandler` 是 `legislated`（依據 `specs/http-common.yaml`），但律法原本沒有寫未處理的例外要回什麼，不算違反律法；D-149 起草時已經登記。不記漏網。
- **與既有裁決的關係**：D-061（回應外殼、`transport_codes`）、D-023（401）、D-149 第 5 點。
- **守不到的**：閘道在服務前面產生的錯誤；回應已經開始寫出之後才發生的例外；哪些例外其實應該是 409 或 422（兜底只保證形狀）。

### Mapping

- `specs/http-common.yaml`（`transport_codes` 三列、`unexpected_error`）、`specs/README.md`（第七節）、`docs/03-contracts/api-spec.md`（§4.1）
- 執行器：`services/quality-inspection-service/src/test/java/.../acceptance/http/` 的 `HttpContract`、`HttpContractFilesTest`、`HttpContractEvaluatorTest`
- 建構：`GlobalExceptionHandler`、新的 HTTP 測試
- 草稿 `docs/harness/109-unhandled-error-envelope-draft.md`；`docs/harness/25-topic-backlog.md`（第 29 題）

## D-167 — 需求書列了、規格沒有的九項：逐項裁決

### Status

`accepted`（2026-12-14，負責人對 `docs/harness/110-requirements-nine-items-draft.md` R-0～R-9 的裁決：「都照建議裁決」，同日補充「R9 延後」）

### Decision

0. **文件怎麼記（R-0 選 A）**：需求書本文不改。逐項的裁決寫在這裡；`deferred_behaviors` 的那一列改寫成「延後（等什麼）」或「不屬於本系統」，仍留在同一個清單，不新增規格格式的鍵。
1. **病歷來源的兩種模式（R-1 選 A）**：屬於本系統（資料是外部的，怎麼接進來是本系統的配接器）。繼續延後，併進題目清單第 1 題（母體來源的介接）：兩種模式要不要都做、各自的規則，等母體來源定案。
2. **審查週期（R-2 選 A）**：屬於本系統。繼續延後，與排程抽選（D-086 第 7 點）一起做；做之前要先裁決週期的值域與它影響哪個行為。現在不加只記錄、沒有行為讀它的屬性。
3. **自動分派（R-3 選 A）**：
   - 初審：院區管理者手動分派已滿足需求書 §7.3 第 1 點（「系統**或**院方管理者」），自動分派不是現階段的需求。
   - 複審：屬於本系統，繼續延後，等醫師群與複審規則（`reviewerPoolPolicy`、`rereviewPolicy`）。需求書 §7.4 第 2 點現階段的意思是「案件進入複審後，由院區管理者指派」（RC-ARR）。
4. **母體依專案的病歷類型篩選（R-4 選 A）**：屬於本系統。繼續延後，併進題目清單第 1 題：母體回傳的類型不在專案範圍內時怎麼辦（濾掉並算進排除數，或整批失敗），與「抽選失敗怎麼記錄」「排除條件」一起裁決。
5. **科別主檔（R-5 選 A）**：不屬於本系統。科別的代碼、名稱、啟用狀態由外部（HIS）擁有；本系統不建表、不提供維護畫面，只引用科別代碼。需求書 §6 第 8 點的「由科別主檔選取」解讀為從外部的科別主檔取得選項；`excludedDepartments` 要做時，選項的來源另外裁決。
6. **院區主檔（R-6 選 A）**：不屬於本系統。院區的代碼、名稱、啟用狀態由外部擁有；本系統只保存登入脈絡給的院區代碼，不驗證存在與啟用。`hospitalId` 的 `external: true` 以本裁決為依據。畫面要顯示院區名稱時，名稱的來源另外裁決。
7. **系統管理員維護共用參數與主檔，管理院區、帳號、角色與權限（R-7 選 A）**：不屬於本系統。院區、帳號、角色與權限由外部的身分與存取系統管理（`context-map.md` §5.2），本系統只讀登入脈絡；主檔照第 5、6 點。跨專案的「共用參數」現階段沒有，出現時再立題。`his_staff_directory`（分派候選人的來源）在正式環境的資料由誰寫入、怎麼同步，列進題目清單「還沒有立題的事項」，由負責人決定要不要立題。
8. **同一院區可建立多個審查專案（R-8 選 A）**：現在立法。`review-project` 新增 RP-CRT-S6：同一院區可以有多個專案；建立時不檢查同院區既有的專案，名稱與既有的專案相同也可以建立，既有的專案不受影響。新增一個範例。不用改程式。
9. **複審醫師輸入的結論、案件的最終結論（R-9 選 C）**：繼續延後，**不裁決做或不做**。D-150 的登記維持。要做時先裁決：結論的值域（自由文字或列舉）、誰填、是否必填、`SYSTEM_ADMIN` 看不看得到、報表要不要帶。
10. 除第 8 點以外，規則、範例、HTTP 契約都不變；全部不用改程式。

### Relationship / Evidence

- **起因**：題目清單第 30 題；`docs/review/requirements-spec-reconciliation-2026-12-10.md` 第 3.1 節；D-150 第 2 點（留到重新考慮時逐項裁決）。
- **事實的來源**：草稿 110 第四節。九項都在 2026-12-14（`main` = `0bd439d`）重新對照了需求書原文、`specs/`、後端程式、migration、`context-map.md`；D-150 起草時第 4～8 項沒有核對。做法是讀檔與搜尋；`decision-log.md` 用關鍵字搜尋，沒有通讀。
- **第 8 點對照權威文件（D-128）**：需求書 §6 第 2 點明文允許。程式：`CreateReviewProjectUseCase.execute` 只檢查角色與院區；資料表 `review_project` 只有主鍵，沒有院區或名稱的唯一約束（V1、V3）；`domain/project`、`application/project` 搜尋不到重複檢查。D-117（用下拉選單選專案）、D-139（匯出加 `projectId`、專案清單依院區縮小）已經以同院區多個專案為前提。沒有找到不一致。名稱可以重複是照程式現況寫的，需求書沒有說名稱要不要唯一。
- **第 8 點的驗證與弄壞實驗**（2026-12-14，JDK 17，做完已還原）：`AcceptanceExamplesTest` 773 個測試、0 個失敗。弄壞一：建立專案時同院區已有專案就拒絕，4 個範例變紅——新的 `creates_a_second_project_in_the_same_hospital`，以及三個既有範例的準備步驟（`review-case` 的 `export_by_project_leaves_out_other_projects`、`system_admin_exports_by_project`，`review-project` 的 `rejects_bind_of_another_projects_score_sheet_version`）。弄壞二：同院區已有同名的專案就拒絕，只有新的範例變紅。
- **更正草稿 110**：草稿寫「沒有任何範例讓同一位操作者建立兩個專案」是錯的（掃描的腳本沒有算進 fixture 建立的專案）；弄壞一顯示既有三個範例在準備步驟裡已經間接守著「同院區可以有第二個專案」。原本沒有範例守著的是同名可以建立，以及沒有規則寫明。草稿已更正。
- **是不是漏網**：不是缺陷；程式的行為與需求書一致，只是律法沒有寫。不記漏網。
- **與既有裁決的關係**：D-150（登記延後；本裁決逐項回答它留下的問題）、D-146（同類的延後登記）、D-086 第 5～7 點（替身的母體、比例與排除、排程抽選）、D-084 第 9 點（移除 `finalConclusion`；第 9 點沒有改變它）、D-042（院區判斷）、D-143 第 5 點（`AUDITOR` 的院區）。
- **守不到的**：「不屬於本系統」是文字上的裁決，沒有閘門檢查外部系統真的提供了院區名稱、科別清單、帳號；`deferred_behaviors` 與需求書是否一致沒有辦法機械地檢查（D-150）；第 1、4 點併進第 1 題之後，在母體來源定案之前，用真的病歷抽選的行為仍然沒有律法。

### Mapping

- `specs/review-project/model.yaml`（`hospitalId` 的註解、`deferred_behaviors`）、`specs/review-project/usecases.yaml`（RP-CRT-S6）、`specs/review-project/examples.yaml`（`creates_a_second_project_in_the_same_hospital`）
- `specs/sampling-batch/model.yaml`、`specs/review-case/model.yaml`（`deferred_behaviors`）
- 草稿 `docs/harness/110-requirements-nine-items-draft.md`；`docs/harness/25-topic-backlog.md`（第 1 題、第 30 題、「還沒有立題的事項」第 28 項）

## D-168 — 路由權限的頁面行為規格（前端頁面全面寫 spec 的第一個範圍）

### Status

`accepted`（2026-12-14，負責人對 `docs/harness/111-route-access-spec-draft.md` P-1～P-8 的裁決：「都照建議裁決」）

### Decision

點號對應草稿的題號（第 n 點是 P-n）。

1. **立法的檔案（P-1 選 A）**：路由設定四個（`app-routing.module.ts`、`cases-routing.module.ts`、`reports-routing.module.ts`、`sampling-routing.module.ts`）與 `role.guard.ts`、`scope.guard.ts`，共 6 個，在規格與執行器都進 `main` 之後改 `legislated`。`projection.guard.ts`、`access-control.service.ts`、`access-control.model.ts` 維持 `grandfathered`。
2. **格式（P-2 選 A）**：沿用 `kind: ui-rules`，新的一份 `specs-ui/route-access/rules.yaml`；一列是一種登入脈絡進一條路由，結果是放行或導到 `/forbidden`。登入脈絡九種：未解析、五個單一角色、`HOSPITAL_MANAGER` 沒有院區、`HOSPITAL_MANAGER` 加 `SYSTEM_ADMIN`、`REVIEWER` 加 `REREVIEWER`。轉換腳本不用改。角色別名不放進這一份。
3. **UI-012、UI-013 的路由（P-3 選 A）**：照頁面規格。`/cases/:caseId/initial-review` 要持有 `REVIEWER`，`/cases/:caseId/rereview` 要持有 `REREVIEWER`；多角色看聯集。是不是本案的醫師、案件狀態對不對，仍然由後端的作業情境決定，路由不查。建構時要查有沒有畫面上的連結把其他角色帶進作業頁，有的話回報。
4. **UI-009、UI-010、UI-014 的路由（P-4 選 B）**：照程式現況立法。`/cases`、`/cases/:caseId`、`/cases/:caseId/revisions` 不檢查，未解析的登入脈絡也放行；能不能讀由後端決定。`ui-page-inventory.md` 的 UI-014 補上 `SYSTEM_ADMIN`（metadata）。
5. **`requiresHospitalScope`（P-5 選 A）**：讓它有作用。UI-006（`/sampling/:projectId`）、UI-011（`/cases/:caseId/assign`）在登入脈絡沒有院區時導到 `/forbidden`。路由上與頁面政策重複的 `roles` 留著；規格只立結果，不規定寫法。
6. **`ProjectionGuard`（P-6 選 A）**：不動。留在路由上、維持 `grandfathered`、規格不寫它。
7. **多角色（P-7 選 A）**：照程式現況立法，但起草規格前先查後端，前後端不一致時回報、不直接立法。**查的結果（2026-12-14）不一致**：前端把同時持有 `HOSPITAL_MANAGER` 與 `SYSTEM_ADMIN` 的人擋在 UI-006、UI-011 之外；後端這兩頁的查詢與動作（`GetSamplingExecuteContext`、`ExecuteSampling`、`GetCaseAssignmentContext`、分派與改派）只檢查持有 `HOSPITAL_MANAGER`（`ActorContext.requireRole`；SB-G-01、RC-G-01 是「不具備任何一個角色」才拒絕），這種人後端會放行。負責人 2026-12-14 回報後裁決：**放行，照後端**。同時持有 `HOSPITAL_MANAGER` 與 `SYSTEM_ADMIN` 的人進得了 UI-006、UI-011（仍然要有院區，第 5 點）；所有路由都看角色的聯集。規格照這個寫；建構 PR 改前端的頁面政策（`access-control.model.ts` 的 `UI_006_SAMPLING_EXECUTE`、`UI_011_CASE_ASSIGNMENT` 不再要求 `FULL` 投影；這個檔案是 `grandfathered`，照 D-060 第 4 點由本點同意在暫准範圍內修改），改之前要查這兩個頁面政策還被哪裡用到，有別的影響時回報。這種人進去之後頁面裡看到什麼不在這一份。
8. **PR 的順序（P-8 選 A）**：`frontends/quality-inspection-frontend/src/app/contract/ui-rules.generated.ts` 列進 `law/manifest.txt`（類別 `spec`），之後跟著 `specs-ui/` 在修法 PR 裡一起改。順序：①本修法（本裁決、清冊）→ ②修法（`specs-ui/route-access/rules.yaml` 與重新產生的檔案）→ ③建構（執行器、第 3 與第 5 點的程式修改、弄壞實驗）→ ④修法（6 個檔案改 `legislated`、執行器列為閘門）。執行器要檢查路由設定裡的每一條路由都出現在規格。

### Relationship / Evidence

- **起因**：題目清單第 22 題（D-141 第 7 點）；負責人 2026-12-14 決定從路由權限開始。
- **實測**（2026-12-14，`main` = `144420f`，草稿 111 第二節）：暫時的 Karma 測試拿真的路由設定與守衛，對 12 種登入脈絡 × 10 條路由逐一執行（ChromeHeadless，1 個測試通過），做完已刪除。沒有經過 Angular Router 的實際導航，沒有跑 E2E。
- **對照權威文件（D-128）**：草稿 111 第三節 F-1～F-8，以及第 3.1 節對 `permission-matrix.md` §4、§7、§9 的逐頁對照。第 3.1 節是裁決之後才補的（起草時漏了 `AGENTS.md` §5.0.2 指定的這份文件，由 #432 的自動審查指出）：單一角色的十頁都與實測或本裁決一致；矩陣對 UI-006、UI-011 的 `SYSTEM_ADMIN` 是 N（§9 第 1 項「目前採 N」），沒有寫多角色怎麼合成。第 7 點裁決放行的是同時持有 `HOSPITAL_MANAGER` 的人，只持有 `SYSTEM_ADMIN` 的人仍然進不了；負責人裁決第 7 點時沒有看到矩陣的這一列；回報之後，負責人同日確認：**維持放行**。第 3、5 點是照文件改程式；第 4、6 點是照程式現況立法並改文件；第 7 點查到前後端不一致，負責人裁決照後端。
- **是不是漏網**：這 7 個檔案是 `grandfathered`（D-141），當時沒有立法，不記漏網。
- **第 4 點沒有驗證的前提**：守衛只取登入脈絡的第一個值；外殼晚送登入脈絡時，加條件可能把合法的使用者從 `/cases` 導到 `/forbidden`。這個時序沒有實測，是選 B 的理由之一。第 3 點也有同樣的風險（直接打作業頁的網址時）。
- **與既有裁決的關係**：D-141（前端納入問題側；本裁決是它第 7 點的擴大）、D-151（執行頁面行為範例的測試列為閘門）、D-094 第 7 點（多角色讀案件內容一律拒絕；不涵蓋抽選執行與分派）、D-097。
- **守不到的**：範例執行的是守衛與路由設定，不是瀏覽器裡的導航（路由的順序、延遲載入、登入脈絡的時序）；路由放行之後頁面裡看得到什麼；沒有列在範例的角色組合。

- **修法 PR 2**（2026-12-14，#432 之後）：加入 `specs-ui/route-access/rules.yaml`（規則 ROUTE-01～07，範例 90 列：10 條路由 × 9 種登入脈絡）與重新產生的 `ui-rules.generated.ts`。在建構 PR 之前沒有被執行。其中 18 列寫的是裁決要的行為、程式還沒有做到：UI-006、UI-011 各 2 列（`HOSPITAL_MANAGER` 沒有院區要擋下；`HOSPITAL_MANAGER` 加 `SYSTEM_ADMIN` 要放行），UI-012、UI-013 各 7 列（沒有對應角色的要擋下）。其餘 72 列與 2026-12-14 的實測相同。
- **建構 PR**（2026-12-14，#434）：執行器 `src/app/guards/route-access.ui-rules.spec.ts` 逐列執行 90 列，並檢查每一條有守衛的路由都出現在規格、規格裡的每一條路由都存在。程式修改：`scope.guard.ts`（`requiresHospitalScope` 與 `accessPage` 並存時兩個都要成立）、`access-control.model.ts`（UI-006、UI-011 不要求 FULL 投影）、`cases-routing.module.ts`（UI-012 要求 `REVIEWER`、UI-013 要求 `REREVIEWER`）。執行器對上未修改的程式是 18 條紅，修改後前端單元測試 563 個通過。弄壞實驗四個都變紅：拿掉 UI-012 的角色（第 46～48、50～53 列）、拿掉 `requiresHospitalScope` 檢查（第 12、39 列）、加回 FULL 投影（第 17、44 列）、加一條規格沒有的路由（對照那一條）。負責人 2026-12-14 指示 standalone 模式的模擬身分可以切換：網址帶 `?standaloneActor=<角色[,角色]>`，啟動時讀一次，不認得的值維持院區管理者；整合模式不受影響。`wave5-routes` 的三條 E2E 進工作頁時帶對應身分。
- **修法 PR 3**（2026-12-14，#434 之後）：4 個路由設定與 `role.guard.ts`、`scope.guard.ts` 改 `legislated`，指向 `specs-ui/route-access/`；執行器列為閘門；`ui-page-inventory.md` 的 UI-014 補上 `SYSTEM_ADMIN`（僅 metadata，第 4 點）。`projection.guard.ts`、`access-control.service.ts`、`access-control.model.ts` 維持暫准（第 1 點）。

### Mapping

- 本修法：`law/manifest.txt`；草稿 `docs/harness/111-route-access-spec-draft.md`；`docs/harness/25-topic-backlog.md`（第 22 題）
- 之後：`specs-ui/route-access/rules.yaml`、`ui-rules.generated.ts`（修法 ②）；`cases-routing.module.ts`、`scope.guard.ts`、`access-control.model.ts`、執行器（建構 ③）；`law/coverage.txt`、`law/manifest.txt`、`docs/05-ui/ui-page-inventory.md`（修法 ④）

## D-169 — UI-007 每一列按鈕的頁面行為規格（前端頁面全面寫 spec 的第二個範圍）

### Status

`accepted`（2026-12-14，負責人對 `docs/harness/112-batch-row-actions-spec-draft.md` P-1～P-9 的裁決：「都照建議裁決」）

### Decision

點號對應草稿的題號（第 n 點是 P-n）。

1. **立法的檔案（P-1 選 A）**：只立法 `features/sampling/batch-list/components/batch-row-actions/batch-row-actions.component.ts`，在規格與執行器都進 `main` 之後列進 `law/coverage.txt`（`legislated`，指向 `specs-ui/batch-list/`）。`has-permission.directive.ts`、`can-access.directive.ts`、`access-control.model.ts` 維持 `grandfathered`。
2. **格式（P-2 選 A）**：`specs-ui/batch-list/rules.yaml`，沿用 `kind: ui-rules`。欄位 `[roles, status, detail, view_cases, retry]`；29 列（9 種登入脈絡 × `COMPLETED`、`FAILED`、`STARTED`，加 `HOSPITAL_MANAGER` 配 `COLLECTING_CANDIDATES`、`SAMPLING`）。不列院區。
3. **`SYSTEM_ADMIN` 的「查看案件」（P-3 選 A）**：顯示，照頁面規格 §5.5、§6.2。建構時改程式（`SYSTEM_ADMIN` 取得 `VIEW_SAMPLING_BATCH_CASES`）與現有的單元測試，並確認頁面摘要的字不受影響。
4. **「重跑」的條件（P-4 選 A）**：持有 `HOSPITAL_MANAGER`，而且批次是 `FAILED`。不看院區（後端 SB-LST-01、SB-G-05 負責）。元件只看 `status`，不再看前端自己算的 `canRetry`；`sampling.service.ts` 的 `canRetry` 欄位這次不處理。真的後端現在做不出 `FAILED`（D-086 第 1 點），範例用假資料執行。
5. **「查看案件」不看批次狀態（P-5 選 A）**：五種狀態都顯示，照程式。頁面規格 §6.2、§6.3 補一句。
6. **「查看詳情」（P-6 選 A）**：永遠顯示、永遠停用。範例只斷言存在與停用，不斷言字；字裡的 `Deferred` 不在本裁決。
7. **走不到的登入脈絡（P-7 選 A）**：還沒有登入脈絡、`REVIEWER`、`REREVIEWER` 列進範例，當成元件自己的防線。
8. **多角色（P-8 選 A）**：取聯集，照 D-168 第 7 點與後端。同時持有 `HOSPITAL_MANAGER` 與 `SYSTEM_ADMIN` 的人有「查看案件」與「重跑」。
9. **PR 的順序（P-9 選 A）**：①本修法（本裁決、`specs-ui/batch-list/rules.yaml`、重新產生的 `ui-rules.generated.ts`、頁面規格的補充）→ ②建構（執行器、三個按鈕加 `data-testid`、第 3 與第 4 點的程式修改、改現有的單元測試、弄壞實驗）→ ③修法（`law/coverage.txt` 新增這個元件、執行器列進 `law/manifest.txt`）。

### Relationship / Evidence

- **起因**：題目清單第 22 題（D-141 第 7 點）；負責人 2026-12-14 指定第二個範圍是 UI-007 每一列的按鈕。
- **實測**（2026-12-14，`main` = `71d44874`，草稿 112 第二節）：暫時的 Karma 測試用真的 `ActorContextService`、真的權限指令與真的元件，對 12 種登入脈絡 × 7 種批次狀態畫出元件（ChromeHeadless，1 個測試通過），做完已刪除。沒有在瀏覽器裡點按鈕，沒有對執行中的後端驗證，沒有跑 E2E。
- **對照權威文件（D-128）**：草稿 112 第三節 F-1～F-8，對照頁面規格 UI-007、`permission-matrix.md` §4（UI-007、UI-009）與 §6（retrySamplingBatch）、後端規格 `specs/sampling-batch/`、`specs/review-case/usecases.yaml`（RC-LST-03、RC-LST-04）、`RetrySamplingBatchUseCase.java`。
- **這份規格在建構之前沒有被執行**。29 列裡 3 列是裁決要的行為、程式還沒有做到：只持有 `SYSTEM_ADMIN` 的三列「查看案件」要顯示（第 3 點）。其餘 26 列與 2026-12-14 的實測相同（實測的 `FAILED` 是配 `canRetry = true`，也就是前端實際會產生的組合）。
- **是不是漏網**：這個元件不在 `law/coverage.txt`，當時沒有立法，不記漏網。
- **與既有裁決的關係**：D-141、D-151、D-168（第 7 點的多角色、第 8 點的產生檔）、D-086（做不出 `FAILED`）、D-100（`SYSTEM_ADMIN` 的案件列表）。
- **守不到的**：範例畫的是元件，不是整頁；按下「查看案件」導到哪裡、帶什麼參數寫在頁面元件；按下「重跑」之後的確認視窗與後端呼叫；`ROLE_PERMISSION_MAP` 對其他頁面的影響；「重跑」那幾列只對假資料成立。

- **建構 PR**（2026-12-14，#437）：執行器 `batch-row-actions.ui-rules.spec.ts` 逐列執行 29 列，用真的登入脈絡服務、權限指令與角色權限表；三個按鈕加 `data-testid`。程式修改：`access-control.model.ts`（`SYSTEM_ADMIN` 取得 `VIEW_SAMPLING_BATCH_CASES`）、`batch-row-actions.component.ts`（「重跑」只看 `status`）。執行器對上未修改的行為是 6 條紅（`SYSTEM_ADMIN` 3 列；執行器固定給 `canRetry = false`，所以持有 `HOSPITAL_MANAGER`、批次 `FAILED` 的 3 列也紅），修改後前端單元測試 593 個通過、Playwright 22 個通過。弄壞實驗五個都變紅：拿掉 `SYSTEM_ADMIN` 的權限（第 12～14 列）、「重跑」改回看 `canRetry`（第 5、22、28 列）、「查看詳情」不停用（29 列）、給 `AUDITOR` 重跑權限（第 10、25 列）、「重跑」不看狀態（8 列）。
- **修法 PR 2**（2026-12-14，#437 之後）：`batch-row-actions.component.ts` 列進 `law/coverage.txt`（`legislated`，指向 `specs-ui/batch-list/`）；執行器列為閘門。

### Mapping

- 本修法：`specs-ui/batch-list/rules.yaml`、`ui-rules.generated.ts`、`specs-ui/README.md`、`docs/05-ui/ui-page-spec-ui007抽選批次列表頁.md`（§6.2、§6.3）；草稿 `docs/harness/112-batch-row-actions-spec-draft.md`；`docs/harness/25-topic-backlog.md`（第 22 題）
- 之後：`batch-row-actions.component.ts`、`access-control.model.ts`、執行器（建構 ②）；`law/coverage.txt`、`law/manifest.txt`（修法 ③）

## D-170 — UI-007 頁面其餘部分的頁面行為規格（前端頁面全面寫 spec 的第三個範圍）

### Status

`accepted`（2026-12-14，負責人對 `docs/harness/113-batch-list-page-spec-draft.md` P-1～P-10 的裁決：「都照建議裁決」）

### Decision

點號對應草稿的題號（第 n 點是 P-n）。

1. **立法的檔案（P-1 選 A）**：`sampling-batch-list-page.component.ts`、`batch-table.component.ts`、`batch-filter-bar.component.ts` 三個，在規格與執行器都進 `main` 之後列進 `law/coverage.txt`（`legislated`，指向 `specs-ui/batch-list-page/`）。`batch-status-tab`、`retry-confirm-modal` 不列。
2. **不先抽函式（P-2 選 A）**：修訂 D-141 第 3 點在這一頁的做法。執行器畫整頁：真的登入脈絡服務、權限服務、頁面元件與子元件，只有 `SamplingService` 與 `Router` 是假的。其他頁面到時各自評估。
3. **`SYSTEM_ADMIN` 的件數（P-3 選 A）**：顯示，照頁面規格 §5.4、D-123 與後端的 `visible_to`。提示的字拿掉「統計數值維持遮罩」；範例只斷言提示在不在。
4. **多角色（P-4 選 A）**：整頁用同一個算法取聯集。metadata 視角是「持有 `SYSTEM_ADMIN`，而且沒有 `HOSPITAL_MANAGER`、`AUDITOR`」。同時持有 `HOSPITAL_MANAGER` 的人看到的與 `HOSPITAL_MANAGER` 相同；同時持有 `AUDITOR` 的人與 `AUDITOR` 相同。
5. **`SYSTEM_ADMIN` 的頁籤（P-5 選 A）**：照頁面規格 §5.2 與程式：只有「全部批次」「失敗」。
6. **網址的 `tab`（P-6 選 A）**：不在登入者頁籤裡的值當成「全部批次」：不篩選、不顯示狀態的篩選標籤、選中的是「全部批次」。
7. **「查看案件」導到哪裡（P-7 選 A）**：導到 `/cases`，查詢參數 `batchId` 是那一列的批次。執行器按真的按鈕檢查。
8. **不屬於權限與可見性的缺陷（P-8 選 A）**：不放進這份規格。草稿 113 的 F-5（批次代碼的篩選沒有作用）、F-6（沒有分頁）、F-7（摘要卡只算目前這一頁）、F-10（重跑失敗沒有處理）各列進題目清單「還沒有立題的事項」；F-8、F-9、F-11 合成一項。
9. **走不到的登入脈絡（P-9 選 A）**：不列。與 D-169 第 7 點不同：整頁要先決定這些人應該看到什麼，而他們進不了這條路由（ROUTE-03）。
10. **格式與 PR 的順序（P-10 選 A）**：`specs-ui/batch-list-page/rules.yaml`，欄位 `[roles, url_tab, summary, notice, tabs, active_tab, query_status, retry_card, scope_hint, counts]`。①本修法（本裁決、規格、重新產生的 `ui-rules.generated.ts`、頁面規格的補充）→ ②建構（執行器、第 3、4、6 點的程式修改、改現有測試、弄壞實驗）→ ③修法（三個檔案列為 `legislated`、執行器列為閘門）。

### Relationship / Evidence

- **起因**：題目清單第 22 題（D-141 第 7 點）；負責人 2026-12-14 指定第三個範圍是 UI-007 頁面其餘部分。
- **實測**（2026-12-14，`main` = `3142e560`，草稿 113 第二節）：暫時的 Karma 測試畫整頁，9 種登入脈絡、4 種網址參數、3 個操作（ChromeHeadless，1 個測試通過），做完已刪除。沒有在瀏覽器裡操作，沒有對執行中的後端驗證，沒有跑 E2E。
- **對照權威文件（D-128）**：草稿 113 第三節，對照頁面規格 UI-007、`permission-matrix.md` §4（UI-007）與 §5.1 的補充（D-123）、後端 `ListSamplingBatches`（`usecases.yaml` 的輸入與 `visible_to`、`http.yaml`、controller 的查詢參數）。
- **這份規格在建構之前沒有被執行**。13 列裡 7 列是裁決要的行為、程式還沒有做到：只持有 `SYSTEM_ADMIN` 的 3 列（件數，第 3 點；其中 1 列還有網址的 `tab`，第 6 點）、`HOSPITAL_MANAGER` 加 `SYSTEM_ADMIN` 與 `AUDITOR` 加 `SYSTEM_ADMIN` 各 1 列（第 4 點）、`AUDITOR` 開 `RETRYABLE` 與 `HOSPITAL_MANAGER` 開不認得的值各 1 列（第 6 點）。其餘 6 列與 2026-12-14 的實測相同。
- **是不是漏網**：三個檔案都不在 `law/coverage.txt`，當時沒有立法，不記漏網。第 8 點的缺陷也一樣。
- **第 8 點沒有驗證的事**：「後端不認得 `batchId`」是讀 controller 與規格得到的，沒有實際送請求。
- **與既有裁決的關係**：D-141（第 3 點在這一頁被修訂）、D-151、D-168（第 7 點）、D-169（第 7、8 點）、D-123（批次的筆數不是案件的內容）。
- **守不到的**：執行器裡的 `SamplingService` 是假的；後端對同時持有 `HOSPITAL_MANAGER` 與 `SYSTEM_ADMIN` 的人回哪些院區的批次沒有查；重跑的確認視窗與後端呼叫；第 8 點的缺陷在立題之前沒有範例守著；`ROLE_PERMISSION_MAP` 仍是暫准。

- **建構 PR**（2026-12-14，#440）：執行器 `sampling-batch-list-page.ui-rules.spec.ts` 逐列執行 13 列，畫整頁；另有一個固定的測試檢查「查看案件」導到 `/cases?batchId=`。頁面、頁籤、篩選列加 `data-testid`。程式修改：`access-control.model.ts`（`SYSTEM_ADMIN` 取得 `VIEW_SAMPLING_BATCH_METRICS`）、頁面元件（metadata 視角的算法、網址的 `tab`）、頁面樣板（提示的字）、`batch-table`（沒有權限時的字）。件數欄的判斷留在 `batch-table`，看 `VIEW_SAMPLING_BATCH_METRICS`。執行器對上未修改的行為是 7 條紅，與修法 PR 預告的 7 列相同；修改後前端單元測試 608 個通過、Playwright 22 個通過。弄壞實驗六個都變紅：metadata 視角改回舊算法（第 4、5 列）、網址的 `tab` 不檢查（第 11～13 列）、拿掉 `SYSTEM_ADMIN` 的件數權限（第 3、10、12 列）、「查看案件」的查詢參數改名（導頁那一條）、頁面沒有把 metadata 視角交給篩選列（第 3、10、12 列）、「可重跑批次」摘要卡給所有人。
- **修法 PR 2**（2026-12-14，#440 之後）：三個元件列進 `law/coverage.txt`（`legislated`，指向 `specs-ui/batch-list-page/`）；執行器列為閘門。

### Mapping

- 本修法：`specs-ui/batch-list-page/rules.yaml`、`ui-rules.generated.ts`、`specs-ui/README.md`、`docs/05-ui/ui-page-spec-ui007抽選批次列表頁.md`（§5.2、§5.4）；草稿 `docs/harness/113-batch-list-page-spec-draft.md`；`docs/harness/25-topic-backlog.md`（第 22 題、還沒有立題的事項第 29～33 項）
- 之後：三個元件、執行器（建構 ②）；`law/coverage.txt`、`law/manifest.txt`（修法 ③）

## D-171 — UI-009 頁面其餘部分的頁面行為規格（前端頁面全面寫 spec 的第四個範圍）

### Status

`accepted`（2026-12-14，負責人對 `docs/harness/114-case-list-page-spec-draft.md` P-1～P-10 的裁決：「都照建議裁決」）

### Decision

點號對應草稿的題號（第 n 點是 P-n）。

1. **立法的檔案（P-1 選 A）**：`case-list-page.component.ts`、`case-work-queue-table.component.ts` 兩個，在規格與執行器都進 `main` 之後列進 `law/coverage.txt`（`legislated`，指向 `specs-ui/case-list-page/`）。`case-work-queue-filter-bar` 沒有判斷，不列。
2. **不先抽函式（P-2 選 A）**：與 D-170 第 2 點相同。執行器畫整頁：真的登入脈絡服務、頁面元件與子元件，只有 `CasesService`、`ReviewProjectsService`、`Router` 是假的。假的回應由範例的 `response` 欄決定。
3. **metadata 視角怎麼判定（P-3 選 A）**：回應是 `METADATA_ONLY`，或登入者持有 `SYSTEM_ADMIN`，任何一個成立就是。沒有案件時 `SYSTEM_ADMIN` 也看得到提示與「唯讀（metadata-only）」的標示。
4. **多角色（P-4 選 A）**：照後端（RC-LST-03）：持有 `SYSTEM_ADMIN` 就是 metadata 視角，不管還有什麼角色。「我管理的專案」給持有 `HOSPITAL_MANAGER` 而且沒有 `SYSTEM_ADMIN` 的人；「我的佇列」給持有醫師角色的人，含同時持有 `SYSTEM_ADMIN` 的。**已知的結果**：同時持有 `HOSPITAL_MANAGER` 與 `SYSTEM_ADMIN` 的人在列表上沒有「指派」（UI009-ROW-05），從列表走不到案件分派頁，雖然他進得了那一頁（D-168 第 7 點）。這與 UI-007 取聯集（D-170 第 4 點）不同，因為兩個端點的後端規則不同。
5. **預設頁籤（P-5 選 A）**：照現況：持有 `SYSTEM_ADMIN` 是「所有案件」；否則持有 `HOSPITAL_MANAGER` 是「我管理的專案」（預設狀態待分派）；否則持有醫師角色是「我的佇列」；其他是「所有案件」。同時是管理者與醫師的人預設「我管理的專案」。
6. **網址的 `tab`（P-6 選 A）**：登入者看不到的頁籤、不認得的值，都改用預設頁籤，網址的狀態不沿用。頁面規格 §4.2.1 第 6 點從「我管理的專案」擴大到三個頁籤。
7. **稽核的標示（P-7 選 A）**：視角的標示有四種：metadata 視角「唯讀（metadata-only）」；否則持有 `HOSPITAL_MANAGER`「管理者視角」；否則持有醫師角色「審查佇列」；其他（就是稽核）「查詢視角」。範例斷言標示的字。頁面規格 §4.1 的五種次標題留作之後的方向。
8. **走不到的登入脈絡（P-8 選 A）**：沒有解析的登入脈絡不列，與 D-170 第 9 點相同。
9. **不屬於權限與可見性的缺陷（P-9 選 A）**：不放進這份規格。草稿 114 的 F-8（沒有分頁）、F-9（查詢失敗沒有處理）各列進題目清單「還沒有立題的事項」；F-7、F-10 合成一項「UI-009 的整理」。
10. **格式與 PR 的順序（P-10 選 A）**：`specs-ui/case-list-page/rules.yaml`，欄位 `[roles, response, url_tab, tabs, active_tab, query, project_filter, created_filter, notice, mode, content_columns]`。①本修法（本裁決、規格、重新產生的 `ui-rules.generated.ts`、頁面規格 §4.2.1 的補充、題目清單）→ ②建構（執行器、第 3、6、7 點的程式修改、改現有測試、弄壞實驗）→ ③修法（兩個檔案列為 `legislated`、執行器列為閘門）。

### Relationship / Evidence

- **起因**：題目清單第 22 題（D-141 第 7 點）；負責人 2026-12-14 指定第四個範圍是 UI-009 其餘部分。
- **實測**（2026-12-14，`main` = `9c63bdc5`，草稿 114 第二節）：暫時的 Karma 測試畫整頁，17 種登入脈絡、12 種網址參數（ChromeHeadless，1 個測試通過），做完已刪除。沒有在瀏覽器裡操作，沒有對執行中的後端驗證，沒有跑 E2E。
- **對照權威文件（D-128）**：草稿 114 第三節，對照頁面規格 UI-009、`permission-matrix.md` §4（UI-009）與 §5.1、後端 `ListReviewCases`（RC-LST-01～15）與 `ListReviewCasesUseCase.java`。
- **這份規格在建構之前沒有被執行**。21 列裡 6 列是裁決要的行為、程式還沒有做到：`AUDITOR` 的 2 列（標示，第 7 點；其中 1 列還有網址的 `tab`，第 6 點）、`SYSTEM_ADMIN` 沒有案件的 1 列（第 3 點）、`HOSPITAL_MANAGER` 與 `SYSTEM_ADMIN` 開 `MY_QUEUE` 各 1 列、`REVIEWER` 開不認得的值 1 列（第 6 點）。其餘 15 列與 2026-12-14 的實測相同。
- **是不是漏網**：兩個檔案都不在 `law/coverage.txt`，當時沒有立法，不記漏網。第 9 點的缺陷也一樣。
- **與既有裁決的關係**：D-141、D-170（第 2、6、9 點的做法）、D-168（第 7 點）、D-100（metadata 形狀）、D-109（我的佇列）、D-117（專案的篩選）、D-140（建立日期的篩選）。
- **守不到的**：執行器裡的 `CasesService`、`ReviewProjectsService` 是假的；假的回應「持有 `SYSTEM_ADMIN` 就給 metadata」是照 RC-LST-03 寫的，後端那一邊由 `specs/review-case/` 的範例守；頁面開著時身分改變、按了狀態按鈕之後的查詢、日期的換算由現有的單元測試守，不在範例裡；第 9 點的缺陷在立題之前沒有範例守著。

- **建構 PR**（2026-12-15，#443）：執行器 `case-list-page.ui-rules.spec.ts` 逐列執行 21 列，畫整頁。程式修改都在頁面元件：metadata 視角的判定（第 3 點）、網址的 `tab`（第 6 點）、稽核的標示（第 7 點）；樣板把同一個 metadata 判定交給表格，「所有案件」頁籤加 `data-testid`。執行器對上未修改的行為是 6 條紅（第 5、13、14、15、16、18 列），與修法 PR 預告的 6 列相同；修改後前端單元測試 630 個通過（現有測試不用改）、Playwright 22 個通過。弄壞實驗八個都變紅：metadata 視角只看回應（第 13 列）、「我的佇列」不檢查看不看得到（第 14～16 列）、不認得的 `tab` 照樣採用（第 18 列等）、稽核的標示改回「審查佇列」（第 5、15 列）、頁面沒有把 metadata 交給表格（第 6、10～12、16 列）、「我管理的專案」給同時是 `SYSTEM_ADMIN` 的管理者（第 10 列）、建立日期的篩選給所有人（第 6、10～13、16 列）、「我的佇列」給所有人（11 列）。
- **修法 PR 2**（2026-12-15，#443 之後）：兩個元件列進 `law/coverage.txt`（`legislated`，指向 `specs-ui/case-list-page/`）；執行器列為閘門。

### Mapping

- 本修法：`specs-ui/case-list-page/rules.yaml`、`ui-rules.generated.ts`、`specs-ui/README.md`、`docs/05-ui/ui-page-spec-ui009案件列表頁.md`（§4.2.1）；草稿 `docs/harness/114-case-list-page-spec-draft.md`；`docs/harness/25-topic-backlog.md`（第 22 題、還沒有立題的事項第 34～36 項）
- 之後：兩個元件、執行器（建構 ②）；`law/coverage.txt`、`law/manifest.txt`（修法 ③）

## D-172 — UI-015 儀表板的頁面行為規格（前端頁面全面寫 spec 的第五個範圍）

### Status

`accepted`（2026-12-15，負責人對 `docs/harness/115-dashboard-page-spec-draft.md` P-1～P-7 的裁決：「都照建議裁決」）

### Decision

點號對應草稿的題號（第 n 點是 P-n）。

1. **立法的檔案（P-1 選 A）**：`report-dashboard-page.component.ts` 一個，在規格與執行器都進 `main` 之後列進 `law/coverage.txt`（`legislated`，指向 `specs-ui/dashboard-page/`）。
2. **不先抽函式（P-2 選 A）**：與 D-170 第 2 點、D-171 第 2 點相同。執行器畫整頁：真的登入脈絡服務、權限服務、頁面元件與專案選單，只有 `ReportDashboardService`、`ReviewProjectsService` 是假的。
3. **多角色（P-3 選 A）**：照後端（RC-DSH-03、RC-DSH-04）與頁面規格 §3.1：持有 `SYSTEM_ADMIN` 就有院區欄位、預設全部院區，不管還有什麼角色；其他人不送院區條件，院區範圍是「本院」。不改程式。
4. **走不到的登入脈絡（P-4 選 A）**：列兩列：只有 `REVIEWER`、沒有解析，期望是不自動查詢、不載入專案清單。與 D-170 第 9 點、D-171 第 8 點不同：這一頁對這些人的行為是「什麼都不送」，是頁面自己寫明要擋的（外殼裡身分分段送達的中間狀態）。
5. **沒有院區的管理者（P-5 選 A）**：不放進範例。後端對沒有院區的 `HOSPITAL_MANAGER` 回什麼沒有查過；列進題目清單「還沒有立題的事項」。
6. **院區是文字框、標題（P-6 選 A）**：不放進這份規格。文字框列進題目清單「還沒有立題的事項」；標題不處理。
7. **格式與 PR 的順序（P-7 選 A）**：`specs-ui/dashboard-page/rules.yaml`，欄位 `[roles, typed_hospital, auto_query, hospital_field, sent_hospital, scope]`。①本修法（本裁決、規格、重新產生的 `ui-rules.generated.ts`、題目清單）→ ②建構（執行器、弄壞實驗；不改頁面的程式）→ ③修法（檔案列為 `legislated`、執行器列為閘門）。

### Relationship / Evidence

- **起因**：題目清單第 22 題（D-141 第 7 點）；負責人 2026-12-15 指定第五個範圍是 UI-015 儀表板。
- **實測**（2026-12-15，`main` = `742ef72a`，草稿 115 第二節）：暫時的 Karma 測試畫整頁，11 種登入脈絡，每一種再把院區強行填成 `H-9` 查一次（ChromeHeadless，1 個測試通過），做完已刪除。沒有在瀏覽器裡操作，沒有對執行中的後端驗證，沒有跑 E2E。
- **對照權威文件（D-128）**：草稿 115 第三節，對照頁面規格 UI-015、`permission-matrix.md` §4 與補充（D-100）、後端 `GetDashboardSummary`（RC-DSH-01～09）。沒有找到不一致的地方。
- **這份規格在建構之前沒有被執行**。14 列都與 2026-12-15 的實測相同；建構 PR 的執行器應該一開始就全綠，靠弄壞實驗證明它守得住。
- **是不是漏網**：檔案不在 `law/coverage.txt`，當時沒有立法，不記漏網。
- **與既有裁決的關係**：D-141、D-170（第 2 點）、D-171（第 2、4 點）、D-168（ROUTE-03）、D-042／D-047（院區範圍）、D-100（UI-015 不套用白名單）、D-117、D-139（專案選單）。
- **守不到的**：執行器裡的 `ReportDashboardService`、`ReviewProjectsService` 是假的；後端「不是 `SYSTEM_ADMIN` 的人給了 `hospitalId` 也不採用」由 `specs/review-case/` 的範例守；頁面開著時身分改變、日期區間、專案選單、卡片的數字、錯誤訊息由現有的單元測試守，不在範例裡；第 5、6 點的事項在立題之前沒有範例守著。

- **建構 PR**（2026-12-15，#447）：執行器 `report-dashboard-page.ui-rules.spec.ts` 逐列執行 14 列，畫整頁；不改頁面的程式。執行器一開始就全綠（15 個測試），與修法 PR 預告的相同；前端單元測試 645 個通過、Playwright 22 個通過。弄壞實驗七個裡六個變紅：院區欄位給所有人（第 1～6、13、14 列）、不是 `SYSTEM_ADMIN` 也送表單上的院區（第 2、4、6 列）、院區範圍一律寫「本院」（第 7～12 列）、多角色的 `SYSTEM_ADMIN` 不算（第 9～12 列）、沒有報表角色也自動查詢（第 13 列）、`SYSTEM_ADMIN` 的院區條件不送（第 8、10、11 列）。**沒有變紅的一個**：拿掉 `canAutoQuery` 裡「登入脈絡已經解析」的檢查。原因是持有任何角色就一定算已經解析，這個條件與後面的「持有報表角色」重複；第 14 列要的行為仍然成立，不是執行器漏了。那一行程式沒有動。
- **修法 PR 2**（2026-12-15，#447 之後）：頁面元件列進 `law/coverage.txt`（`legislated`，指向 `specs-ui/dashboard-page/`）；執行器列為閘門。

### Mapping

- 本修法：`specs-ui/dashboard-page/rules.yaml`、`ui-rules.generated.ts`、`specs-ui/README.md`、`docs/05-ui/ui-page-spec-ui015儀表板頁.md`（§6）；草稿 `docs/harness/115-dashboard-page-spec-draft.md`；`docs/harness/25-topic-backlog.md`（第 22 題、還沒有立題的事項第 37、38 項）
- 之後：執行器（建構 ②）；`law/coverage.txt`、`law/manifest.txt`（修法 ③）

## D-173 — 核准修法的金鑰不限於實體金鑰

### Status

`accepted`（2026-12-15，負責人：「不是所有人都有實體金鑰，我需要除了實體金鑰以外的替代方案」；看過四種做法的比較與建議之後裁決「替代金鑰立裁決」）

### Decision

1. **核准者可以用實體金鑰以外的金鑰核准修法。** `docs/harness/08-legislation-design.md` 第五節「私鑰放在 AI 拿不到的地方，建議用需要實體觸碰的硬體金鑰」仍然是首選，不再是唯一的做法。
2. **四種做法，依優先順序**：
   1. 實體金鑰（`sk-` 類型，觸碰才能簽）。
   2. 電腦內建的驗證器（`sk-` 類型，例如 Windows Hello：每次簽章要 PIN、指紋或臉）。
   3. 由 agent 保管、每次簽章都要求本人驗證的金鑰（例如 macOS 上用 Secure Enclave 與 Touch ID 的 agent）。
   4. 有密碼保護的私鑰檔。每一台電腦都能用的最低限度；能用前三種就不用這一種。
3. **有密碼保護的私鑰檔的規則**：一定要設密碼；不載入 ssh-agent、不存進系統的鑰匙圈；只用來核准修法；密碼不寫在任何檔案、環境變數或 AI 工具讀得到的地方。
4. **核准工具的檢查**（`law_approve.py`、`law_sign.py` 共用）：拒絕沒有密碼保護的私鑰檔；拒絕已經載入 ssh-agent 的有密碼私鑰；印出這把金鑰是哪一種。`--allow-unprotected-key` 只給測試用。
5. **判決程式不改。** `ssh` 方案本來就只看簽章對不對得上核准者清單裡的公鑰，不限定金鑰的種類；清冊也不新增限制金鑰類型的指示。
6. **登記**：公鑰加進 `law/allowed_signers` 仍然是一次修法，要現有核准者簽章。清單上的註解寫明這把金鑰是哪一種做法、在哪一台電腦上。公鑰類型不是 `sk-` 開頭時，從公鑰看不出私鑰怎麼保護，由核准這次登記的人向本人確認。
7. **本裁決不登記任何新的金鑰**，也不新增核准者；那是之後各自的修法。

### 這個機制擋不到的

1. 第 3 點的規則靠核准者自律。CI 只看得到公鑰，分不出私鑰檔有沒有密碼、有沒有載入 agent；第 4 點的檢查在核准者自己的電腦上執行，防的是不小心，直接呼叫 `ssh-keygen` 就繞得過。
2. 有密碼保護的私鑰檔的防線只有密碼。同一台電腦上的程式（包含在本機執行的 AI 工具）側錄到密碼、或讀到寫著密碼的檔案，就能簽章。實體金鑰與每次都要本人手勢的做法沒有這個弱點。
3. 第 2 點第 3 種：agent 設成只在解鎖時驗證一次的話，和沒有密碼的私鑰檔沒有差別。核准工具看不到 agent 的設定，只會提醒。

### Relationship / Evidence

- **起因**：負責人 2026-12-15 的要求。目前 `law/allowed_signers` 的三把金鑰都是同一位核准者的實體金鑰；之後的核准者不一定有實體金鑰。
- **實測**（2026-12-15）：有密碼的 `ed25519` 金鑰經核准工具簽章，`law_check.py` 的驗證函式驗章通過；換一段訊息則失敗。密碼是用 `SSH_ASKPASS` 餵的，沒有在終端機手動輸入。核准工具對沒有密碼的私鑰檔、有密碼的私鑰檔、公鑰檔、`sk-` 類型把手檔的判斷各有測試；`sk-` 的把手檔是測試自己組的，不是真的實體金鑰產生的。
- **沒有實測的**：第 2 點第 2、3 種做法。Win32-OpenSSH 對 Windows Hello 有還沒解決的問題回報（PowerShell/Win32-OpenSSH #2040、#2408），能不能用以各人電腦上探測成功為準。「已載入 ssh-agent 就拒絕」只讀過程式，沒有在有 agent 的環境實測。
- **與既有設計的關係**：`docs/harness/08-legislation-design.md` 第五節與第十節（簽章金鑰、實體金鑰）；`law/README.md`「這個機制擋什麼、不擋什麼」補上有密碼私鑰檔的弱點。
- **沒有採用的**：在清冊加一個只接受 `sk-` 類型公鑰的指示（那會擋掉第 3、4 種，等於不解決起因）；自然人憑證（X.509，`08-legislation-design.md` 第十節列為要另外評估）；Sigstore 之類以帳號身分簽章的做法（要連外部服務，沒有評估）。

### Mapping

- 本修法：`harness-core/law_approve.py`、`harness-core/law_sign.py`、兩者的測試、`harness-core/APPROVING.md` 第七節、`harness-core/README.md`、`law/README.md`、`harness-core/VERSION`（0.11.0）
- 之後：各核准者登記公鑰的修法

## D-174 — UI-017 報表匯出的頁面行為規格（前端頁面全面寫 spec 的第六個範圍）

### Status

`accepted`（2026-12-15，負責人對 `docs/harness/116-report-export-page-spec-draft.md` P-1～P-7 的裁決：「都照建議裁決」）

### Decision

點號對應草稿的題號（第 n 點是 P-n）。

1. **立法的檔案（P-1 選 A）**：`report-export-page.component.ts` 與 `export-csv.ts` 兩個，在規格與執行器都進 `main` 之後列進 `law/coverage.txt`（`legislated`，指向 `specs-ui/export-page/`）。
2. **不先抽函式（P-2 選 A）**：與 D-170～D-172 相同。執行器畫整頁：真的登入脈絡服務、權限服務、頁面元件、專案選單與 `export-csv.ts`；只有 `ReportExportService`、`CsvFileSaver`、`ReviewProjectsService` 是假的。
3. **多角色（P-3 選 A）**：持有 `SYSTEM_ADMIN` 就有院區欄位、可以送院區條件（查詢與下載），不管還有什麼角色；其他人不送，院區範圍是「本院」。表格與 CSV 的欄位只看回應的形狀，不看角色（頁面規格 §3.4）。不改程式。
4. **沒有報表角色、還沒有解析的登入脈絡（P-4 選 A）**：**改程式**，與 UI-015（UI015-PAGE-04）一致：登入脈絡已經解析而且持有 `HOSPITAL_MANAGER`、`AUDITOR`、`SYSTEM_ADMIN` 任何一個，才載入專案清單、查詢與下載才可以按；否則什麼都不送，畫面留在「請按查詢」。後端回 `403` 時顯示無權限的畫面不變。頁面規格 §6「角色不符」照這一點解釋。
5. **兩種形狀混在一起（P-5 選 A）**：列範例，期望是七欄（往少給的方向）。後端不會回這種回應，這些列守的是「判斷寫錯時不會多給」。
6. **零筆時的 CSV、院區是文字框、沒有院區的管理者（P-6 選 A）**：都不放進這份規格。零筆時的 CSV 列進題目清單「還沒有立題的事項」（第 39 項）；另外兩件併進第 38、37 項。
7. **格式與 PR 的順序（P-7 選 A）**：`specs-ui/export-page/rules.yaml`，欄位 `[roles, response, can_query, hospital_field, sent_hospital, scope, columns, scores]`。①本修法（本裁決、規格、重新產生的 `ui-rules.generated.ts`、頁面規格 §6 的補充、題目清單）→ ②建構（執行器、第 4 點的程式修改、弄壞實驗）→ ③修法（兩個檔案列為 `legislated`、執行器列為閘門）。

### Relationship / Evidence

- **起因**：題目清單第 22 題（D-141 第 7 點）；負責人 2026-12-15 指定第六個範圍是 UI-017 報表匯出。
- **實測**（2026-12-15，`main` = `0041fe7f`，草稿 116 第二節）：暫時的 Karma 測試畫整頁，10 種登入脈絡 × 5 種回應，每一個都填院區 `H-9`、查詢、下載（ChromeHeadless，50 個測試通過），做完已刪除。沒有在瀏覽器裡操作，沒有對執行中的後端驗證，沒有跑 E2E。
- **對照權威文件（D-128）**：草稿 116 第三節，對照頁面規格 UI-017、`permission-matrix.md` §4、§5.1（D-100）、後端匯出（RC-RPT-01～16）。一處不一致（F-5，第 4 點處理）。
- **這份規格在建構之前沒有被執行**。19 列裡前 17 列與 2026-12-15 的實測相同；最後兩列（只有 `REVIEWER`、沒有解析）是第 4 點要改的，建構 PR 的執行器在改程式之前應該正好紅這兩列。
- **是不是漏網**：兩個檔案不在 `law/coverage.txt`，當時沒有立法，不記漏網。
- **與既有裁決的關係**：D-141、D-170～D-172（第 2 點）、D-172（第 4 點，UI015-PAGE-04）、D-168（ROUTE-03）、D-042／D-047（院區範圍）、D-055（分數的遮罩）、D-100（metadata 形狀）、D-117、D-139（專案選單）。
- **守不到的**：執行器裡的 `ReportExportService`、`CsvFileSaver`、`ReviewProjectsService` 是假的；後端回哪一種形狀、哪些列被遮罩、不是 `SYSTEM_ADMIN` 的人給了 `hospitalId` 也不採用，由 `specs/review-case/` 的範例守（RC-RPT-04～11）。範例每一列都填院區，`SYSTEM_ADMIN` 沒有填院區時的「全部院區」、下載的分頁與中止、檔名、CSV 的跳脫、日期區間、時間的顯示、身分改變時的處理由現有的單元測試守，不在範例裡；第 6 點的事項在立題之前沒有範例守著。

- **建構 PR**（2026-12-15，#452）：執行器 `report-export-page.ui-rules.spec.ts` 逐列執行 19 列，畫整頁。還沒改頁面時 20 個測試紅 2 個（第 18、19 列），與修法 PR 預告的相同；照第 4 點改完之後全綠。前端單元測試 665 個通過（既有的測試不用改）、Playwright 22 個通過。弄壞實驗 13 個都變紅：院區欄位給所有人（第 1～10、18、19 列）、不是 `SYSTEM_ADMIN` 也送表單上的院區（第 1～10 列）、院區範圍一律寫「本院」（第 11～17 列）、多角色的 `SYSTEM_ADMIN` 不算（第 14～17 列）、metadata 形狀也不拿掉三欄（第 4、7、11、14、16、17 列）、要每一列都是 metadata 才拿掉三欄（第 4、16 列）、被遮罩的分數不顯示「已遮罩」（第 2、6、9、10、15 列）、欄位改成看角色（第 13、15 列）、查詢／下載／專案清單不檢查報表角色（各第 18、19 列）、`REVIEWER` 也算報表角色（第 18 列）、下載不送 `SYSTEM_ADMIN` 的院區（第 11、13～17 列）。**與第 4 點字面不同的一處**：程式只檢查「持有報表角色」，沒有另外檢查「登入脈絡已經解析」：還沒有解析的登入脈絡沒有任何角色，後者已經包含在前者；先照字面寫了兩個條件，拿掉「已經解析」之後執行器仍然全綠（與 D-172 在 UI-015 遇到的相同），所以沒有留下守不到的條件。行為與第 4 點相同，第 19 列守著。
- **修法 PR 2**（2026-12-15，#452 之後）：`report-export-page.component.ts`、`export-csv.ts` 列進 `law/coverage.txt`（`legislated`，指向 `specs-ui/export-page/`）；執行器列為閘門。

### Mapping

- 本修法：`specs-ui/export-page/rules.yaml`、`ui-rules.generated.ts`、`specs-ui/README.md`、`docs/05-ui/ui-page-spec-ui017報表匯出頁.md`（§6）；草稿 `docs/harness/116-report-export-page-spec-draft.md`；`docs/harness/25-topic-backlog.md`（第 22 題、還沒有立題的事項第 37～39 項）
- 之後：執行器與頁面元件的修改（建構 ②）；`law/coverage.txt`、`law/manifest.txt`（修法 ③）

## D-175 — UI-006 抽選執行頁的頁面行為規格（前端頁面全面寫 spec 的第七個範圍）

### Status

`accepted`（2026-12-15，負責人對 `docs/harness/117-sampling-execute-page-spec-draft.md` P-1～P-8 的裁決：「都照建議裁決」）

### Decision

點號對應草稿的題號（第 n 點是 P-n）。

1. **立法的檔案（P-1 選 A）**：`sampling-execute-page.component.ts` 一個，在規格與執行器都進 `main` 之後列進 `law/coverage.txt`（`legislated`，指向 `specs-ui/sampling-execute-page/`）。
2. **不先抽函式（P-2 選 A）**：與 D-170～D-174 相同。執行器畫整頁：真的頁面元件與五個子元件，只有 `SamplingService`、`Router` 是假的。
3. **抽過的專案可以再抽（P-3 選 A）**：**改程式**。專案最新的批次是完成的（進頁面時就是，或在這一頁剛執行成功）：顯示那一次的結果與兩個導覽按鈕，**同時有預估按鈕**（文字「再次預估母體」）；預估之後照一般流程（預估完成 → 正式執行抽選 → 確認）可以再執行。預估期間不顯示上一次的結果。「預估、執行、確認」三步不變。依據：後端不擋（`ExecuteSampling` 只檢查專案是不是 `ACTIVE`）、D-007（重複抽選的限制只在同一個批次裡）、頁面規格 §7.1；排程抽選還沒有做（D-167），這一頁是現在唯一能抽選的地方。
4. **符合件數是 0（P-4 選 A）**：**改程式**，照頁面規格 §7.4。預估的符合件數是 0 時不顯示「正式執行抽選」，顯示「本次條件下沒有可抽選案件」，預估按鈕留著（文字「重新預估母體」）。
5. **「前往案件列表」、擋下時不顯示上一次的結果（P-5 選 A）**：照現況立法。完成時有「前往抽選批次列表」與「前往案件列表」（`/cases?batchId=<批次>`）；失敗時只有前者。擋下時只顯示原因。頁面規格 §5.6 的「現況限制」照這一點改寫。
6. **讀不到 `execute-context`、預估失敗、身分改變（P-6 選 A）**：都不放進這份規格，列進題目清單「還沒有立題的事項」（第 40～42 項）。
7. **沒有入口、給開發者看的字與缺的欄位（P-7 選 A）**：不放進這份規格，列進題目清單「還沒有立題的事項」（第 43 項）。
8. **格式與 PR 的順序（P-8 選 A）**：`specs-ui/sampling-execute-page/rules.yaml`，欄位 `[context, steps, stage, blocked, preview_button, stats, execute_button, result, nav]`。①本修法（本裁決、規格、重新產生的 `ui-rules.generated.ts`、頁面規格的補充、題目清單）→ ②建構（執行器、第 3、4 點的程式修改、弄壞實驗）→ ③修法（檔案列為 `legislated`、執行器列為閘門）。

### Relationship / Evidence

- **起因**：題目清單第 22 題（D-141 第 7 點）；負責人 2026-12-15 指定第七個範圍是 UI-006（原話「UI-006 專案指派頁」，問過之後確認是 UI-006 抽選執行頁）。
- **實測**（2026-12-15，`main` = `c3400e47`，草稿 117 第二節）：暫時的 Karma 測試畫整頁，9 種 `execute-context` 回應與預估、執行的成功與失敗共 13 種情況（ChromeHeadless，13 個測試通過），做完已刪除。沒有在瀏覽器裡操作，沒有對執行中的後端驗證，沒有跑 E2E。
- **對照權威文件（D-128）**：草稿 117 第三節，對照頁面規格 UI-006、後端 `GetSamplingExecuteContext`（SB-CTX-01～06）、`PreviewSamplingPopulation`（SB-PRV-01～02）、`ExecuteSampling`（SB-EXE-01～02）與 `GetSamplingExecuteContextUseCase.java`。兩處不一致（F-4、F-5，第 3、4 點處理）。
- **這份規格在建構之前沒有被執行**。18 列裡與 2026-12-15 的實測相同的是第 1～4、6～8、12、17 列（9 列）。其餘 9 列是第 3、4 點要改的：第 5 列（完成時要有預估按鈕）、第 9、10 列（符合 0 件）、第 11、13、18 列（剛執行成功之後要有預估按鈕）、第 14、15、16 列（完成之後再預估、再執行，或執行成功之後再預估）。建構 PR 的執行器在改程式之前應該正好紅這 9 列。草稿第四節寫「不同的是 `COMPLETED` 的列與 `preview0` 的列」，少算了「在這一頁剛執行成功」的列，以這裡為準。
- **是不是漏網**：檔案不在 `law/coverage.txt`，當時沒有立法，不記漏網。
- **與既有裁決的關係**：D-141、D-169（依狀態決定按鈕，同一類）、D-170～D-174（第 2 點）、D-168（ROUTE-04）、D-007、D-086 第 10 點與 D-093（`execute-context` 延後的欄位、`previewStats` 一律是 `null`）、D-167（排程抽選延後）、D-171（UI-009 讀網址的 `batchId`）。
- **守不到的**：執行器裡的 `SamplingService` 是假的；後端在什麼情況回哪一種 `execute-context` 由 `specs/sampling-batch/` 守，其中 `executing`、`executeFailed`、`postExecuteSummary` 在後端規格是延後的，沒有範例，這次是讀後端的程式得知。後端對 0 件的母體執行會建立什麼沒有查過。第 4 點的訊息文字「本次條件下沒有可抽選案件」不在範例的欄位裡，由單元測試守。摘要卡、專案狀態的中文、規則摘要、擋下的訊息的文字由現有的單元測試守；第 6、7 點的事項在立題之前沒有範例守著。

- **建構 PR**（2026-12-15，#456）：執行器 `sampling-execute-page.ui-rules.spec.ts` 逐列執行 18 列，畫整頁、照 `steps` 按按鈕。還沒改頁面時 19 個測試紅 9 個（第 5、9、10、11、13、14、15、16、18 列），與修法 PR 預告的相同；照第 3、4 點改完之後全綠。新增一個單元測試守第 4 點的訊息文字。前端單元測試 685 個通過（既有的測試不用改）、Playwright 22 個通過。弄壞實驗 16 個裡 14 個變紅：不理會 `blockedReason`、擋下時也有預估按鈕（各第 2、3、4 列）、擋下時也顯示上一次的結果（第 4 列）、執行中也有預估按鈕（第 7 列）、符合 0 件也可以執行（第 9 列）、符合 0 件之後不能重新預估（第 9、10 列）、完成之後沒有預估按鈕（第 5、11、13～16、18 列）、完成之後的預估按鈕文字不對（第 5、11、13、16、18 列）、再次預估時不把上一次的批次收起來（第 14、15、16 列）、失敗之後不能重新預估（第 6、12、13、17、18 列）、跳過確認視窗、確認一次送出兩次（各第 11～14、16、18 列）、失敗時也有「前往案件列表」（第 6 列）、「前往案件列表」不帶批次（第 5、11、13、16、18 列）。**沒有變紅的兩個**是「先預估才能執行」的兩層保護各弄壞一層：只改按鈕的條件（`canExecute`）或只改執行區塊的條件（`showExecuteZone`）都全綠，兩層一起弄壞時第 1 列變紅。這條規則守得住，但是任一層單獨被改弱，執行器不會發現；兩層都留著。
- **修法 PR 2**（2026-12-15，#456 之後）：`sampling-execute-page.component.ts` 列進 `law/coverage.txt`（`legislated`，指向 `specs-ui/sampling-execute-page/`）；執行器列為閘門。

### Mapping

- 本修法：`specs-ui/sampling-execute-page/rules.yaml`、`ui-rules.generated.ts`、`specs-ui/README.md`、`docs/05-ui/ui-page-spec-ui006抽選執行頁.md`（§5.6、§7.4）；草稿 `docs/harness/117-sampling-execute-page-spec-draft.md`；`docs/harness/25-topic-backlog.md`（第 22 題、還沒有立題的事項第 40～43 項）
- 之後：執行器與頁面元件的修改（建構 ②）；`law/coverage.txt`、`law/manifest.txt`（修法 ③）

## D-176 — UI-014 revision 歷程頁的頁面行為規格（前端頁面全面寫 spec 的第八個範圍）

### Status

`accepted`（2026-12-15，負責人對 `docs/harness/118-revision-history-page-spec-draft.md` P-1～P-8 的裁決：「都照建議裁決」）

### Decision

點號對應草稿的題號（第 n 點是 P-n）。

1. **立法的檔案（P-1 選 A）**：三個：`revision-history-page.component.ts`、`revision-timeline.component.ts`、`revision-compare-summary.component.ts`。在規格與執行器都進 `main` 之後列進 `law/coverage.txt`（問題側，`legislated`，指向 `specs-ui/revision-history-page/`）。
2. **`SYSTEM_ADMIN` 看終止狀態的案件（P-2 選 A）**：**改程式**，照頁面規格 §6.5。案件是 `CLOSED` 或 `CANCELLED` 時，metadata 形狀也顯示終止狀態的提示；頁首的 metadata 提示與差異摘要區的「不適用」照舊。「是不是 metadata 形狀」與「是不是終止狀態」是兩個各自的判斷。
3. **分數摘要（P-3 選 A）**：這一輪立「時間軸對任何人都不顯示分數與評語」。頁面規格 §7.1、§7.3 的分數摘要還沒有做，列進題目清單（第 44 項）；之後要加，先修這一份規格。
4. **導頁（P-4 選 A）**：這一輪立「本頁除了三個頁籤之外沒有任何按鈕或連結」。頁面規格 §5.5、§8.3 的「返回案件詳情」與「導向作業頁」列進題目清單（第 45 項）；之後要加，先修這一份規格。
5. **讀取失敗與讀取中（P-5 選 A）**：**改程式**。「目前沒有 revision 記錄。」只在讀到資料、而且沒有任何提交時顯示；讀取中與讀取失敗時不顯示。讀取失敗時要顯示什麼訊息不在這一輪，列進題目清單（第 46 項）。
6. **`CLOSED` 與 `CANCELLED` 的提示（P-6 選 A）**：維持同一句「此案件處於終止狀態，僅可檢視歷程。」。規格只立有沒有提示，不立文字。
7. **身分改變、整理（P-7 選 A）**：不放進這份規格，列進題目清單（第 47 項）。
8. **格式與 PR 的順序（P-8 選 A）**：`specs-ui/revision-history-page/rules.yaml`，欄位 `[load, shape, case_status, actor_role, tab_param, banner, metadata_notice, tab, rows, empty_hint]`。①本修法（本裁決、規格、重新產生的 `ui-rules.generated.ts`、頁面規格的補充、題目清單）→ ②建構（執行器、第 2、5 點的程式修改、弄壞實驗）→ ③修法（檔案列為 `legislated`、執行器列為閘門）。

### Relationship / Evidence

- **起因**：題目清單第 22 題（D-141 第 7 點）；負責人 2026-12-15：「先把第 22 題收完」。負責人沒有指定下一頁，照估計表的順序選了 UI-014。
- **實測**（2026-12-15，`main` = `3b3484d8`，草稿 118 第二節）：暫時的 Karma 測試畫整頁（真的頁面元件、六個子元件、真的登入脈絡服務，只有 `CasesService`、`Router` 是假的），20 種情況（ChromeHeadless，通過），做完已刪除。沒有在瀏覽器裡操作，沒有對執行中的後端驗證，沒有跑 E2E。
- **對照權威文件（D-128）**：草稿 118 第三節，對照頁面規格 UI-014、後端 `GetRevisionHistory`（RC-RVH-01～08、RC-VIS-01～05）、`GetReviewCaseDetail`（RC-DET-04、RC-DET-06）、D-032、D-033、D-107、D-119。分數與評語沒有外洩；一處與頁面規格不同（F-4，第 2 點處理）；一處畫面說錯話（F-8，第 5 點處理）。
- **這份規格在建構之前沒有被執行**。17 列裡與 2026-12-15 的實測相同的是第 1～9、12～15 列（13 列）。其餘 4 列是第 2、5 點要改的：第 10、11 列（metadata 形狀 × `CLOSED`、`CANCELLED` 要有終止提示）、第 16、17 列（讀取失敗、讀取中不顯示「沒有 revision 記錄」）。讀取中（第 17 列）沒有實測過，是讀程式得知現況與讀取失敗相同。建構 PR 的執行器在改程式之前應該正好紅這 4 列。
- **是不是漏網**：三個檔案都不在 `law/coverage.txt`，當時沒有立法，不記漏網。
- **與既有裁決的關係**：D-141、D-168（ROUTE-06）、D-170～D-175（執行器畫整頁、不先抽函式）、D-032（`CLOSED` 沒有任何修正入口）、D-033（複審醫師不能取得初審的分數）、D-107（同時具備兩個醫師角色時後端採用的身分）、D-119（歷程不列草稿，由後端決定）。
- **守不到的**：執行器裡的 `CasesService` 是假的；後端遮了哪些欄位、採用哪一個身分由 `specs/review-case/` 守。`cases.service.ts` 怎麼把兩個端點合成一份資料不在這一份的檔案範圍，由 `cases.service.spec.ts` 守。提示的文字不立。第 3、4、5、7 點列進題目清單的事項在立題之前沒有範例守著。
- **建構 PR**（2026-12-15，#460）：執行器 `revision-history-page.ui-rules.spec.ts` 逐列執行 17 列，畫整頁（頁面元件、六個子元件、登入脈絡服務是真的，只有 `CasesService`、`Router` 是假的）；假的回應每一筆都帶分數與評語，每一列檢查畫面上沒有出現。還沒改頁面時 18 個測試紅 4 個（第 10、11、16、17 列），與修法 PR 預告的相同；照第 2、5 點改完之後全綠。前端單元測試 703 個通過（既有的測試不用改）、Playwright 22 個通過。弄壞實驗 19 個全部變紅：metadata 的兩處提示各自拿掉或一律顯示、metadata 形狀不顯示終止提示、終止提示一律顯示、`CANCELLED` 不算終止、兩種醫師的預設頁籤改錯、不理或亂收網址的頁籤參數、頁籤不篩、時間軸顯示分數或評語、還沒讀到就顯示「沒有記錄」、讀取失敗當成讀到了、頁面或時間軸多一個按鈕或連結、metadata 形狀也顯示差異區。沒有在瀏覽器裡操作，沒有對執行中的後端驗證。
- **修法 PR 2**（2026-12-15，#460 之後）：三個檔案列進 `law/coverage.txt`（問題側，`legislated`，指向 `specs-ui/revision-history-page/`）；執行器列為閘門。

### Mapping

- 本修法：`specs-ui/revision-history-page/rules.yaml`、`ui-rules.generated.ts`、`specs-ui/README.md`、`docs/05-ui/ui-page-spec-ui014revision歷程頁.md`（§5.5、§6.5、§7.3、§8、§9.4）；草稿 `docs/harness/118-revision-history-page-spec-draft.md`；`docs/harness/25-topic-backlog.md`（第 22 題、還沒有立題的事項第 44～47 項）
- 之後：執行器與頁面元件的修改（建構 ②）；`law/coverage.txt`、`law/manifest.txt`（修法 ③）

## D-177 — UI-012 初審作業頁、UI-013 複審作業頁的頁面行為規格（前端頁面全面寫 spec 的第九個範圍）

### Status

`accepted`（2026-12-15，負責人對 `docs/harness/119-review-work-pages-spec-draft.md` P-1～P-9 的裁決：「都照建議裁決」）

### Decision

點號對應草稿的題號（第 n 點是 P-n）。

1. **立法的檔案與規格的份數（P-1 選 A）**：`initial-review-page.component.ts`、`rereview-page.component.ts` 兩個檔案；兩份規格 `specs-ui/initial-review-page/`、`specs-ui/rereview-page/`，兩支執行器。在規格與執行器都進 `main` 之後列進 `law/coverage.txt`（問題側，`legislated`）。共用的操作列元件不列入。
2. **還沒開始時評語鎖住（P-2 選 A）**：**改程式**。新作業模式（含載入中、回應沒有作業脈絡）評語與作答區一樣鎖住。
3. **複審頁載入中的假資料（P-3 選 A）**：**改程式**。拿掉寫死的「SUB-INITIAL-001」「原初審醫師」；「初審摘要參照」在案件詳情載入成功之後才顯示。
4. **前後矛盾的作業脈絡（P-4 選 A）**：照現況立法。作業脈絡的 `blocked` 是 `true` 或有 `blockedReason` 時，全部按鈕不能按。模式不是唯讀時表單仍可以改、沒有提示，不處理：後端保證不會發生（RC-DTC-04），而且送不出去。
5. **「返回案件詳情」（P-5 選 A）**：不放進規格，列進題目清單（第 48 項）。規格立的是「操作列以外沒有別的按鈕或連結」的現況由執行器順帶檢查，不是條文；之後加返回的連結時改執行器，不用修規格。
6. **身分改變、給開發者看的字（P-6 選 A）**：列進題目清單（第 49 項）。
7. **表單與命令的規則不放進規格（P-7 選 A）**：作答不合法不能保存、表單改過不能固定／結案、命令進行中與重新載入中鎖住、提交明細載入的先後、每個按鈕送出什麼、成功與失敗的訊息、複審頁收到 `CASE_TERMINAL` 重新整理，留在兩頁現有的單元測試。規格只放兩列當記號：必答題沒答完不能提交、題目載入失敗不能保存也不能提交。**這些單元測試不是律法，改弱它們 `law-check` 不會擋。**
8. **規則與範例（P-8）**：UI012-PAGE-01～07（26 列）、UI013-PAGE-01～09（25 列）。欄位 `[load, case_status, page_mode, blocked_reason, blocked, actions, sheet, own, banner, form, answers, comment, buttons, enabled]`，複審頁多 `initial_ref`、`draft_total`。複審頁的執行器在假的回應裡故意放進初審的分數與評語，每一列檢查畫面上沒有出現（UI013-PAGE-08，D-033）；這只守「頁面不顯示」。
9. **PR 的順序（P-9）**：兩頁一起走。①本修法（本裁決、兩份規格、重新產生的 `ui-rules.generated.ts`、頁面規格的補充、題目清單）→ ②建構（兩支執行器、第 2、3 點的程式修改、弄壞實驗）→ ③修法（兩個檔案列為 `legislated`、兩支執行器列為閘門）。

### Relationship / Evidence

- **起因**：題目清單第 22 題（D-141 第 7 點）；負責人 2026-12-15：「先把第 22 題收完」。
- **實測**（2026-12-15，`main` = `e4b6255e`，草稿 119 第二節）：暫時的 Karma 測試畫整頁（真的頁面元件與八個子元件，只有 `CasesService` 是假的），每頁 26 種情況、共 52 種（ChromeHeadless，通過），做完已刪除。第一次跑有兩處讀數不可靠，修正後重跑。沒有在瀏覽器裡操作，沒有對執行中的後端驗證，沒有跑 E2E。
- **對照權威文件（D-128）**：草稿 119 第三節，對照頁面規格 UI-012、UI-013、後端 RC-DTC-01～07、RC-DTV-03、D-031、D-032、D-033、D-053、D-054、D-084、D-106、D-118。複審頁沒有違反 D-033；一處畫面上不該出現的假資料（F-7，第 3 點處理）；一處打了會不見的輸入（F-9，第 2 點處理）。
- **這兩份規格在送修法之前執行過一次**（2026-12-15，本地，執行器還沒有進 `main`）：兩支執行器 53 個測試，紅 8 個：初審頁第 1、2、22、26 列，複審頁第 1、2、21、25 列（新作業允許開始、新作業沒有動作、沒有作業脈絡、載入中）。都是第 2 點要改的評語鎖住；複審頁第 25 列另外還有第 3 點的初審摘要參照。其餘 43 列與現況相同。
- **是不是漏網**：兩個檔案都不在 `law/coverage.txt`，當時沒有立法，不記漏網。
- **與既有裁決的關係**：D-141、D-168（ROUTE-05）、D-170～D-176（執行器畫整頁）、D-032、D-033、D-053、D-054、D-084、D-106、D-118、D-161 與 D-163（作業脈絡的欄位）。
- **守不到的**：執行器裡的 `CasesService` 是假的；後端在什麼情況給哪一種作業脈絡與動作由 RC-DTC-01～07 守。第 7 點的規則只有單元測試。提示的文字不立。複審頁的盲審只守到畫面不顯示；後端有沒有回、服務有沒有留下來，由 RC-DTV-03 與 `cases.service.ts` 的型別守。
- **建構 PR**（2026-12-15，#463）：兩支執行器 `initial-review-page.ui-rules.spec.ts`（26 列）、`rereview-page.ui-rules.spec.ts`（25 列）逐列執行，畫整頁（頁面元件與八個子元件是真的，只有 `CasesService` 是假的）；複審頁的假回應帶初審的分數與評語，每一列檢查畫面上沒有出現。還沒改頁面時 53 個測試紅 8 個（初審頁第 1、2、22、26 列，複審頁第 1、2、21、25 列），與修法 PR 記的相同；照第 2、3 點改完之後全綠。前端單元測試 756 個通過（兩頁既有的測試不用改）、Playwright 22 個通過。弄壞實驗 22 個全部變紅，而且只紅被改壞的那一頁：還沒開始時評語或作答區不鎖、還沒載入就顯示初審摘要參照、`CLOSED`／`CANCELLED` 不強制唯讀、唯讀時有操作列或表單不鎖、載入失敗也顯示表單、不看 `allowedActions`、不看 `blocked`／`blockedReason`、必答題沒答完也能提交、題目載入失敗也能保存、修正模式沒有「固定初審」、不理後端的 `READONLY_BLOCKED`、表單裡多一個連結、初審分數或評語顯示在複審頁、草稿總分一律顯示。沒有在瀏覽器裡操作，沒有對執行中的後端驗證。
- **修法 PR 2**（2026-12-15，#463 之後）：兩個檔案列進 `law/coverage.txt`（問題側，`legislated`，分別指向 `specs-ui/initial-review-page/`、`specs-ui/rereview-page/`）；兩支執行器列為閘門。

### Mapping

- 本修法：`specs-ui/initial-review-page/rules.yaml`、`specs-ui/rereview-page/rules.yaml`、`ui-rules.generated.ts`、`specs-ui/README.md`、`docs/05-ui/ui-page-spec-ui012初審作業頁.md`（§5.4、§5.5）、`docs/05-ui/ui-page-spec-ui013複審作業頁.md`（§5.3、§5.5、§5.6）；草稿 `docs/harness/119-review-work-pages-spec-draft.md`；`docs/harness/25-topic-backlog.md`（第 22 題、還沒有立題的事項第 48、49 項）
- 之後：兩支執行器與兩頁的修改（建構 ②）；`law/coverage.txt`、`law/manifest.txt`（修法 ③）

## D-178 — UI-010 案件詳情頁的頁面行為規格（前端頁面全面寫 spec 的第十個範圍）

### Status

`accepted`（2026-12-15，負責人對 `docs/harness/120-case-detail-page-spec-draft.md` P-1～P-11 的裁決：「都照建議裁決」）

### Decision

點號對應草稿的題號（第 n 點是 P-n）。

1. **立法的檔案（P-1 選 A）**：`case-detail-page.component.ts`、`components/case-control-center-nav/case-control-center-nav.component.ts` 兩個檔案；一份規格 `specs-ui/case-detail-page/`，一支執行器。在規格與執行器都進 `main` 之後列進 `law/coverage.txt`（問題側，`legislated`）。其他五個只負責呈現的子元件不列入。
2. **管理者的「初審作業」「複審作業」（P-2 選 A）**：**改程式**，拿掉。「初審作業」只在 `actorRole = REVIEWER`、`owner` 為 true、案件未終止時顯示；「複審作業」只在 `actorRole = REREVIEWER`、`owner` 為 true、案件未終止時顯示。管理者留「案件指派」「Revision 歷程」。理由：管理者按下去會被路由導到 `/forbidden`（ROUTE-05）。
3. **摘要區給誰（P-3 選 A）**：**改程式**。完整形狀一律顯示初審摘要與複審摘要，不分身分與狀態；metadata 形狀不顯示。
4. **不是本案目前醫師的醫師看未終止的案件（P-4 選 A）**：**改程式**。終止狀態的提示只在案件是 `CLOSED`／`CANCELLED` 時顯示。這種醫師沒有作業入口（第 2 點），有「Revision 歷程」與摘要。模式列的字不立；建構時改成「受限檢視」。頁面規格 §4.7 的「目前角色僅可查看，不可操作」不在這次做（題目清單第 51 項）。
5. **複審醫師與 `finalScore`（P-5 選 A）**：**改程式**。`actorRole` 是 `REREVIEWER` 時頁面不顯示 `finalScore`，回應帶了也不顯示。執行器在假回應裡故意放 `finalScore`、`initialReviewScore` 與每一筆提交的分數、評語，每一列檢查。這只守「頁面不顯示」；後端給不給由 RC-DTV-03 守。
6. **metadata 形狀看終止的案件（P-6 選 A）**：**改程式**。也顯示終止狀態的提示，與 D-176 第 2 點一致。
7. **載入中（P-7 選 A）**：**改程式**。案件詳情回來之前只顯示頁首；不顯示模式列、導頁按鈕、摘要、生命週期。
8. **作業入口不看案件走到哪個階段（P-8 選 A）**：照現況立法。入口只看「是本案目前的醫師、案件未終止」；能不能作業由作業頁照後端的脈絡決定（D-177）。頁面規格 §7 補充說明。
9. **不屬於權限與可見性的事（P-9）**：列進題目清單「還沒有立題的事項」第 50～53 項，不在這一份處理。
10. **規則與範例（P-10）**：UI010-PAGE-01～12，34 列。欄位 `[load, shape, actor_role, owner, case_status, rereview_sub, banner, buttons, metadata_block, summaries, answers, lifecycle]`。比草稿多立一件：每個按鈕導到的路由（UI010-PAGE-12），執行器按下每個按鈕檢查。
11. **PR 的順序（P-11）**：①本修法（本裁決、規格、重新產生的 `ui-rules.generated.ts`、頁面規格的補充、題目清單）→ ②建構（執行器、第 2～7 點的程式修改、弄壞實驗）→ ③修法（兩個檔案列為 `legislated`、執行器列為閘門）。不先抽函式。

### Relationship / Evidence

- **起因**：題目清單第 22 題（D-141 第 7 點）；負責人 2026-12-15：「先把第 22 題收完」。照估計表的順序，D-177 之後是 UI-010。
- **實測**（2026-12-15，`main` = `b1a1b23b`，草稿 120 第二節）：暫時的 Karma 測試畫整頁（真的頁面元件、十個子元件、真的登入脈絡服務，只有 `CasesService`、`Router` 是假的），36 種情況（ChromeHeadless，通過），做完已刪除。沒有在瀏覽器裡操作，沒有對執行中的後端驗證，沒有跑 E2E。
- **對照權威文件（D-128）**：草稿 120 第三節，對照頁面規格 UI-010、後端 RC-DET-01～06、RC-DTV-01～09、路由規格 ROUTE-04～06、D-031、D-032、D-033、D-036、D-094、D-107、D-111。醫師的畫面上沒有出現提交的分數與評語。與權威文件不一致的三處（F-2、F-3、F-10，第 2、3、6 點處理）；畫面說錯話的兩處（F-5、F-13，第 4、7 點處理）；一處只靠後端守住（F-7，第 5 點處理）。
- **這份規格在送修法之前執行過一次**（2026-12-15，本地，執行器還沒有進 `main`）：35 個測試，紅 15 個：第 1、2 列（管理者未終止，第 2 點）、第 5、6 列（稽核未終止，第 3 點）、第 9、10 列（初審醫師未終止，第 3 點）、第 13、14、21、22 列（不是本案目前醫師的醫師未終止，第 4 點）、第 26、27 列（複審醫師、沒有複審提交，第 5 點）、第 29、30 列（metadata 終止，第 6 點）、第 34 列（載入中，第 7 點）。其餘 19 列與現況相同。草稿預估約 14 列，多的一列是第 5 點放了兩列（是、不是本案目前的複審醫師）。
- **是不是漏網**：兩個檔案都不在 `law/coverage.txt`，當時沒有立法，不記漏網。
- **與既有裁決的關係**：D-141、D-168（ROUTE-05、ROUTE-06）、D-170～D-177（執行器畫整頁、不先抽函式）、D-032、D-033、D-036、D-094 第 9 點、D-107、D-176 第 2 點（終止提示不分形狀）、D-177（作業頁照後端的脈絡）。
- **守不到的**：執行器裡的 `CasesService` 是假的；後端准不准讀、採用哪一個身分、遮了哪些欄位由 `specs/review-case/` 的 RC-DET-01～06、RC-DTV-01～09 守。第 5 點只守「頁面不顯示」。作答內容區的內容與失敗時的畫面（頁面規格 §4.5.1）留在現有的單元測試，那些測試不是律法。提示、模式列、摘要的文字不立；執行器分辨終止提示與載入失敗提示靠的是提示裡有沒有「終止」兩個字，這是執行器的做法，不是條文。第 9 點列進題目清單的事項在立題之前沒有範例守著。
- **建構 PR**（2026-12-15，#466）：執行器 `case-detail-page.ui-rules.spec.ts` 逐列執行 34 列，畫整頁（頁面元件、十個子元件、登入脈絡服務是真的，只有 `CasesService`、`Router` 是假的）；假的回應帶分數與評語，每一列按下每個按鈕檢查導到的路由。還沒改頁面時 35 個測試紅 15 個，與修法 PR 記的相同；照第 2～7 點改完之後全綠。前端單元測試 791 個通過；頁面既有的單元測試改了一個斷言（原本寫「本案的初審醫師在未終止時沒有複審摘要」，與第 3 點相反），其他沒有動。Playwright 22 個通過。弄壞實驗 24 個全部變紅：複審醫師顯示 `finalScore`、摘要不照第 3 點、載入中顯示內容區或模式列、被改派的醫師當成終止、metadata 形狀沒有終止提示、`CANCELLED` 不算終止、作答內容區給初審醫師或不給稽核、沒有「返回案件列表」、按鈕導錯路由、多一個連結、頁首沒有 metadata 提示、作業入口不看 `owner`、管理者有作業入口、「案件指派」給所有人或誰都沒有、終止後還有作業入口、沒有生命週期區、沒有 metadata 區塊。沒有在瀏覽器裡操作，沒有對執行中的後端驗證。
- **修法 PR 2**（2026-12-15，#466 之後）：兩個檔案列進 `law/coverage.txt`（問題側，`legislated`，指向 `specs-ui/case-detail-page/`）；執行器列為閘門。

### Mapping

- 本修法：`specs-ui/case-detail-page/rules.yaml`、`ui-rules.generated.ts`、`specs-ui/README.md`、`docs/05-ui/ui-page-spec-ui010案件詳情頁.md`（§4.4、§4.5、§4.7、§5.3、§6、§7、§9.1）；草稿 `docs/harness/120-case-detail-page-spec-draft.md`；`docs/harness/25-topic-backlog.md`（第 22 題、還沒有立題的事項第 50～53 項）
- 之後：執行器與兩個元件的修改（建構 ②）；`law/coverage.txt`、`law/manifest.txt`（修法 ③）

## D-179 — UI-011 案件分派頁的頁面行為規格（前端頁面全面寫 spec 的第十一個範圍）

### Status

`accepted`（2026-12-15，負責人對 `docs/harness/121-case-assignment-page-spec-draft.md` P-1～P-11 的裁決：「都照建議裁決」）

### Decision

點號對應草稿的題號（第 n 點是 P-n）。

1. **立法的檔案（P-1 選 A）**：`case-assignment-page.component.ts` 一個檔案；一份規格 `specs-ui/case-assignment-page/`，一支執行器。在規格與執行器都進 `main` 之後列進 `law/coverage.txt`（問題側，`legislated`）。
2. **載入中（P-2 選 A）**：**改程式**。分派脈絡回來之前只顯示頁首（不顯示案件狀態）與「返回案件詳情」；不顯示模式列、標題、摘要、兩個指派區、提交按鈕。
3. **載入失敗時的模式列（P-3 選 A）**：**改程式**。載入失敗時不顯示模式列。
4. **不預選候選人（P-4 選 A）**：**改程式**。候選人讀回來之後沒有人被選中，使用者自己點了才算；改派時截止日照舊帶入原本的值。提交按鈕在選了人之前不能按。重新搜尋之後，原本選的人不在新清單或變成不可選時，清掉選取。這一項不屬於權限與可見性，因為規格要立「提交按鈕什麼時候能按」而一起裁決。
5. **候選人讀取失敗（P-5 選 A）**：**改程式**。「目前沒有可顯示的候選人」只在讀取成功而且零筆時顯示；讀取中、讀取失敗不顯示。失敗時要顯示什麼訊息列進題目清單（第 55 項）。
6. **前後矛盾的分派脈絡（P-6 選 A）**：照現況立法，只立「沒有對應的動作時沒有輸入、提交按鈕不能按」。按鈕的字與模式不合、沒有提示，不處理：後端保證不會發生（RC-ACX-01～07），而且送不出去。
7. **頁面規格過時的地方（P-7 選 A）**：頁面規格 §5.3、§6.7 補充：`RETURNED` 不可分派，要先重開（RC-ACX-04，D-080、D-082）。
8. **表單與命令的規則不放進規格（P-8 選 A）**：按下提交送出哪一個命令與內容、成功與失敗的訊息、成功之後重新讀取、送出中鎖住，留在頁面現有的單元測試。**這些單元測試不是律法，改弱它們 `law-check` 不會擋。**
9. **其他（P-9）**：列進題目清單「還沒有立題的事項」第 54～57 項。
10. **規則與範例（P-10）**：UI011-PAGE-01～09，30 列。欄位 `[load, case_status, page_mode, blocked, actions, candidates, pick, due, banner, reviewer_inputs, rereviewer_inputs, buttons, submit_enabled, empty_hint]`。`pick`、`due` 是執行器替使用者做的操作（點候選人、填截止日）。
11. **PR 的順序（P-11）**：①本修法 → ②建構（執行器、第 2～5 點的程式修改、弄壞實驗）→ ③修法（檔案列為 `legislated`、執行器列為閘門）。不先抽函式。

### Relationship / Evidence

- **起因**：題目清單第 22 題（D-141 第 7 點）；負責人 2026-12-15：「先把第 22 題收完」。UI-011 是估計表上最後一頁。
- **實測**（2026-12-15，`main` = `5ee7f462`，草稿 121 第二節）：暫時的 Karma 測試畫整頁（真的頁面元件與四個子元件，只有 `CasesService`、`Router` 是假的），23 種情況（ChromeHeadless，通過），做完已刪除。沒有在瀏覽器裡操作，沒有對執行中的後端驗證，沒有跑 E2E。
- **對照權威文件（D-128）**：草稿 121 第三節，對照頁面規格 UI-011、後端 RC-ACX-01～08、RC-ACD-01～06、路由規格 ROUTE-04、D-031、D-080、D-082、D-110、D-118。模式、輸入、按鈕都照後端的分派脈絡，權限與可見性上沒有找到與權威文件不一致的地方。畫面說錯話的兩處（F-6、F-9，第 2、5 點處理）；容易誤操作的一處（F-8，第 4 點處理）；頁面規格過時的一處（F-10，第 7 點處理）。
- **這份規格在送修法之前執行過一次**（2026-12-15，本地，執行器還沒有進 `main`）：31 個測試，紅 11 個：第 1、4、5、7、9、11 列（頁面預選了第一個候選人；其中第 4、5、9 列提交按鈕因此能按，第 4 點）、第 24 列（候選人讀取失敗顯示「沒有候選人」，第 5 點）、第 27、28、29 列（載入失敗時有模式列，第 3 點）、第 30 列（載入中，第 2 點）。其餘 19 列與現況相同。
- **是不是漏網**：這個檔案不在 `law/coverage.txt`，當時沒有立法，不記漏網。
- **與既有裁決的關係**：D-141、D-168（ROUTE-04）、D-170～D-178（執行器畫整頁、不先抽函式）、D-080 與 D-082（`RETURNED` 要先重開）、D-110、D-118 第 6、7 點、D-177 第 4、7 點（矛盾的脈絡、表單與命令的規則）。
- **守不到的**：執行器裡的 `CasesService` 是假的；後端在什麼狀態給哪一種模式與動作、哪些候選人可選由 RC-ACX-01～08、RC-ACD-01～06 守。第 8 點的規則只有單元測試。提示與模式的文字不立。第 4 點「重新搜尋之後清掉不在清單裡的選取」沒有放進範例，由建構 PR 的單元測試守。第 9 點列進題目清單的事項在立題之前沒有範例守著。
- **建構 PR**（2026-12-15，#469）：執行器 `case-assignment-page.ui-rules.spec.ts` 逐列執行 30 列，畫整頁（頁面元件與四個子元件是真的，只有 `CasesService`、`Router` 是假的），替使用者點候選人、填截止日。還沒改頁面時 31 個測試紅 11 個，與修法 PR 記的相同；照第 2～5 點改完之後全綠。前端單元測試 826 個通過；頁面既有的單元測試 3 個、E2E 2 個原本依賴「頁面自己選中第一個候選人」（與第 4 點相反），改成先選人，另外新增單元測試 4 個。Playwright 22 個通過。弄壞實驗 25 個：執行器抓到 22 個（模式列、預選、初審的「沒有候選人」、提交區、輸入的顯示條件、提示、`CLOSED` 不封鎖、指派區、提交按鈕在初審沒選人或沒截止日或複審沒選人時能按、返回的路由、載入中的標題與頁首、不可選的候選人可以點）；其中頁首那一個第一次沒抓到，同時發現載入中頁首還顯示預設的「待分派」（第 2 點沒做完），補了程式與執行器的檢查。只有單元測試抓到 2 個：複審候選人讀取失敗顯示「沒有候選人」、複審選了人沒有截止日也能按（規格沒有這兩種情況的範例）。沒有測試抓到 1 個：`selectReviewerCandidate()` 裡對「不可選」的檢查（畫面上不可選的單選鈕點不了，那一層執行器有抓到；這是多一層的防護）。沒有在瀏覽器裡操作，沒有對執行中的後端驗證。
- **修法 PR 2**（2026-12-15，#469 之後）：一個檔案列進 `law/coverage.txt`（問題側，`legislated`，指向 `specs-ui/case-assignment-page/`）；執行器列為閘門。**補兩列範例**（負責人 2026-12-15：「補兩列範例」）：第 31 列（複審選了人、截止日沒有值，提交按鈕不能按）、第 32 列（複審候選人讀取失敗，不顯示「沒有候選人」），規格變成 32 列。執行器不用改；補完之後 33 個測試全綠，把上面只有單元測試抓到的兩處各自改壞，執行器的第 32、31 列變紅。第 10 點的「30 列」以這裡為準。

### Mapping

- 本修法：`specs-ui/case-assignment-page/rules.yaml`、`ui-rules.generated.ts`、`specs-ui/README.md`、`docs/05-ui/ui-page-spec-ui011案件分派頁.md`（§5.3、§6.7、§8.1、§9.1、§9.4）；草稿 `docs/harness/121-case-assignment-page-spec-draft.md`；`docs/harness/25-topic-backlog.md`（第 22 題、還沒有立題的事項第 54～57 項）
- 之後：執行器與頁面的修改（建構 ②）；`law/coverage.txt`、`law/manifest.txt`（修法 ③）

## D-180 — 前端共用的登入脈絡與權限檔案（前端頁面全面寫 spec 的最後 8 個檔案）

### Status

`accepted`（2026-12-15，負責人對 `docs/harness/122-shared-access-files-spec-draft.md` P-1～P-10 的裁決：「都照建議裁決」）

### Decision

點號對應草稿的題號（第 n 點是 P-n）。第 11 點不在草稿裡，是寫條文時才決定的，請負責人在簽章時確認。

1. **怎麼立法（P-1 選 A）**：新增規格，直接對這些零件立範例；既有規格間接守住的部分不重複立。留下來的檔案在規格與執行器都進 `main` 之後改 `legislated`。執行器不畫頁面，直接呼叫真的服務與 directive，只有 shell 的來源是假的。
2. **沒有用到的程式（P-2 選 A）**：**刪掉**。`has-role.directive.ts`（整個檔案與 `SharedModule` 裡的宣告）、`hasAllPermissions`、`hasScopes`、`getProjectionType`、`getCurrentProfile`、`isMetadataOnlyRole`、`hasRoleContext`、`AccessCheck` 的 `anyRoles` 與 `allPermissions`，以及只測它們的單元測試。
3. **`ProjectionGuard` 與投影種類（P-3 選 A）**：**刪掉**。`projection.guard.ts`、它的單元測試、三個上層路由上的掛載、`AccessProfile` 的 `projectionType` 與 `canAccess` 裡的投影判斷。metadata 視角由後端回應的形狀決定（各頁的規格照回應的形狀立），前端不另外用守衛判斷。**D-029 的「RoleGuard、ScopeGuard、ProjectionGuard」改成兩個守衛；D-168 第 6 點（`ProjectionGuard` 不動、維持 `grandfathered`）由這一點取代。**
4. **範圍那一層與重複的「解析了沒有」（P-4 選 A）**：**拿掉**。角色 → 範圍的對照表、`requiredScopes`、`canAccess` 裡的範圍判斷；`isResolvedContext` 與呼叫它的地方（守衛、儀表板）。院區仍由 `ScopeGuard` 看 `hospitalId`（ROUTE-04）。題目清單裡「儀表板的 `isResolvedContext` 是重複的」跟著結掉。
5. **角色的別名（P-5 選 A）**：`MANAGER`、`ADMIN`、`SYSADMIN` 三個別名與不分大小寫都留著，照現況立範例。**D-030 Consequences 的「`MANAGER` / `ADMIN` legacy alias 在下次碰到時應同步清除」不執行**：shell 實際送什麼沒有查證，拿掉之後 shell 如果送別名，使用者會變成沒有角色。之後確認 shell 只送五個正式名稱時再另外裁決。
6. **`currRole` 不在 `userRoles` 裡（P-6 選 A）**：**改程式**。持有的角色只看 `userRoles`；`currRole` 只有在整理之後的 `userRoles` 裡才採用，不在裡面或不認得時當成沒有 `currRole`，主要角色照優先序（D-030：角色的來源是 `roles` 欄位）。
7. **主要角色的兩套寫法（P-7 選 A）**：服務的 `resolvePrimaryRole` 拿掉走不到的「取第一個角色」，只留「登入脈絡的主要角色，沒有就用頁面的預設值」。行為不變。
8. **身分改變時重畫（P-8 選 A）**：放進規格（DIRECTIVE-04）。只立 directive 自己；各頁「開著的時候身分改變」的事項（題目清單第 42、47、49、52、57 項）不在這次處理。
9. **規則與範例（P-9）**：`kind: ui-rules` 一份檔案只能有一張表，所以草稿寫的 `specs-ui/actor-access/` 拆成三份：
   - `specs-ui/actor-roles/`：ACTOR-01～04，28 列。欄位 `[user_roles, curr_role, actor_role, roles, primary_role, canonical_actor_role]`。
   - `specs-ui/access-permissions/`：ACCESS-01～04，15 列。欄位 `[roles, curr_role, batch_list, batch_metrics, batch_cases, retry, execute_sampling, assign_page, ui006, ui007, ui011]`。
   - `specs-ui/access-directives/`：DIRECTIVE-01～04，14 列。欄位 `[directive, condition, roles, shown, then_roles, then_shown]`。
10. **PR 的順序（P-10 選 A）**：①本修法 → ②建構（三支執行器；第 2、3、4、7 點的刪除；第 6、11 點的修改；弄壞實驗重做）→ ③修法（留下來的檔案改 `legislated`、刪掉的檔案從 `law/coverage.txt` 移除、執行器列為閘門）。做完之後前端沒有 `grandfathered` 的檔案。
11. **空的條件不顯示（不在草稿裡）**：`appCanAccess` 拿到空的條件（`{}`）時不顯示（DIRECTIVE-03）。現況是「只要有登入脈絡就顯示」；第 4 點拿掉「解析了沒有」之後，會變成「沒有登入脈絡也顯示」。沒有任何頁面傳空的條件；與 `appHasPermission` 拿到空的清單時不顯示一致，寧可不顯示。**這是改程式。**

### Relationship / Evidence

- **起因**：題目清單第 22 題（D-141 第 7 點）；負責人 2026-12-15：「寫共用檔案草稿」。估計表上的頁面在 D-168～D-179 都立完了，前端只剩這 8 個檔案是 `grandfathered`。
- **弄壞實驗**（2026-12-15，`main` = `bb333ef4`，草稿 122 第二節，逐筆在 `docs/harness/122-shared-access-mutations.tsv`）：把 8 個檔案逐一改壞一處，共 45 個，每次跑全部前端單元測試（828 個）。執行器抓到 22 個、只有單元測試抓到 11 個、沒有測試抓到 12 個。每個做完都還原。
- **邊界實測**（同日）：暫時的 Karma 測試，真的服務與三個 directive，9 種登入脈絡與 directive 在身分改變時的反應（通過，做完已刪除）。
- **對照權威文件（D-128）**：草稿 122 第三節。與權威文件不一致的是 F-1（`currRole` 不在 `userRoles` 裡也被採用，與 D-030 不一致；第 6 點處理）。F-2（別名，D-030 說要清）由第 5 點裁決不清。F-3（`ProjectionGuard`，D-029 說要正式實作）由第 3 點裁決刪掉。其餘是沒有用到或重複的程式。
- **這三份規格在送修法之前執行過一次**（2026-12-15，本地，執行器還沒有進 `main`、程式還沒有改）：61 個測試（57 列加 4 個檢查），紅 5 個：`actor-roles` 第 21、22 列與 `access-permissions` 第 14、15 列（`currRole` 不在 `userRoles` 裡也被採用，第 6 點）、`access-directives` 第 13 列（空的條件有顯示，第 11 點）。其餘 52 列與現況相同。
- **是不是漏網**：這 8 個檔案當時是暫准，沒有立法，不記漏網。
- **與既有裁決的關係**：D-029（第 3 點改成兩個守衛）、D-030（第 5 點不執行清除別名那一句；第 6 點照「`roles` 欄位為來源」）、D-141、D-168（第 6 點被取代；第 5、7 點不變）、D-169 第 3 點與 D-170 第 3 點（`SYSTEM_ADMIN` 的權限，不變）。
- **守不到的**：shell 實際送什麼在轉接器，不在這次的範圍，只有單元測試。前端的權限對照表與後端的授權各自維護，一致靠各頁規格對照後端規格時人工核對。45 個弄壞實驗是挑的，不是窮舉。第 2、3、4、7 點「行為不變」以全部測試不變色為證，現有測試沒有涵蓋的行為如果改變看不出來。沒有在瀏覽器裡操作，沒有對執行中的後端驗證。
- **建構 PR**（2026-12-15 做、2026-12-16 合併，#472）：三支執行器 `actor-roles.ui-rules.spec.ts`、`access-permissions.ui-rules.spec.ts`、`access-directives.ui-rules.spec.ts` 逐列執行三份規格的 57 列。照第 2、3、4、7 點刪掉沒有用到的程式（`has-role.directive.ts`、`projection.guard.ts` 與它的測試、三個上層路由上的掛載、範圍的對照表、`isResolvedContext` 等）；照第 6、11 點改行為兩處（`currRole` 不在 `userRoles` 裡時不採用；`appCanAccess` 拿到空的條件時不顯示）。原有的測試改了五個檔案（`actor-role.resolver.spec.ts`、`app-routing.module.spec.ts`、`reports-routing.module.spec.ts`、`actor-context.service.spec.ts`、`access-control.service.spec.ts`）。前端單元測試 887 個全過，typecheck、契約檢查、build 通過，Playwright 22 通過、3 略過。弄壞實驗重做 41 個：執行器抓到 37 個，4 個沒有測試抓到，都是畫面上看不出差別的改法（`hasAnyPermission` 的 some 改 every：沒有地方一次傳兩個權限；`canAccess` 各組條件的 every 改 some：沒有頁面同時給兩組；`appHasPermission` 空清單的特別處理：拿掉之後結果一樣；`distinctUntilChanged`：只影響重畫次數）。
- **修法 PR 2**（2026-12-16，#472 之後）：留下來的六個檔案在 `law/coverage.txt` 改成 `legislated`——`actor-role.resolver.ts`、`actor-context.service.ts` 指向 `specs-ui/actor-roles/`；`access-control.service.ts`、`access-control.model.ts` 指向 `specs-ui/access-permissions/`；`can-access.directive.ts`、`has-permission.directive.ts` 指向 `specs-ui/access-directives/`。刪掉的兩個檔案（`has-role.directive.ts`、`projection.guard.ts`）從清單移除。三支執行器列為閘門。做完之後前端沒有 `grandfathered` 的檔案（第 10 點）。不改程式。

### Mapping

- 本修法：`specs-ui/actor-roles/rules.yaml`、`specs-ui/access-permissions/rules.yaml`、`specs-ui/access-directives/rules.yaml`、`ui-rules.generated.ts`、`specs-ui/README.md`；草稿 `docs/harness/122-shared-access-files-spec-draft.md`、`docs/harness/122-shared-access-mutations.tsv`；`docs/harness/25-topic-backlog.md`（第 22 題）
- 之後：三支執行器與程式的刪除、修改（建構 ②）；`law/coverage.txt`、`law/manifest.txt`（修法 ③）

## D-181 — 後端失敗時畫面要有訊息：UI-006、UI-007、UI-009、UI-014 的讀取與 UI-006 預估、UI-007 重跑、UI-011 候選人

### Status

`accepted`（2026-12-15，負責人對 `docs/harness/123-failure-without-message-draft.md` P-1～P-8 的裁決：「草稿123照建議裁決」）

### Decision

點號對應草稿的題號（第 n 點是 P-n）。寫條文與範例時多決定的細節列在第 9 點，請負責人在簽章時確認。

1. **進頁面的讀取失敗（P-1）**：UI-006、UI-007、UI-014 沿用 D-118 第 6 點的分法，只看 HTTP 狀態碼：403 是沒有權限、404 是不存在、其他（含連線失敗）是讀取失敗。每頁固定的文字，不用後端的訊息：

   | 頁面 | 403 | 404 | 其他 |
   |---|---|---|---|
   | UI-006 | 無權限執行此專案的抽選 | 專案不存在 | 抽選資料載入失敗 |
   | UI-007 | 無權限查看抽選批次 | （歸到「其他」） | 抽選批次載入失敗 |
   | UI-014 | 無權限查看此案件的修訂歷程 | 案件不存在 | 修訂歷程載入失敗 |

   分類的函式搬到共用的位置（`shared/http/load-error.ts`），案件那一邊原本的名稱留著、指向同一個函式。
2. **讀取失敗時頁面其餘部分（P-2）**：只顯示訊息與離開的路，不顯示資料區。UI-006：頁首、訊息、「前往抽選批次列表」。UI-007：頁籤與篩選照常，訊息取代清單，**上方的數字不顯示**（不可以顯示成 0 筆）。UI-014：頁首、訊息、「返回案件詳情」，不顯示頁籤、時間軸與差異摘要區。
3. **UI-009 查詢失敗（P-3）**：訊息取代清單。403「無權限查看案件列表」；400 顯示後端回的訊息；其他「查詢失敗，請稍後再試」。頁籤與篩選照常。**不做重試按鈕**，頁面規格 §8.3 那一行拿掉。加「查詢中」：查詢還沒有回來時顯示「查詢中」。查詢失敗與查詢中都不顯示表格，也不顯示「目前沒有案件」。
4. **UI-006 的讀取中（P-4）**：階段顯示「載入中」，沒有摘要、流程、按鈕與結果。
5. **按鈕動作失敗（P-5 選項一）**：固定的一句話，不用後端的訊息。UI-006 預估失敗：在預估區顯示「預估失敗，請稍後再試。」，先前的預估結果清掉、沒有「正式執行抽選」，下一次預估成功時訊息消失。UI-007 重跑失敗：在清單上方顯示「重跑失敗，請重新整理後再試。」，並重新讀一次清單。「按鈕動作失敗要不要顯示後端的訊息」另立題目（題目清單），各頁一起決定。
6. **UI-011 候選人讀取失敗（P-6）**：在看得到的那一個輸入區顯示「候選人載入失敗」。不分狀態碼，不提供重試按鈕。其餘照 D-179 第 5 點（不顯示成沒有候選人、提交按鈕不能按）。
7. **律法放在哪裡（P-7）**：加在五頁現有的規格裡，一輪三張 PR。新增的規則：UI006-PAGE-07～09、UI007-PAGE-09～10、UI009-PAGE-10～11、UI014-PAGE-07（UI014-PAGE-05 改寫）、UI011-PAGE-10。五張表各加欄位，原有的列補上新欄位的值，原有欄位的值不變（例外見第 9 點之 3）。不新增執行器。**五支既有的執行器是閘門（`law/manifest.txt`），改它們要修法紀錄，所以跟著規格放在修法 PR 1，不放在建構 PR**；修法 PR 1 合併之後、建構 PR 合併之前，這五支執行器有 45 個測試是紅的（先有律法、再有程式）。這是第一次修改已經是閘門的頁面規格，之前各頁都是規格、執行器、列為閘門依序進來，沒有遇過。
8. **記漏網（P-8）**：UI-007 讀清單失敗顯示成 0 筆，在 `docs/harness/12-escaped-defects.md` 記一筆（E-19）。寫條文時發現 UI-009 也有同一種情形（見 Relationship），一起記（E-20）。
9. **寫條文時多決定的細節（不在草稿裡）**：
   1. **UI-007 讀取中也不顯示數字與清單**。草稿 F-4 寫「UI-007 有讀取中的旗標」是錯的，它沒有；現況讀取中顯示「0 筆」與「目前沒有符合條件的抽選批次」。第 2 點的理由（不可以顯示成沒有批次）對讀取中同樣成立，所以條文寫成「讀到清單之後才顯示」（UI007-PAGE-09）。
   2. **UI-006 讀取失敗時「階段」的文字**：「無權限」「專案不存在」「載入失敗」，與案件頁面的頁首一致（D-118 第 6 點）。
   3. **UI-014 的範例**：原本 `load` 是 `failed` 的那一列代表 403，改名為 `forbidden`，`failed` 改指 500；這一列的 `tab` 從 `ALL` 改成 `null`（第 2 點：不顯示頁籤）。UI014-PAGE-05「除了三個頁籤之外沒有任何按鈕」改成「讀取失敗時只有『返回案件詳情』」。
   4. **UI-006 預估失敗不重讀 `execute-context`**：只清掉預估結果，頁面回到預估之前後端說的狀態（還沒抽過是「待預估」；最新的批次完成或失敗時照舊顯示結果）。
   5. **UI-009 的視角標示不等查詢回來**：查詢中與查詢失敗時照登入者的角色顯示；回應是 metadata 形狀時回來之後再更新（UI009-PAGE-01 不變）。現況是查詢回來之前沒有標示。

### Relationship / Evidence

- **起因**：題目清單第 32、35、40、41、46、55 項，立各頁律法時（D-169、D-170、D-171、D-175、D-176、D-179）都裁決「先不做」。負責人 2026-12-15 選這一項。
- **現況實測**（2026-12-15，草稿 123 第二節）：暫時的 Karma 探針，真的頁面元件，六個位置 × 六種失敗共 36 次，畫面上沒有任何一句訊息；30 次沒有人接錯誤。探針做完已刪除。
- **探針沒有看到的**：探針沒有畫子元件，所以草稿寫 UI-009 查詢失敗「沒有清單」。寫執行器時（真的子元件）看到的是：UI-009 查詢失敗與查詢中都顯示「目前沒有案件。」；UI-007 讀清單失敗與讀取中除了「0 筆」還顯示「目前沒有符合條件的抽選批次。」。都是把失敗說成沒有資料，由第 2、3 點與第 9 點之 1 處理。
- **對照權威文件（D-128）**：草稿 123 第三節。頁面規格早就寫了、程式沒有做的有三處：UI-006 §4.4（擋下的狀態）、UI-007 §9.4（無權限不顯示 table）、UI-009 §8.3、§8.4。UI-009 §8.3 的「重試按鈕」由第 3 點裁決不做，頁面規格跟著改。
- **這五份規格在送修法之前執行過一次**（2026-12-15，本地，頁面的程式還沒有改、執行器已改，也就是修法 PR 1 合併之後的樣子）：五支執行器共 132 列（加上其他規格，前端全部執行器 396 個測試），紅 45 個：UI-006 9 列（讀取中、四種讀取失敗、四種預估失敗）、UI-009 8 列（六種查詢失敗、兩種查詢中）、UI-014 5 列（五種讀取失敗）、UI-011 2 列（兩邊的候選人讀取失敗）、UI-007 21 列。UI-007 是整張表都紅：新加的 8 列是行為不同；原有的 13 列紅是因為執行器用建構時才加的標記（`data-testid="batch-metric-grid"`）找上方的數字，改之前的畫面沒有這個標記，不是行為不同。其餘 87 列（原有的列）與現況相同。
- **弄壞實驗**（同日，本地，程式改完之後）：把五個頁面與共用的分類函式逐一改壞一處，共 32 個，每次跑全部前端單元測試（859 個），逐筆在 `docs/harness/123-failure-mutations.tsv`。執行器抓到 30 個；沒有測試抓到 2 個：UI-011「重新讀到候選人之後訊息不消失」（範例沒有「失敗之後再搜尋一次」的步驟）、UI-006「讀取失敗時不重設模式」（只有在執行失敗、接著重讀又失敗時才看得出來）。第一輪 UI-006「預估成功後訊息不消失」沒有抓到，補了一列範例（`preview_fail+preview0`）之後抓到。每個做完都還原。
- **是不是漏網**：六項在立法時都明寫「先不做」，不是漏網。UI-007 與 UI-009「失敗顯示成沒有資料」立法時沒有看到，記 E-19、E-20。
- **與既有裁決的關係**：D-118 第 6、7 點（分法沿用；不變）、D-117 第 6 點（專案選單失敗不自動重試；不變）、D-170 第 8 點（重跑的確認視窗與成功時的後端呼叫仍不在規格裡）、D-175 第 6 點與 D-176 第 5 點（當時留下的缺口，這次補上）、D-179 第 5 點（不變，第 6 點加訊息）。
- **守不到的**：訊息的樣子（顏色、位置）執行器只看有沒有那段文字。後端實際回什麼狀態碼由 `specs/` 的範例守，前端的範例照 `api-spec.md` 寫。連線逾時多久算失敗不在範圍內。沒有在瀏覽器裡對真的後端操作過。弄壞實驗是挑的，不是窮舉。

### Mapping

- 本修法：`specs-ui/sampling-execute-page/rules.yaml`、`specs-ui/batch-list-page/rules.yaml`、`specs-ui/case-list-page/rules.yaml`、`specs-ui/revision-history-page/rules.yaml`、`specs-ui/case-assignment-page/rules.yaml`、`ui-rules.generated.ts`、五支既有的執行器（`*.ui-rules.spec.ts`）、`specs-ui/README.md`；五頁的頁面規格（`docs/05-ui/`）；草稿 `docs/harness/123-failure-without-message-draft.md`、`docs/harness/123-failure-mutations.tsv`；`docs/harness/12-escaped-defects.md`（E-19、E-20）；`docs/harness/25-topic-backlog.md`
- 之後：五個頁面的程式（建構 ②）；decision-log 的建構補記（修法 ③；`law/coverage.txt`、`law/manifest.txt` 不用改）
- **PR 的安排改變（2026-12-16，D-184 第 5 點）**：第 7 點「執行器放在修法 PR 1、建構 PR 合併之前紅 45 個」的安排，因為 `frontend-check` 是必要檢查、紅著合併不了而改掉：修法 PR 1（#473）與建構 PR（#474）合成一張 `law+build: D-181`，五個頁面的程式也在這一張，簽章的內容雜湊包含程式。第 7 點的其餘內容（規則、欄位、不新增執行器）不變。建構補記仍在修法 ③。
- **律法加建構**（2026-12-16 合併，#474，依 D-184）：五個頁面的程式與共用的 `shared/http/load-error.ts`（403、404、其他三類；案件那一邊原本的名稱留著、指向同一個函式），五個頁面的 scss 各加一段訊息的樣式；原有的單元測試與 E2E 沒有改。CI：前端單元測試 918 個全過（只有律法時紅 45 個），E2E 22 通過、3 略過，`law-check` 在簽章後通過。弄壞實驗 32 個（2026-12-15，本地）：執行器抓到 30 個，2 個沒有測試抓到——UI-011「重新讀到候選人之後訊息不消失」（範例沒有「失敗之後再搜尋一次」的步驟）、UI-006「讀取失敗時不重設模式」（只有執行失敗、接著重讀又失敗時才看得出來），逐筆在 `docs/harness/123-failure-mutations.tsv`；兩者都沒有補範例。副作用：UI-007、UI-009 每次換條件重查都先收起清單（題目清單第 59 項，沒有裁決）。沒有在瀏覽器裡對真的後端操作過。
- **修法 PR 2**（2026-12-16，#474 之後）：只補本段紀錄與題目清單（第 32、35、40、41、46 項結掉，第 55 項的前半結掉）；`law/coverage.txt`、`law/manifest.txt` 不用改（五支執行器原本就是閘門）。不改程式、不改規格。
- **之後寫草稿的做法**：草稿 123 的探針沒有畫子元件，所以 UI-009、UI-007「失敗顯示成沒有資料」是寫執行器時才看到。之後的草稿，每一個讀取都用真的子元件試過「失敗」與「讀取中」兩種情況，再寫發現。

## D-182 — 頁面開著時身分改變：整個頁面重新建立、從頭讀資料

### Status

`accepted`（2026-12-15，負責人對 `docs/harness/124-identity-change-draft.md` P-1～P-7 的裁決：「草稿124照建議裁決」）

### Decision

點號對應草稿的題號（第 n 點是 P-n）。寫條文與做建構時多決定的事列在第 8 點，其中 8.1、8.2 與草稿寫的做法不同，請負責人在簽章時確認。

1. **要處理（P-1）**：頁面開著時身分改變，上一個身分讀到的內容不可以留在畫面上。
2. **改變之後做什麼（P-2）**：留在這一頁，照新的身分重新讀取。讀得到就顯示新身分看得到的內容；讀不到就顯示各頁的讀取失敗訊息（D-118、D-181）。路由守衛不重新檢查；進不了這一頁的身分重讀時後端回 403。
3. **還沒有存的輸入（P-3）**：丟掉，不詢問。UI-012、UI-013 沒有存的作答、UI-011 選的人與截止日、UI-006 的預估結果都不留。
4. **重新讀取時的畫面（P-4）**：和第一次進頁面一樣。上一個身分還在路上的回應不顯示。
5. **什麼算身分改變（P-5）**：使用者、院區、目前角色、持有的角色，任何一樣不同（IDENTITY-01）。角色的順序、顯示名稱不算。只有一個函式說這件事（`core/actor-context/actor-identity.ts` 的 `actorIdentityKey`）；已經有處理的 UI-009、UI-015、UI-017 改成呼叫它，行為不變。
6. **律法（P-6）**：見第 8.2 點。一輪三張 PR，排在 D-180、D-181 之後。
7. **不等查證 shell 的行為（P-7）**：shell 切換角色時是只送新的登入脈絡還是整頁重新載入，沒有查證；兩種情況下這個做法都正確。
8. **寫條文與做建構時多決定的事**：
   1. **做法是「整頁重新建立」，不是逐頁清狀態**（與草稿 P-2、P-5 寫的「清掉資料、重新讀取」結果相同，做法不同）。加一個共用的外層元件 `IdentityScopeComponent`：路由的 `component` 寫它，真正的頁面放在 `data.page`；身分改變時它把裡面的頁面丟掉、建立一個新的。理由：六個頁面的狀態很多（UI-012、UI-013 各六百行，還有子元件各自讀資料），逐一清容易漏，之後加欄位也容易忘；整頁重建不可能留下任何上一個身分的狀態，頁面元件本身一行都不用改。代價：捲動位置與焦點會回到開頭；hosted 模式啟動時 shell 把使用者、角色清單、目前角色分開送達，頁面最多可能被建立三次，前兩次的讀取請求白送（回應不顯示）。
   2. **律法是一份新的規格 `specs-ui/identity-change/`，不是九個頁面的規格各加一列**（與草稿 P-6 不同）。理由：第 8.1 點之後各頁的行為是同一個外層元件給的，一張表列出每一頁就能看出有沒有哪一頁漏了；各頁原有的表格欄位都不同，各加一欄要改九張表的每一列。IDENTITY-01～04，31 列，欄位 `[page, change, new_page, reads]`。各頁規格開頭提到「身分改變時的處理不在這一份」的說明改成指到這一份。
   3. **UI-007 抽選批次列表也包進去**。題目清單沒有記這一頁，但它也只在進頁面時讀一次清單。包進去之後一共七頁（UI-006、UI-007、UI-010～UI-014）。
   4. **UI-009、UI-015 照現況立法**（頁面留著、重新查詢，IDENTITY-03），不改成整頁重建：UI-009 要保留網址上的篩選、把專案與頁碼重設（D-117），整頁重建會照舊的網址參數重查。這兩頁身分改變時欄位怎麼重設不在規格裡，由單元測試守。
   5. **UI-017 不在規格裡**：它不自動查詢，身分改變時清掉結果、取消下載，由單元測試守；列進題目清單。
   6. **兩個新檔案列進 `law/coverage.txt`**（`actor-identity.ts`、`identity-scope.component.ts`，規格是 `specs-ui/identity-change/`），執行器列為閘門。

### Relationship / Evidence

- **起因**：題目清單第 42、47、49、52、57 項，立各頁律法時（D-175～D-179）都裁決「列進題目清單」。負責人 2026-12-15：「下一項」。
- **現況**（草稿 124 第二節，讀程式）：`features/` 底下不含測試檔只有三個頁面訂閱 `context$`（UI-009、UI-015、UI-017）。其餘頁面只在進頁面時讀一次。沒有寫探針。
- **資料可見性**（草稿 F-2）：同一個人以初審的身分開著 UI-010、UI-012，切到複審的身分，畫面上還是初審的分數與評語（D-033）；管理者切到系統管理者，畫面上還是完整作答。後端每次請求都依當下的身分判斷，不會多讀到資料；問題在已經在畫面上的不會收起來。
- **建構在本機先做過一次**（2026-12-15，疊在 D-180、D-181 的建構之上，還沒有開 PR）：前端單元測試 950 個全過（其中這份規格 31 列加 1 個檢查），typecheck、契約檢查、build 通過，Playwright 22 通過、3 略過（路由換成外層元件之後，E2E 裡這七頁照樣畫得出來）。原有的測試改了兩個：`cases-routing.module.spec.ts`、`sampling-routing.module.spec.ts` 原本要求路由的 `data` 完全等於權限的設定，現在 `data` 多了 `page`，改成只比權限的部分。頁面元件自己沒有改（UI-009、UI-015、UI-017 只把身分鍵換成共用函式）。
- **弄壞實驗**（同日，本機）：共 16 個，每次跑全部前端單元測試（950 個），逐筆在 `docs/harness/124-identity-change-mutations.tsv`：身分鍵少看一樣或多看一樣（6 個）、外層元件不重建或每次都重建（3 個）、路由沒有包或包錯頁面（5 個）、UI-009 與 UI-015 不重查（2 個）。16 個都被這份規格的執行器抓到。每個做完都還原。
- **是不是漏網**：這些範圍立法時都明寫「列進題目清單」，不是漏網。UI-007 沒有被記進題目清單，但它的規格（D-170）也沒有任何一列談身分改變，不記漏網。
- **與既有裁決的關係**：D-033（遮罩由後端決定；不變，這次處理前端畫面不更新）、D-117（UI-009、UI-015 換身分時專案回到全部；不變）、D-168（路由守衛；不變，守衛仍只在進路由時執行）、D-180 第 8 點（directive 在身分改變時重畫；不變）、D-181（讀取失敗的訊息；重讀讀不到時用的就是它）。
- **守不到的**：執行器裡讀資料的服務一直不回、子元件不畫，守的是「頁面有沒有換成新的、讀了幾次」，不是畫面上的內容；「新建立的頁面沒有舊的內容」靠的是它是一個新的元件。真的 shell 送登入脈絡的時機與順序只有轉接器的單元測試。沒有在瀏覽器裡切換過身分。弄壞實驗是挑的，不是窮舉。

### Mapping

- 本修法：`specs-ui/identity-change/rules.yaml`、`ui-rules.generated.ts`、`specs-ui/README.md`、七份既有規格開頭的說明；草稿 `docs/harness/124-identity-change-draft.md`、`docs/harness/124-identity-change-mutations.tsv`；`docs/harness/25-topic-backlog.md`
- 之後：`actor-identity.ts`、`identity-scope.component.ts`、兩個路由表、三個頁面改用共用函式、執行器（建構 ②）；`law/coverage.txt`、`law/manifest.txt`（修法 ③）
- **建構 PR**（2026-12-15 做、2026-12-16 合併，#476）：`actor-identity.ts`（`actorIdentityKey`，「什麼算身分改變」只在這裡說）、外層元件 `identity-scope.component.ts`、兩個路由表把七頁包進外層元件；UI-009、UI-015、UI-017 改用共用函式，行為不變；七個頁面元件自己沒有改。執行器 `identity-change.ui-rules.spec.ts`。原有的測試改了兩個（`cases-routing.module.spec.ts`、`sampling-routing.module.spec.ts`：路由的 `data` 多了 `page`，改成只比權限的部分）。本機：前端單元測試 950 個全過，typecheck、契約檢查、build 通過，Playwright 22 通過、3 略過；弄壞實驗 16 個全部被執行器抓到（`docs/harness/124-identity-change-mutations.tsv`）。CI 全綠。守不到的：沒有在瀏覽器裡切換過身分；hosted 模式啟動時頁面可能被建立多次（題目清單第 61 項）；UI-017 沒有律法（第 60 項）。
- **修法 PR 2**（2026-12-16，#476 之後）：`actor-identity.ts`、`identity-scope.component.ts` 列進 `law/coverage.txt` 的問題側並改 `legislated`，指向 `specs-ui/identity-change/`；執行器列為閘門。題目清單第 42、47、49、52、57 項的「身分改變」部分結掉（各項其餘的部分照舊）。不改程式、不改規格。

## D-183 — 兩個清單的分頁：共用的換頁列、頁碼放網址、超過最後一頁改到最後一頁、重查只認最後一次

### Status

`accepted`（2026-12-15，負責人對 `docs/harness/125-list-paging-draft.md` P-1～P-10 的裁決：「草稿125先依建議裁決」）

### Decision

點號對應草稿的題號（第 n 點是 P-n）。寫條文與做建構時多決定的事列在第 11 點，請負責人在簽章時確認。

1. **換頁列（P-1 選 A）**：UI-009 案件列表、UI-007 抽選批次列表的清單下方一列：「共 n 筆」「上一頁」「第 x / y 頁」「下一頁」。第一頁時「上一頁」不能按，最後一頁時「下一頁」不能按。只有一頁時只顯示「共 n 筆」；零筆時整列不顯示。查詢中、查詢失敗時不顯示。沒有頁碼按鈕與跳頁。
2. **頁碼放網址（P-2 選 A）**：網址的 `page`，從 0 起算（與後端相同），第一頁時不帶這個參數；畫面上的頁碼從 1 起算。UI-007 改成也讀網址的 `page`。
3. **網址的 `page` 不合理時（P-3 選 A）**：不是 0 以上的整數（`abc`、`-1`、`1.5`、空的）當成第一頁，不送給後端。
4. **頁碼超過最後一頁（P-4 選 A）**：後端回「總筆數大於 0、這一頁 0 筆」時，頁面把網址的 `page` 改成最後一頁再查一次。總筆數是 0 時就是沒有資料，不改網址。
5. **換條件回到第一頁（P-5 選 A）**：UI-009 的頁籤、狀態、清除批次也拿掉 `page`（專案與兩個日期原本就會）；UI-007 的頁籤、「查詢」、「重置」同樣。頁面開著時身分改變也回到第一頁。
6. **每頁筆數（P-6 選 A）**：固定 20，畫面不提供選擇；網址的 `size` 不採用（UI-009 原本會照送，改成一律送 20）。
7. **UI-007 的摘要卡（P-7 選 A）**：拿掉「失敗批次」「可重跑批次」「目前頁次」三張，只留「本次查詢筆數」（後端回的總筆數）。`specs-ui/batch-list-page/` 的 UI007-PAGE-06 刪除（編號不重用），UI007-PAGE-09 的「上方的數字」改成只有這一個。「可重跑」頁籤這次不動（UI007-PAGE-04 是 D-170 裁決的），它與「失敗」頁籤是同一個查詢這件事列進題目清單，與第 1 題一起處理。
8. **重查只認最後一次請求（P-8 選 A）**：UI-007 重查前取消前一次請求（UI-009 原本就這樣做，這次才有律法）；UI-007 被重新建立之後，舊的那一份不再聽網址（草稿 F-7）。重查時先收起清單、回來再顯示（題目清單第 59 項）維持延後。
9. **排序、每頁筆數的選擇、匯出目前清單（P-9）**：不在這次，列進題目清單；排序要先改後端的規格。
10. **律法與做法（P-10 選 A）**：換頁列是一個共用元件（`shared/paging/list-pager.component.ts`），頁碼的解析與「超過最後一頁」的判斷是共用的函式（`shared/paging/page-param.ts`）；網址怎麼改由兩頁各自決定。律法是一份新的規格 `specs-ui/list-paging/`（LISTPAGE-01～09，50 列），由一支執行器在兩個真的頁面上執行。後端補兩個範例：頁碼超過最後一頁時回空的清單、總筆數與總頁數照舊（RC-LST-09、SB-LST-04；程式不用改，現在就是這樣）。
11. **寫條文與做建構時多決定的事**：
    1. **F-7 的範例放在 `specs-ui/list-paging/`，不是 `specs-ui/identity-change/`**（與草稿 P-8 寫的不同）。那份規格的欄位（哪一頁、怎麼變、是不是新建立的、讀了幾次）表達不了「之後再換條件」；新的規格有 `action` 與「依序送給後端的頁碼」兩欄，`identity_then_tab` 一列就能寫（LISTPAGE-07）。`specs-ui/identity-change/` 只改開頭的說明。
    2. **UI-007 身分改變時由外層元件把網址的 `page` 拿掉**：`IdentityScopeComponent` 在網址有 `page` 時，先把舊的頁面丟掉、把 `page` 從網址拿掉，再建立新的頁面。這段寫在共用的外層元件，所以包在裡面的七頁都適用；其他六頁的網址沒有 `page`，走的是原本的路。
    3. **UI-009 身分改變、而且網址有專案或頁碼時，從查兩次改成查一次**：原本是先照新的身分查一次、再改網址（網址改了又查一次）；改成先收起清單、取消進行中的查詢、改網址，由網址的變化帶出唯一的一次查詢。IDENTITY-03 寫的就是「重新查詢一次」；D-182 的範例是不帶參數開頁面，所以沒有量到。網址沒有專案與頁碼時不變。
    4. **修改已經是閘門的執行器 `sampling-batch-list-page.ui-rules.spec.ts`**（配合第 7 點）：依 D-181 第 7 點放在修法這一張。這張修法合併後、建構合併前，`specs-ui/batch-list-page/` 的 21 列裡有 14 列是紅的（讀到清單的那幾列：畫面上還有四張摘要卡）。新的執行器 `list-paging.ui-rules.spec.ts` 在建構那一張。
    5. **新檔案列進 `law/coverage.txt`**（`list-pager.component.ts`、`page-param.ts`，規格是 `specs-ui/list-paging/`），新的執行器列為閘門（修法 ③）。

### Relationship / Evidence

- **起因**：題目清單第 30、31、34 項（D-170 第 8 點、D-171 第 9 點裁決「列進題目清單」）。負責人 2026-12-15：「繼續下一項」。
- **現況**（草稿 125 第二節，探測用的 Karma 測試 8 項，量完已刪）：UI-009 共 45 筆時只看得到 20 筆、不顯示總筆數；網址 `page=7` 顯示「目前沒有案件。」；頁籤、狀態、清除批次不拿掉 `page`。UI-007 不看網址的 `page`；兩張摘要卡只數這一頁而且永遠相同；兩個請求交錯時舊的蓋掉新的。
- **對照權威文件**（草稿第三節）：分頁是兩份頁面規格都寫了（UI-009 §2、§4.5；UI-007 §3、§5.5）、後端也做好了（`api-spec.md` §3.7，RC-LST-09、SB-LST-04）、前端沒有做的缺口，不是新的需求。UI-007 §5.1 的「可 retry 批次數量」是「可選摘要資訊」，拿掉不違反。
- **建構在本機先做過一次**（2026-12-15，疊在 D-180～D-182 的建構之上，還沒有開 PR）：前端單元測試 1001 個全過（其中這份規格 50 列加 3 個檢查），typecheck、契約檢查（71 個）、build 通過，Playwright 22 通過、3 略過。原有的測試改了 7 個：UI-009、UI-007 元件測試裡比對導頁參數的 5 個（多了 `page: null`）、UI-009 身分改變的 1 個（第 11.3 點）、UI-007「可重跑批次」摘要卡的 1 個（改成只有一張卡）。規格寫好之後第一次執行（當時 46 列），45 列通過；不過的一列（UI-007 在第 3 頁時身分改變）量到外層元件把頁面丟掉要等下一輪畫面更新，舊的頁面先收到網址的變化多查了一次，改成馬上丟掉。
- **後端的兩個範例**（同日，本機）：`./gradlew test --tests '*AcceptanceExamplesTest*'` 通過，執行報告裡有這兩個範例的名稱；`spec_lint`（CI 的參數）通過。後端程式沒有改。
- **弄壞實驗**（同日，本機）：共 28 個，每次跑全部的執行器（`*.ui-rules.spec.ts`），逐筆在 `docs/harness/125-list-paging-mutations.tsv`：頁碼的解析與超過最後一頁（4 個）、UI-009（9 個）、UI-007（7 個）、外層元件（2 個）、換頁列（6 個）。第一輪 25 個抓到、2 個沒抓到、1 個弄壞的寫法編譯不過。沒抓到的兩個是「查詢中、查詢失敗也顯示換頁列」：第一次查詢時總筆數是 0，換頁列自己就不顯示，只有翻到下一頁時才看得出來。補了四列（`next_pending`、`next_fail`，兩頁各兩列，46 列變成 50 列）之後重跑，連同換了寫法的那一個，28 個都抓到。每個做完都還原。
- **是不是漏網**：E-21（頁碼超過最後一頁顯示成沒有案件）、E-22（重查不取消前一次）、E-23（重建後舊的訂閱沒有取消）記在 `docs/harness/12-escaped-defects.md`；沒有分頁、摘要卡只數這一頁是立法時就裁決列進題目清單的，不記。
- **與既有裁決的關係**：D-170（UI007-PAGE-06 刪除、PAGE-09 修訂；PAGE-04 的頁籤不變）、D-171（UI-009 的頁籤與預設狀態不變；第 6 點「不認得的 tab 用預設的」是第 3 點的同一種做法）、D-181（查詢中、查詢失敗不顯示清單；換頁時一樣顯示「查詢中」）、D-182（IDENTITY-02、03 不變；外層元件多了第 11.2 點）、D-132、D-159（後端的分頁；規則不變，補範例）、D-117（UI-009 換專案回到第一頁；不變）。
- **守不到的**：執行器的後端是假的，照 RC-LST-09、SB-LST-04 的算法回；假的 Router 把查詢參數併回網址，不是真的 Router（真的 Router 的導頁是非同步的）。兩個請求在真的網路上交錯，是用可控制的假回應排出順序。沒有在真的瀏覽器接真的後端看過超過 20 筆的清單。弄壞實驗是挑的，不是窮舉。

### Mapping

- 本修法：`specs-ui/list-paging/rules.yaml`、`specs-ui/batch-list-page/rules.yaml`、`ui-rules.generated.ts`、`sampling-batch-list-page.ui-rules.spec.ts`、`specs/review-case/examples.yaml`、`specs/sampling-batch/examples.yaml`、`specs-ui/README.md`、兩份既有規格開頭的說明；兩份頁面規格的補充；草稿 `docs/harness/125-list-paging-draft.md`、`docs/harness/125-list-paging-mutations.tsv`；`docs/harness/12-escaped-defects.md`、`docs/harness/25-topic-backlog.md`
- 之後：`list-pager.component.ts`、`page-param.ts`、兩個頁面元件與樣板、`identity-scope.component.ts`、`shared.module.ts`、執行器 `list-paging.ui-rules.spec.ts`（建構 ②）；`law/coverage.txt`、`law/manifest.txt`（修法 ③）
- **PR 的安排改變（2026-12-16，D-184 第 5 點）**：第 11.4 點「已經是閘門的執行器放在修法 PR、建構合併前紅 14 列」的安排，因為 `frontend-check` 是必要檢查、紅著合併不了而改掉：修法 PR（#478）與建構 PR（#479）合成一張 `law+build: D-183`，上一行的建構內容也在這一張，簽章的內容雜湊包含程式。修法 ③ 照舊另開。
- **律法加建構**（2026-12-16 合併，#479，依 D-184）：共用的 `page-param.ts`（每頁 20 筆、頁碼參數的解析、超過最後一頁時的頁碼）與 `list-pager.component.ts`；UI-009、UI-007 改用；`identity-scope.component.ts` 換身分時拿掉網址的 `page`；執行器 `list-paging.ui-rules.spec.ts`（50 列加 3 個檢查）；原有的單元測試改了 7 個。本機：前端單元測試 1001 個全過，typecheck、契約檢查、build 通過，Playwright 22 通過、3 略過，後端兩個新範例有執行；弄壞實驗 28 個（`docs/harness/125-list-paging-mutations.tsv`）第一輪 2 個沒抓到（換頁之後讀取中、讀取失敗時仍顯示換頁列；另 1 個是實驗本身沒有編譯，改寫後重做），補了 4 列範例之後全部抓到。CI 全綠。守不到的：沒有在瀏覽器裡對真的後端換過頁；真的 Router 的非同步時序只用假的 Router 模擬。
- **修法 PR 2**（2026-12-16，#479 之後）：`page-param.ts`、`list-pager.component.ts` 列進 `law/coverage.txt` 的問題側並改 `legislated`，指向 `specs-ui/list-paging/`；執行器列為閘門。題目清單第 30、31、34 項結掉。不改程式、不改規格。

## D-184 — 修改既有的規格時，修法 PR 可以夾帶建構（標題 `law+build:`）

### Status

`accepted`（2026-12-16，負責人：#473 的 `frontend-check` 紅、合併不了時，三種做法裡選「規格與程式同一張」；另加：「此時 PR 或 MR 要清楚寫出是 law+build」）

### Decision

第 6 點是寫條文時才決定的細節，請負責人在簽章時確認。

1. **問題**：`frontend-check` 是 `main` 規則集的必要檢查，規則集沒有可以略過的人。修改**既有**的規格時，執行器是閘門、要跟著規格放在修法 PR，規格新寫的列要等程式改了才會通過，所以修法 PR 一定是紅的、合併不了（#473 紅 45 個、#478 紅 14 個）。D-181 第 7 點與 D-183 第 11.4 點接受了這段紅燈，當時沒有查到它是必要檢查。改成「先裁決、再程式、後規格」也不行：D-181 的程式套到 `main` 上，還是有 1 列舊規格會紅（revision-history 第 16 列，D-181 第 9 點之 3 改的值）。
2. **例外**：修法紀錄寫 `carries_build`（非空的字串，說明為什麼要夾帶）時，修法 PR 可以夾帶律法與文件以外的修改，P4 換成三項檢查：理由是非空的字串；這次修改了 base 上已經存在、分類為 `spec` 的檔案（只新增或刪除規格不算，新的範圍照修法、建構、修法三張 PR）；第 3 點的標題。其餘修法 PR 的檢查照舊，問題側涵蓋清單照樣檢查夾帶的程式。
3. **標題要寫出是律法加建構**：範圍內要有一個非 merge 提交的標題以 `law+build: ` 開頭並寫出紀錄的裁決編號（`law-check` 檢查）。PR／MR 的標題用同樣的開頭，說明的第一段寫明「這張是律法加建構」，並分開列出律法的修改與建構的修改（`law-check` 讀不到 PR 標題，寫進 `AGENTS.md` §5.0.1，由開 PR 的人遵守）。
4. **夾帶的程式算進內容雜湊**：簽完之後程式再改一個字或多加一個程式檔，簽章就失效。核准工具列出的「簽章涵蓋的檔案」包含它們。沒有宣告時，雜湊的算法與以前相同，已經簽過的修法不必重簽。
5. **順序**：判決程式取自 base，所以本修法要先合併，之後的 PR 才能用。合併之後：#473（D-181 修法）與 #474（D-181 建構）合成一張 `law+build:` 的 PR；#478（D-183 修法）與 #479（D-183 建構）合成一張。D-181 第 7 點、D-183 第 11.4 點裡「執行器放在修法 PR、建構 PR 之前會紅」的安排由這一點取代；兩者其餘內容不變。之後的修法 ③（改 `legislated`、列為閘門、建構補記）照舊另開。
6. **寫條文時多決定的細節（不在負責人的選項裡）**：
   1. 欄位名稱 `carries_build`，值是理由（字串），不是布林。
   2. 夾帶建構不能用 `decision: none`：標題要寫出裁決編號，`none` 沒有編號，所以一律不通過。
   3. 允許和修法放在一起的文件（`@allowed-with-amendment`）照舊不算進雜湊，與一般修法 PR 相同。
   4. harness-core 版本 0.11.2 → 0.12.0（判決多了一種情況）。

### Relationship / Evidence

- **實測**（2026-12-16）：
  - #473 的 `frontend-check`：918 個測試紅 45 個；`main` 的規則集 14757824 要求 `check`、`law-check`、`law-selftest`、`frontend-check`、`spec-check`、`oracle-schema`，沒有可以略過的人（`bypass_actors` 是空的）。
  - D-181 的程式（#474 的差異，只取 `frontends/`）套到 `main` = `7596dd05`：typecheck 通過，前端單元測試 887 個紅 1 個（revision-history 第 16 列）。
- **判決程式的測試**：`harness-core/tests/test_law_check.py` 新增 17 個（結構 11 個、簽章 6 個），全部 387 個通過。弄壞實驗 5 個都被抓到：雜湊不算夾帶的程式（紅 2）、不要求修改既有的規格（紅 3）、不檢查標題（紅 6）、核准工具不算夾帶的程式（紅 3）、刪除規格也算修改（紅 2）。
- **相關**：D-060（律法與涵蓋清單）、D-097（提交標題寫出裁決）、D-181 第 7 點、D-183 第 11.4 點。

### Mapping

- `harness-core/law_check.py`、`law_approve.py`、`law_sign.py`、`tests/test_law_check.py`、`README.md`、`APPROVING.md`、`VERSION`
- `AGENTS.md` §5.0.1

## D-185 — UI-007 拿掉「批次代碼」的篩選：後端的批次清單沒有這個參數

### Status

`accepted`（2026-12-16，負責人對 `docs/harness/126-batch-id-filter-draft.md` P-1～P-5 的裁決：「草稿126照建議裁決」）

### Decision

點號對應草稿的題號（第 n 點是 P-n）。寫條文與做建構時多決定的事列在第 6 點，請負責人在簽章時確認。

1. **前端拿掉（P-1 選 A）**：UI-007 的篩選列拿掉「批次代碼」欄位。頁面不讀網址的 `batchId`，不交給查詢，不顯示「批次：」篩選標籤。`SamplingService.getBatches` 的查詢條件拿掉 `batchId`。後端不改：`api-spec.md` §9.5 的 `GET /sampling-batches` 本來就沒有這個參數，後端照它做是對的。要以批次代碼精準查詢時，先改 `api-spec.md`，當成後端的新功能另行裁決。
2. **律法（P-2）**：`specs-ui/batch-list-page/` 加規則 UI007-PAGE-11。範例表加三欄：`url_filter`（網址上 tab 以外的篩選參數）、`sent_filter`（交給查詢的 projectId、batchId）、`filter_chips`（狀態以外的篩選標籤）；原有 21 列這三欄都是 null，另加 5 列。篩選列只有「專案代碼」、按「查詢」「重置」寫進網址的只有 projectId，這兩件由執行器裡固定的測試檢查（同 UI007-PAGE-08 的做法）。這是修改既有的規格，依 D-184 與建構合成一張 `law+build:`。檔案已經是 `legislated`、執行器已經是閘門，`coverage.txt`、`manifest.txt` 都不用改，所以沒有修法 ③。
3. **頁面規格 §5.3（P-3）**：batchId 那一列保留，備註改成「不提供：後端沒有這個參數（api-spec §9.5），見 D-185」。§5.3 其他還沒做的欄位不動。
4. **另外兩件事列進題目清單（P-4）**：「專案代碼」要輸入完整的 projectId（草稿 F-4），以及 §5.3 其他建議的篩選欄位（草稿 F-5）。這次不做。
5. **漏網（P-5）**：不記。前端律法當時明文不管「篩選有沒有作用」（D-170 第 8 點），後端律法沒有這個參數、後端也沒有。
6. **寫條文與做建構時多決定的事**：
    1. **篩選列的說明文字**從「支援最小必要的專案與批次精準查詢；資料範圍仍以角色授權為準。」改成「依專案代碼查詢；資料範圍仍以角色授權為準。」。這句不在規格裡，執行器不檢查。
    2. **規格開頭的說明**：「篩選有沒有作用……不在這一份」改成只把「專案代碼要輸入完整的 projectId」與重跑的兩件事排除；批次代碼由 UI007-PAGE-11 管。
    3. **原有的一個單元測試**（`sampling-batch-list-page.component.spec.ts`，比對 `getBatches` 的參數）拿掉 `batchId: undefined`。

### Relationship / Evidence

- **起因**：題目清單「還沒有立題的事項」第 29 項（草稿 113 的 F-5，D-170 第 8 點）。負責人 2026-12-16：「繼續下一項」。
- **現況**（草稿 126 第二節）：在 `SamplingControllerApiTest` 暫時加一個測試，送 `GET /sampling-batches?batchId=NO-SUCH-BATCH`，回 `200`、`totalElements: 1`，是那個本院唯一的批次。量完已刪。前端照樣送 `batchId`，並顯示「批次：…」，下面是沒有篩選的清單。沒有別的頁面以網址帶 `batchId` 進 UI-007。
- **對照權威文件**（草稿第三節）：`api-spec.md` §9.5 沒有 `batchId`；頁面規格 §5.3 是「建議篩選欄位」，權威較低。前端多做了一個後端接不到的欄位，不是後端漏做。
- **建構在本機先做過一次**（2026-12-16，分支在 `claude/draft-126` 的頭上）：
  - 規格先寫、程式沒改時執行器 30 個測試 6 個紅：第 22、24、25、26 列（網址帶 `batchId` 的四列）與兩個固定的測試。理由是預期的：`batchId=B9` 被交給查詢、顯示「批次：B9」、篩選列有「批次代碼」、「重置」寫進網址的有 `batchId: ''`。第 23 列（只有 projectId）原本就過。
  - 改程式之後：前端單元測試 1008 個全過，typecheck、契約檢查通過，Playwright 22 通過、3 略過。後端沒有改。
- **弄壞實驗**（同日，本機，`docs/harness/126-batch-id-filter-mutations.tsv`）：4 個，每次跑這份規格的執行器，都抓到：篩選列加回欄位（1 紅）、頁面讀網址的 `batchId` 交給查詢（4 紅）、加回「批次：」標籤（4 紅）、「重置」多帶 `batchId`（1 紅）。每個做完都還原。
- **與既有裁決的關係**：D-170（UI007-PAGE-05 的狀態標籤不變；第 8 點的「篩選有沒有作用」，批次代碼這一件由本條收掉）、D-183（「查詢」「重置」回到第一頁，LISTPAGE-05，不變）、D-086 第 11 點（時間區間不在後端，不變）、D-184（PR 的安排）。
- **守不到的**：執行器的服務與 Router 是假的；沒有在真的瀏覽器接真的後端看過。「專案代碼」的篩選效果不在規格裡（第 4 點）。

### Mapping

- 本修法（`law+build: D-185`，一張）：`specs-ui/batch-list-page/rules.yaml`、`ui-rules.generated.ts`、執行器 `sampling-batch-list-page.ui-rules.spec.ts`；建構：`batch-filter-bar.component.ts`、`sampling-batch-list-page.component.ts`、`sampling-batch-list-page.component.spec.ts`、`sampling.service.ts`；文件：頁面規格 §5.3、`specs-ui/README.md`、草稿 126 與弄壞實驗紀錄、題目清單

## D-186 — UI-007 的整理：輸入框顯示網址的專案、空的專案不寫進網址、標題與說明文字

### Status

`accepted`（2026-12-16，負責人對 `docs/harness/127-batch-list-tidy-draft.md` P-1～P-8 的裁決：「草稿127照建議裁決」）

### Decision

點號對應草稿的題號（第 n 點是 P-n）。寫條文與做建構時多決定的事列在第 9 點，請負責人在簽章時確認。

1. **沒有用到的欄位（P-1 選 A）**：頁面不再算 `role`、不交給查詢與表格；`batch-table` 拿掉 `role` 輸入；`SamplingBatchQueryCriteria` 拿掉 `role`、`hospitalId`。院區由後端依登入者決定（`api-spec.md` §9.5，D-047）。行為不變，不立規則。
2. **輸入框顯示網址的專案（P-2 選 A）**：篩選列的專案輸入框顯示網址的 `projectId`（開頁與網址改變時）；按「查詢」送出的是輸入框裡的字。規則 UI007-PAGE-12。
3. **空的專案不寫進網址（P-3 選 A）**：專案是空的時，按「查詢」「重置」把 `projectId` 從網址拿掉（`null`），不留空字串。D-185 執行器裡「重置」寫 `''` 的固定測試改成 `null`。條件沒變時按「查詢」不重查，**維持**，列進題目清單。
4. **給開發者看的字（P-4 選 A）**：
   - 頁首上方的「UI-007 抽選批次列表」拿掉。
   - 篩選區的說明改成「依專案查詢；資料範圍依登入者的院區與授權。」
   - 清單區的說明改成「依狀態、抽選件數與時間檢視每一次抽選；可前往該批次的案件。」
   - 清單下方的 deferred 提示拿掉。
   - 每一列的按鈕改成「查看詳情（未開放）」（頁面規格 §5.5）。

   這些字不進規則。
5. **標題（P-5 選 A）**：「抽選批次列表」，與頁面規格 §5.1、頁面清單一致。寫進 UI007-PAGE-02，由執行器的固定測試檢查（三種登入者）。
6. **骨架畫面與「沒有批次」時的重置按鈕（P-6）**：這次不做，併進題目清單第 59 項（讀取中與重查時的畫面）。
7. **律法（P-7）**：
   - `specs-ui/batch-list-page/`：UI007-PAGE-02 加標題；新規則 UI007-PAGE-12。
   - 範例表加一欄 `project_input`：原有 26 列由網址的 `projectId` 決定，另加 1 列。
   - 執行器：每一列檢查輸入框；D-185 的「重置」固定測試改成 `null`；另加五個固定的測試：空白的「查詢」、帶專案直接按「查詢」、三種登入者的標題。
   - 修改既有的規格，依 D-184 與建構合成一張 `law+build:`。檔案已經是 `legislated`、執行器已經是閘門，沒有修法 ③。
8. **漏網（P-8）**：不記。這幾件從草稿 113 起就在題目清單上；D-185 照程式寫「重置」寫 `''` 時，沒有權威文件談到這件事。
9. **寫條文與做建構時多決定的事**：
    1. **頁面不再注入 `ActorContextService`**：它只用來算 `role`。metadata 視角仍由 `AccessControlService` 決定（UI007-PAGE-01），身分改變時頁面由外層元件重新建立（D-182），都不受影響。
    2. **執行器打開頁面後多等一次 `whenStable`**：`ngModel` 把值寫進輸入框是非同步的，不等就讀不到輸入框的字。對其他列沒有影響（30 列原本的檢查照舊通過）。
    3. **原有的單元測試**：拿掉 `component.role` 與查詢條件裡的 `role`；「清單下方的 deferred 提示」那一個改成檢查畫面上沒有「deferred」，而且不開詳情的流程。Playwright：按鈕的字、標題，與 demo 流程裡的兩處標題。

### Relationship / Evidence

- **起因**：題目清單「還沒有立題的事項」第 33 項（草稿 113 的 F-8、F-9、F-11，D-170 第 8 點）。負責人 2026-12-16：「繼續下一項」。
- **現況**（草稿 127 第二節）：探測用的 Karma 測試（真的 Router，量完已刪）。
  - 開 `/b?projectId=P1` 時，輸入框是空的，但篩選標籤是「專案：P1」。
  - 這時不輸入直接按「查詢」，網址變成 `?projectId=&tab=FAILED`，專案的篩選消失。
  - 「重置」留下 `?projectId=`。
  - 條件沒變時按「查詢」，讀清單的次數不變。
- **對照權威文件**（草稿第三節）：頁面規格 §5.1、`ui-page-inventory.md` 的標題是「抽選批次列表」；§5.5 要「未開放文案」；`api-spec.md` §9.5 院區由後端決定。沒有權威文件談到「重置」留空字串或輸入框不顯示網址的值。
- **建構在本機先做過一次**（2026-12-16，分支在 `claude/draft-127` 的頭上）：
  - 規格先寫、程式沒改時，執行器 36 個測試 9 個紅，理由都是預期的：三種登入者的標題、「重置」寫 `''`、兩個新的固定測試、三列輸入框是空的。
  - 改程式之後：前端單元測試 1014 個全過，typecheck（含 e2e）、契約檢查通過，Playwright 22 通過、3 略過。後端沒有改。
- **弄壞實驗**（同日，本機，`docs/harness/127-batch-list-tidy-mutations.tsv`）：4 個，每次跑這份規格的執行器，都抓到：
  - 頁面不把專案交給篩選列（4 紅）；
  - 寫回空字串（2 紅）；
  - 空的時沿用之前的專案（1 紅）；
  - 標題改回舊的（3 紅）。

  每個做完都還原。
- **與既有裁決的關係**：D-170（UI007-PAGE-02 只加標題，次標題不變）、D-185（UI007-PAGE-11 不變；它的「重置」固定測試改成 `null`）、D-183（「查詢」「重置」回到第一頁，不變）、D-182（身分改變重新建立頁面，不變）、D-169（UI007-ROW-01「查看詳情」永遠停用，只改字）、D-181（讀取中不顯示清單，不變）。
- **守不到的**：
  - 執行器的 Router 是假的。改了之後另用真的 Router 探測過一次（量完已刪）：開 `/b?projectId=P1&tab=FAILED` 時輸入框是 P1；直接按「查詢」，網址不變、仍帶 `projectId: P1`；按「重置」後網址是 `/b?tab=FAILED`，沒有留下 `projectId=`。這個探測沒有放進閘門。
  - 說明文字沒有測試守。
  - 沒有在真的瀏覽器接真的後端看過。

### Mapping

- 本修法（`law+build: D-186`，一張）：
  - 律法：`specs-ui/batch-list-page/rules.yaml`、`specs-ui/README.md`、`ui-rules.generated.ts`、執行器 `sampling-batch-list-page.ui-rules.spec.ts`。
  - 建構：`sampling-batch-list-page.component.ts`、`.html`、`.spec.ts`，`batch-filter-bar.component.ts`、`batch-table.component.ts`、`batch-row-actions.component.ts`、`sampling.service.ts`，`e2e/src/app.e2e.spec.ts`、`e2e/src/demo-support/demo-flow.ts`。
  - 文件：頁面規格 §5.3 的補充，草稿 127 與弄壞實驗紀錄，題目清單。

## D-187 — 評分分布：已結案案件的初審分數與最終分數，換算成百分制分十組；不遮罩（D-055 第 6 點的例外）

### Status

`accepted`（2026-12-16，負責人對 `docs/harness/128-score-distribution-draft.md` 的回答：白板的 H-1～H-6、N-1～N-3，以及「換算成百分制」）

### Decision

1. **做這個功能**：解除 D-143 第 2 點的延後。新增一支查詢 `GetScoreDistribution`，與儀表板摘要（`GetDashboardSummary`）分開；`DashboardSummary` 與匯出的 `summary` 不變，仍然只有件數與比率。
2. **兩個分數都要（H-1）**：輸出兩組分布。初審分數用被固定的那份初審提交的分數，最終分數用案件的 `finalScore`（RC-INV-03）。不經複審結案的案件兩個分數相同。
3. **只算已結案的案件（H-2）**：`status = CLOSED`，經過複審結案與不經複審結案的都算；其他狀態與已取消的不計入。輸出帶範圍內已結案的件數 `closedCases`。
4. **量尺（H-3）**：分數先換算成百分制再分組。
   - 滿分是案件所用評分表各題「`maxScore` × `weight`」的總和；百分制的分數 = 分數 ÷ 滿分 × 100，四捨五入到兩位小數。滿分 10 的評分表等於乘以 10。
   - 十個區間，每個 10 分：0～10、10～20、…、90～100。左含右不含；100 算在最後一個區間。
   - 換算之後不同專案的分數可以加在一起，所以 `projectId` 是選填。
   - 滿分是 0 的評分表：案件不計入兩組分布，另外輸出沒有計入的件數 `excludedCases`。
5. **角色（H-5）**：`HOSPITAL_MANAGER`、`AUDITOR`。`SYSTEM_ADMIN` 不能執行（`ROLE_DENIED`）：一個範圍只有一件結案時，分布等於那一件的分數範圍，而 `SYSTEM_ADMIN` 不取得案件的分數（D-033、D-100）。因此查詢沒有院區的輸入，只統計操作者院區的案件（D-042）。
6. **不遮罩，是 D-055 第 6 點的例外（H-6、N-1）**：操作者是某一案目前或歷史上的複審醫師時（例如之後以 `AUDITOR` 或 `HOSPITAL_MANAGER` 登入），那一案照常計入，初審分數那一組也看得到。
   - 理由：分布只含已結案的案件，複審已經送出，也不可能再被指派（D-055 第 6 點第一項）；輸出只有區間與件數，沒有逐案的資料。
   - **範圍只限這支查詢**。D-033 對逐案的輸出（案件詳情、提交明細、修訂歷程、匯出的資料列、稽核的 `detail`）不變，結案後也不解除。
   - 接受的後果：一個區間只有一件、而操作者剛好複審過那一件時，他看得到那一件的初審分數落在哪一個 10 分的區間。
   - 查詢不寫入初審讀取者紀錄，不遞增案件版本，不發事件。
7. **其餘條件照儀表板**：`from`、`to` 只給一個、或 `from` 不早於 `to` 是 `BAD_REQUEST`；期間依案件的建立時間，`from` 含、`to` 不含；`projectId` 不檢查是否存在。
8. **品質線與分數的量尺另立一題（N-2）**：題目清單第 31 題。現行「固定的初審分數 > 品質線」的比較（RC-FIX-S1）本裁決不改。負責人：品質線代表合格；滿分先訂為 100。第 31 題用本裁決第 4 點的「滿分」定義。
9. **「低於品質線打回讓醫師重寫」（N-3）**：負責人說明的流程，規格與程式都沒有。列進題目清單「還沒有立題的事項」第 67 項，屬不屬於本系統還沒有裁決。
10. **分批**（照 D-101 的做法）：
    - 修法 PR 一（本裁決）：`usecases.yaml`（RC-SCD-01～12）、use case 層的範例（建構前是紅的，列進已知失敗清單）、`http.yaml` 的新端點 `GET /reports/score-distribution`（整個端點標 `transition: D-187`）、涵蓋清單登記建構 PR 要建立的檔案。
    - 後端的建構 PR：use case、`ReportController` 的入口、RC-SCD-12 的測試。
    - 修法 PR 二：`http.yaml` 拿掉 `transition`、加上走 HTTP 的範例、RC-SCD-12 的測試列進律法清冊、涵蓋清單裡沒有用到的列刪掉。
    - 前端（UI-015 加一區）：先修 `specs-ui/dashboard-page/` 與頁面規格，再建構。選了專案或沒選都顯示；本版只用數字，不畫圖。`SYSTEM_ADMIN` 看不到這一區。品質線要不要標在畫面上，到前端那一張再定。
11. **評分題目的權重不可為負**（負責人 2026-12-16，在簽章前回答「選 B，權重不可為負」）：現在評分表只檢查 `maxScore` 不為負，`weight` 沒有檢查（讀程式得知，沒有實測），所以滿分與百分制可能超出 0～100。在評分表加「權重不可為負」的規則另立一題（題目清單第 32 題），不在本裁決。在那之前，有負權重的評分表算出來的百分制不在 0～100 時放哪一組，本裁決不定義。

### Relationship / Evidence

- **起因**：需求書 §8.8、§12.6；D-143 第 2 點（延後）；題目清單「還沒有立題的事項」第 23 項。負責人 2026-12-16 拿它當第一次「從便利貼開始」的試走，經過記在草稿 128 第七節。
- **對照權威文件**：這不是照程式立法（沒有程式）。對照的是需求書與既有裁決：D-033、D-055 第 6 點（第 6 點是明文的例外）、D-042（院區）、D-057（期間）、D-087（儀表板的條件）、D-100（`SYSTEM_ADMIN`）。`permission-matrix.md` 的 UI-015 補充與 §5.1 的說明隨本修法修改。
- **驗證**（本機，JDK 17）：見修法紀錄的 `reason`。新的準備步驟（三個已結案的案件）先以既有的查詢試跑過；評分分布的範例因為沒有這支 use case 而失敗，與已知失敗清單相同。**範例的預期值沒有對程式跑過**（程式還不存在），是照規則手算的：5 ÷ 20 = 25、10.00 ÷ 20 = 50、20 ÷ 20 = 100。
- **沒有驗證的**：建構怎麼寫（由案件怎麼找到評分表的滿分；涵蓋清單登記的檔案名稱沒有試寫過）；負權重見第 11 點。
- **建構與收尾**（2026-12-16）：建構 #493（`GetScoreDistributionUseCase`、`ReportController`、RC-SCD-12 的測試）；不交給建構者的保留範例 11/11 通過（草稿 128 第七節第四段）。修法 PR 二拿掉 `transition`、加上 3 個走 HTTP 的範例、把 `ScoreDistributionSideEffectsIntegrationTest` 列進律法清冊。建構者在負權重時把百分制夾到第一或最後一組，第 11 點不定義，等第 32 題。
- **守不到的**：第 6 點「範圍只限這支查詢」是文字，沒有閘門阻止之後的查詢援引這個例外；RC-SCD-12 由建構 PR 的測試守，那支測試在修法 PR 二之前不是律法。

### Mapping

- `specs/review-case/usecases.yaml`（`GetScoreDistribution`、`ScoreBucket`）、`specs/review-case/examples.yaml`、`specs/review-case/http.yaml`
- `law/coverage.txt`、`services/quality-inspection-service/known-test-failures.txt`
- `docs/02-ddd/permission-matrix.md`、`docs/03-contracts/api-spec.md` §15.3、`docs/05-ui/ui-page-spec-ui015儀表板頁.md` §9
- 草稿 `docs/harness/128-score-distribution-draft.md`；`docs/harness/25-topic-backlog.md`（第 31 題、第 32 題、「還沒有立題的事項」第 23、67 項）

## D-188 — 改了律法要連帶改的清單寫進流程文件；回報「只差簽章」之前等 CI 全部跑完

### Status

`accepted`（2026-12-16，負責人：「寫進流程文件，列進題目清單，前端與後端應該都會有類似的情境」）

### Decision

1. **流程文件**：`AGENTS.md` 新增 §5.0.3，用一張表列出「改了某個律法，同一張 PR 要連帶改的清單或產生的檔案」，前端與後端共 7 組，每一組寫出依據的裁決與漏了由哪一個 CI 擋。`CLAUDE.md` 的 Key rules 加一行指向它。
2. **回報的時機**：修法 PR 要等 PR 上的 CI 全部跑完，除了 `law-check` 的簽章那一項以外都通過，才回報「只差簽章」，不只憑本機跑過的檢查。
3. **讓 `law-check` 自己檢查這些搭配**：列為題目清單第 33 題，另走草稿；本裁決不改判決程式。
4. 表裡的規定本身不變，各自仍以原來的裁決為準（D-060、D-099 第 4、6 點、D-113、D-120、D-168 第 8 點）；§5.0.3 只是整理。

### Relationship / Evidence

- **起因**：D-187 的修法 #491 改了 `http.yaml`，沒有在 `contract-lag.txt` 登記新端點（D-099 第 4 點）。本機跑過 `spec_lint`、`law_check` 與後端的 `./gradlew check` 都通過，本機沒有安裝前端套件，前端的契約檢查沒有跑；回報「只差簽章」之後，PR 上的 `frontend-check` 才紅。簽章之前補上（#491 的提交 `3457d223`）。
- 這個規定只寫在 D-099 與清單的檔頭，`AGENTS.md`、D-101 的新端點三步驟都沒有提，`law-check` 也不檢查。
- **沒有驗證的**：§5.0.3 的 7 組是讀 `law/manifest.txt` 的 `baseline` 與 `spec` 項目、CI 的設定與各清單的檔頭整理的，可能不完整；完整的盤點是第 33 題的工作。

### Mapping

- `AGENTS.md` §5.0.3、`CLAUDE.md`、`docs/harness/25-topic-backlog.md`（第 33 題）

## D-189 — 評分題目的權重要大於 0；發布時再檢查一次；評分分布超出 0～100 的分組立法

### Status

`accepted`（2026-12-16，負責人對草稿 130 P-1～P-4 的回答：P-1「修改時擋＋發布再查」、P-2「不可以，要大於 0」、P-3「沿用既有代碼」、P-4「不改資料，夾法立法」）

### Decision

1. **權重要大於 0**（P-2；D-187 第 11 點原本說「不可為負」，負責人進一步決定 0 也不可以）：新增不變式 SS-INV-08。沒有輸入時仍是 1（SS-UPD-S3）。
2. **修改草稿時擋**（P-1、P-3）：`UpdateScoreSheetDraft` 的 `addItems`、`updateItems` 有給 `weight` 而不大於 0，是 `VALIDATION_ERROR`（SS-UPD-15），與 `maxScore` 小於 0（SS-UPD-06）同一步檢查。
3. **發布時再檢查一次**（P-1、P-3）：草稿裡有任何一題的權重不大於 0，`PublishScoreSheetVersion` 拒絕，`SCORE_SHEET_NOT_PUBLISHABLE`（SS-PUB-04），在 SS-PUB-02 之後檢查。這是給本裁決生效之前已經存下的草稿用的；生效之後用 use case 做不出這種草稿，由測試守（`ScoreSheetWeightTest`，列進律法清冊）。
4. **已經存在的資料不改**（P-4）：
   - 不寫資料修正；從資料庫載入時不檢查權重（拒絕會讓既有的案件打不開）；資料庫不加 check constraint（既有資料可能讓 migration 失敗）。
   - 已發布的評分表若有負權重，評分分布的百分制可能超出 0～100：小於 0 算在第一個區間，大於 100 算在最後一個區間，查詢不失敗（RC-SCD-13）。這是 #493 建構者自行採用的做法，本裁決把它立法；由 `GetScoreDistributionUseCaseTest` 守，列進律法清冊。
   - 正式環境有沒有權重不大於 0 的題目沒有查，由負責人或維運查一次；有的話另外裁決。
5. **前端**：沒有編輯評分表的畫面，不受影響。錯誤代碼沿用既有的，契約與前端落後清單不變。
6. **一張 `law+build`**（D-184，修改既有的規格 `specs/score-sheet/`、`specs/review-case/`）。

### Relationship / Evidence

- **起因**：D-187 第 11 點、題目清單第 32 題；草稿 130。
- **現況**（草稿 130 第一節）：`ScoreItem` 只檢查 `maxScore` 不為負；`weight` 沒有範圍檢查，規格也沒有。這是規格的空白，不是漏網（程式照規格做，規格沒說）。
- **與既有裁決的關係**：D-050（SS-UPD、SS-PUB 的規則）、D-187（第 11 點把這件事交給本裁決；RC-SCD-13 補在 D-187 的查詢）。專案的初審／複審權重（RP-INV-02）是另一回事，不變。
- **沒有驗證的**：正式環境的既有資料（第 4 點）。

### Mapping

- `specs/score-sheet/model.yaml`（SS-INV-08）、`usecases.yaml`（SS-UPD-15、SS-PUB-04）、`examples.yaml`
- `specs/review-case/usecases.yaml`（RC-SCD-13）、`examples.yaml`（`not_covered`）
- `law/manifest.txt`（`ScoreSheetWeightTest`、`GetScoreDistributionUseCaseTest`）
- 建構：`ScoreItem`、`ScoreSheetDefinition`
- 草稿 `docs/harness/130-score-item-weight-not-negative-draft.md`；題目清單第 32 題

## D-190 — 品質線改成百分制：1～100 的整數；固定初審時把分數換算成百分制再比

### Status

`accepted`（2026-12-17，負責人對草稿 132 的回答：Q-1「品質線改成百分制」、Q-3「不進複審」、Q-4「加上百分制分數」、Q-6「交給全新的建構者」；Q-2、Q-5 照建議，負責人 2026-12-17「同意Q2和Q5」）

### Decision

1. **品質線是百分制**（Q-1、Q-5）：專案的 `qualityThreshold` 是 1～100 的整數。修改 D-046 第 3 點（原本是「1～10，暫定」）；超出範圍或不是整數仍是 `VALIDATION_ERROR`（RP-CRT-03、RP-UPD-04）。草稿可以是 null、發布時必填（D-046 第 1、2 點）不變。
2. **固定初審時換算成百分制再比**（Q-1）：被固定那份提交的分數 ÷ 案件所用評分表的滿分 × 100，四捨五入到兩位小數（HALF_UP），大於品質線才進複審（RC-FIX-S1、RC-T-05）。滿分的定義與換算同 D-187 第 4 點（RC-SCD-07）。D-187 第 8 點交給本題的事由此解決。
3. **等於品質線不進複審**（Q-2）：維持「大於」。負責人 2026-12-16：「高於品質線代表可以進入第二關複審」。
4. **滿分是 0 不進複審**（Q-3）：沒有百分制可以比，視同不大於品質線，留在 `INITIAL_REVIEW_COMPLETED`，與品質線沒有設定的處理相同（RC-FIX-S2、RC-T-04）。不改評分表的發布規則。
5. **紀錄帶拿來比的數字**（Q-4）：
   - 事件 `ReviewCaseEscalatedToRereview` 多一個 `initialPercentScore`（兩位小數）；`initialScore` 仍是原始分數（RC-FIX-S5）。
   - 稽核 `CASE_ESCALATED_TO_REREVIEW` 的 `detail` 改成 `{"score":原始分數,"percentScore":百分制分數,"threshold":品質線}`（RC-FIX-S8）。
   - 手工送複審（RC-SND-S2）沒有比較，`initialPercentScore` 與 `qualityThreshold` 一樣沒有值。
   - `INITIAL_REVIEW_COMPLETED` 的 `detail`（RC-SUB-S6）不變。
6. **既有資料**：沒有正式環境（負責人 2026-12-17），不處理。範例裡的品質線照新量尺重算：
   - `low_score_completed_case` 的品質線 5 → 25（初審 5 ÷ 20 = 25.00，等於品質線，結果與原本相同）。
   - 其他品質線 5 的專案，初審都是滿分（百分制 100），結果不變。
7. **前端**：沒有建立或編輯專案的畫面；`qualityThreshold` 的型別仍是 `int`，契約與前端落後清單不變。評分分布的品質線（草稿 131）在本裁決之後做。
8. **一張 `law+build`**（D-184，修改既有的規格 `specs/review-project/`、`specs/review-case/`）。程式交給沒有參與立法的建構者（Q-6）；不交給建構者的保留範例放在 repo 外。
9. **寫條文時多決定的細節（不在負責人的選項裡）**，請負責人在簽章時確認：
   1. 事件欄位的名稱 `initialPercentScore`、稽核欄位的名稱 `percentScore`。
   2. 手工送複審的事件沒有 `initialPercentScore`（第 5 點）。
   3. 範例的拆法：`low_score_completed_case` 拆成「建立專案」與「評分表與初審」兩段，讓品質線 24、25 的兩個案件共用後一段；`zero_full_marks_closed_case` 拆出還沒固定的 `zero_full_marks_completed_case`，品質線改成 1。
   4. 律法清冊裡的兩支測試（`EventDetailCharacterizationTest`、`RereviewSliceEventPropertiesTest`）寫死了事件的建立方式與 `detail`，跟著改：`onFix` 在 `initialScore` 與 `qualityThreshold` 之間多一個參數 `initialPercentScore`，事件多一個 `getInitialPercentScore()`（手工送複審是 null）。這兩支是律法，建構者不能改，所以事件的這個寫法由本裁決定下。
   5. 自動進複審的稽核 `detail` 在結案前會被遮罩（D-071），所以 `percentScore` 只在已結案案件的範例裡看（初審 20 ÷ 20 = 100.00）；品質線 24 的範例看事件的 `initialPercentScore`（25.00）。

### Relationship / Evidence

- **起因**：題目清單第 31 題（D-046 的 Pending「初審總分的量尺未定」、草稿 128 的 N-2）；草稿 132。
- **現況**（草稿 132 第二節）：`ReviewCase.fixInitialReview` 直接比原始分數與品質線，同一條線在不同滿分的評分表上意思不同。這是已立法而且範例全綠的規則，因為範例裡的分數不是滿分就是剛好等於品質線，看不出量尺的問題。
- **對照權威文件**：`api-spec.md` §7.1 與 `domain-events.md` 的範例品質線 80，與本裁決的量尺相符；`api-spec.md` 的抽選執行脈絡寫的「1～10 的整數」隨本修法改。
- **與既有裁決的關係**：修改 D-046 第 3 點；D-031、D-054（固定時才判斷）不變；D-187 第 4、8 點（滿分的定義、本題）。
- **沒有驗證的**：示範資料（`LocalStandaloneDemoDataSeed` 的品質線 8）由建構者照新量尺調整。

### Mapping

- `specs/review-project/usecases.yaml`（RP-CRT-03、RP-UPD-04）、`examples.yaml`
- `specs/review-case/usecases.yaml`（RC-FIX-S1、S2、S5、S8，RC-SND-S2）、`model.yaml`（RC-T-04、RC-T-05）、`examples.yaml`
- `services/quality-inspection-service/src/test/java/.../domain/EventDetailCharacterizationTest.java`、`RereviewSliceEventPropertiesTest.java`（律法清冊的測試，第 9 點之 4）
- `docs/02-ddd/domain-events.md` §6.5、`docs/03-contracts/api-spec.md`（抽選執行脈絡的品質線）
- 建構：`ReviewProject`（範圍）、`FixInitialReviewUseCase`（換算）、`ReviewCaseEscalatedToRereviewEvent`（欄位與 `detail`）、示範資料
- 草稿 `docs/harness/132-quality-line-scale-draft.md`；題目清單第 31 題
