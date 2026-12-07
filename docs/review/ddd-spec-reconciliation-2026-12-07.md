# DDD 文件對問題側規格的逐條對照（2026-12-07）

> 唯讀查證，沒有改任何律法、程式或 DDD 文件。`main` = `0caf5b2`（#352 之後）。
> 本文件不是律法，也不是裁決；列出的每一項都還沒有人決定要不要處理。

## 一、結論

- `docs/02-ddd/` 六份文件的規範性陳述，大部分在 `specs/` 有對應的規則。五份回報合計約 400 條歸為「已涵蓋」（各份自己切分的約數，沒有逐條複核）。
- **沒有找到「DDD 與 spec 直接相反、又沒有任何裁決」的硬矛盾**。找到的不一致幾乎都是 DDD 沒有跟著較新的裁決更新。
- 真正要負責人看的有三類，共 17 項（第三節）：
  - 程式有做、spec 沒有規則守住的行為：8 項
  - DDD 寫了、spec 與程式都沒有、也沒有裁決或延後登記：4 項
  - 裁決沒有明說的不一致：5 項
- 另外：DDD 過期 19 處（第四節）、已經登記的延後 11 項（第五節）、登記本身過期 4 處（第六節）。

## 二、做法與限制

五個唯讀的查證工作各讀一部分 DDD 文件全文，逐條到 `specs/`、`decision-log.md`、後端程式找對應，分成：已涵蓋、不一致（有裁決解釋的算 DDD 過期）、spec 沒有、不屬於問題側。回報之後，第三節的每一項再由主 session 對照原文核對；核對的結果寫在「核對」欄。

| DDD 文件 | 行數 | 已涵蓋（約） | DDD 過期 | spec 沒有 | 不屬於問題側（約） |
|---|---|---|---|---|---|
| `application-service.md` | 484 | 86 | 8 | 7 | 40 |
| `domain-events.md` | 1208 | 35 個事件裡的 29 個 | 2，另有 3 段流程敘述 | 4 個事件 | 未細列 |
| `domain-model.md` | 661 | 160 | 3 | 25（其中 10 項已登記） | 14 |
| `state-machine.md` | 275 | 狀態 19、轉移 28、其他約 30 | 2 | 3 | — |
| `permission-matrix.md` | 245 | 頁面矩陣 50 格、動作矩陣 18 列等 | 3 | 3 | 前端的部分沒有對照 |
| `context-map.md` | 544 | 13 | 3 | 6（其中 3 項已登記） | 45 |

限制：

- 「已涵蓋」只確認有規則說同一件事，**沒有逐條確認那條規則有範例**，也沒有二次複核每條的語意。
- `examples.yaml`（review-case 4592 行）只用關鍵字搜尋，沒有全文讀。
- `decision-log.md` 用關鍵字搜尋加上讀命中的裁決，沒有通讀；「找不到裁決」是搜尋的結果，可能有漏。
- 沒有執行任何測試。程式只讀了與落差有關的檔案。
- `permission-matrix.md` 裡屬於前端的部分（頁面進入、按鈕隱藏）沒有對照前端程式。
- `docs/03-contracts/`（api-spec、persistence-model）不在這次的範圍。

## 三、要負責人看的 17 項

### 3.1 程式有做、spec 沒有規則（行為只受建構者自己的測試保護）

| # | 事項 | DDD／裁決 | spec | 程式 | 核對 |
|---|---|---|---|---|---|
| 1 | **案件生命週期的院區範圍**：別院的人讀不到 | `permission-matrix.md` §8「跨院 deny」；D-042 | `GetCaseLifecycle` 的 guards 只有 `RC-G-01`，`RC-LCY-01`～`05` 沒有院區；沒有跨院的範例 | `GetCaseLifecycleUseCase.java:31-32` 案件存在時 `requireReadScope` | 已核對 |
| 2 | **稽核軌跡的院區範圍**：不是 `SYSTEM_ADMIN` 只看本院，輸入的 `hospitalId` 不採用 | 同上 | `ListAuditTrails` 有 `hospitalId` 輸入，`RC-AUD-01`～`05` 沒有院區規則。案件列表、儀表板、匯出、批次列表都有對應的規則 | `ListAuditTrailsUseCase.java:31` `readScopeHospitalId` | 已核對 |
| 3 | **修訂歷程的歷史複審身分拒絕**（D-035、D-055 的 fail-closed） | `application-service.md:474`、`permission-matrix.md:222-224` | 案件詳情有 `RC-DET-03`，提交明細以 `RC-SBD-01` 引用；`GetRevisionHistory` 沒有對應的拒絕規則，`RC-VIS-01` 的 when 排除了這類人但沒有寫結果；矩陣範例沒有這一列 | `ReviewReadAccessPolicy.java:82-86` 三支查詢共用，有拒絕 | 已核對 |
| 4 | **固定者與固定的提交**（`initialFixedBy`、`initialFixedSubmissionId`） | D-054 第 2 點；`state-machine.md:68` | `model.yaml` 只有 `initialFixedAt` | `ReviewCase.java:50-51` 有寫入 | 已核對。沒有任何查詢輸出這兩個欄位，所以目前觀察不到 |
| 5 | **手工送複審的事件**：`triggeredBySubmissionId`、`qualityThreshold` 是 null | D-069；`domain-events.md:546-559` | `RC-SND-S2` 只寫 `caseId`、`projectId`；範例沒有斷言這兩個欄位 | 回報說有傳 null | spec 已核對；程式沒有核對 |
| 6 | **`updatedAt` 何時推進**（D-037：成功變更才推進、相同草稿不動、不倒退） | `application-service.md:479`、`domain-model.md:661` | `deferred_behaviors` 只說哪個查詢輸出它，沒有規則寫它何時改變 | 回報說兩個 repository 有做 | spec 已核對；程式沒有核對 |
| 7 | **幾種稽核 detail 的內容**：`REVISED`、`REREVIEW_REVISED`、改派複審（`reassignment`）、綁定評分表（`scoreSheetId`）、複審草稿的 `totalScore`（D-106） | `domain-events.md` §4.1b、§6.6、§7.1、§8 | 回報用關鍵字在規則與範例找不到逐字比對 | — | **沒有核對**，回報自己標中等把握 |
| 8 | **`AuditEntry` 型別少一個欄位**（spec 內部不一致，與 DDD 無關） | — | `output_types` 的 `AuditEntry` 沒有 `actorUserName`；同檔的 `visible_to`（1727、1787 行）與 `http.yaml`（240、497 行）都有 | `AuditTrailEntry` 有 | 已核對 |

第 1～3 項是讀取授權，D-128 的漏網紀錄裡同一類出現過（E-01、E-02）。

### 3.2 DDD 寫了、spec 與程式都沒有，也沒有裁決或延後登記

| # | 事項 | DDD | 核對 |
|---|---|---|---|
| 9 | **`ReviewCaseCreated` 事件**：抽選建立案件時發出 | `domain-events.md` §6.1（424 行）、356、1071；`domain-model.md:366` | 已核對：`specs/`、程式、`decision-log.md` 都搜尋不到這個名稱。`SB-EXE-S2` 的 source 還引用 §6.1。抽選的範例用完整清單斷言只有四個批次事件 |
| 10 | **評分分布**：報表要統計的四項之一 | `context-map.md:176` | 已核對：儀表板只有三個比率與四個件數；程式與 decision-log 搜尋不到 |
| 11 | **通知**：待審、複審、提醒 | `context-map.md:249-259`；`application-service.md:366-370` | 沒有核對（回報：spec 與程式都搜尋不到）。DDD 把它定為外部下游，可能本來就不屬於問題側 |
| 12 | **四個屬性**：批次的 `messageLog`；案件的 `departmentId`、`reviewTargetRef`、`medicalRecordIdentity` | `domain-model.md:246-249、309-312` | 已核對：`specs/` 與程式都沒有，延後清單也沒列。`medicalRecordIdentity` 可能只是改名成 `sourceCaseKey`，沒有裁決說明 |

### 3.3 裁決沒有明說的不一致

| # | 事項 | 兩邊各說什麼 | 核對 |
|---|---|---|---|
| 13 | **`revisionNo` 的唯一性** | `domain-model.md:423`「同一案件、同一階段、同一 `revisionNo` 不得重複」；`persistence-model.md:561、742、844` 列了唯一鍵。D-081（`RC-STI-S5`）讓重開後改派的新醫師另建一份 `revisionNo = 1` 的草稿，同案同階段會有兩筆。D-081 沒有提這條不變量 | 已核對：migration 沒有這個唯一約束；spec 沒有唯一性的規則 |
| 14 | **修正時提交者不符的代碼** | `permission-matrix.md:182` 列 `REVISION_ACTOR_MISMATCH`；spec 用 `NOT_SUBMISSION_OWNER`（`RC-RVI-04`、`RC-RVR-05`） | 已核對：decision-log 2734 行寫「要不要改用，等複審立法」，之後沒有再提這個名稱。D-083 的全文沒有讀 |
| 15 | **非本案的醫師能不能讀案件生命週期** | `permission-matrix.md:201` 標為待確認，暫視為 UI-010／UI-014 的讀取能力（那就應該限本人）；spec 與程式開放本院五個角色，沒有「本案醫師」的檢查 | 已核對程式（`GetCaseLifecycleUseCase.java:28-32`）。帶分數的 detail 有遮罩 |
| 16 | **`AUDITOR` 的多院區授權** | `permission-matrix.md:80`「authorized hospitals」（複數，D-009）；spec 一律用操作者的單一院區 | 沒有核對。單一院區時不矛盾 |
| 17 | **`application-service.md` 的權威順序** | 443-451 行把「需求書」排在 decision log 之前；`CLAUDE.md` 是 decision-log 第一 | 已核對 |

## 四、DDD 過期（有裁決，改 DDD 文件就好，不用改 spec）

> 後續（2026-12-07）：第三節第 1、2、3、15 項由 D-142 處理，第 9、10、13、14、16 項由 D-143 處理。本節的各處與第 17 項已經改進 DDD 文件；`context-map.md:60、398` 的 `projectVersionId`、下面兩段（檢查順序、缺少的 §11 標題）沒有動。表中的行號是寫報告當時的。

| DDD 位置 | 過期的內容 | 推翻它的裁決 |
|---|---|---|
| `domain-events.md:144` | 專案由非啟用轉為啟用才發事件 | D-090 第 3 點（沒有變更的成功也發） |
| `domain-events.md:1025` | `ReviewSubmissionRevised` 的範例有 `triggeredBy` | D-083 第 5 點（同一節 1031 行已改，範例沒改） |
| `domain-events.md` §4.7 | `ScoreSheetFrozen` | D-094 第 2 點（不做） |
| `domain-events.md` §9.1、§9.2、§14 | 固定的事件名稱 unknown；結案發 `ReviewCaseClosed`；閾值事件不得用於手工送複審 | D-054、D-069、D-080 |
| `domain-model.md:331` | 案件關聯結論 | D-084 第 9 點 |
| `domain-model.md:415、634-646` | 固定的技術表示 unknown、不新增欄位 | D-054 第 2 點 |
| `state-machine.md:70` | 送複審由 `managerAssignRereviewer` 觸發 | D-069（`SendToRereview`、`AssignRereviewer` 分開） |
| `state-machine.md:269` | 重複固定的回應 unknown | D-054 第 7 點 |
| `permission-matrix.md:78-79、84` | 醫師只看得到自己被指派的案件 | D-108 第 6 點（列表看得到本院全部；詳情仍限本人） |
| `permission-matrix.md:229、240` | metadata 八欄，含 `latestRevisionSummary` | D-094 第 9 點（同檔 233 行已更正，本文沒改） |
| `permission-matrix.md:164` | 固定初審 binding unknown | D-054 |
| `context-map.md:153、402` | 案件帶 `ruleSnapshotRef` | D-083 第 10 點、D-084 第 9 點 |
| `context-map.md:158` | 審查側輸出 conclusion | D-084 第 9 點 |
| `context-map.md:60、398` | 案件帶 `projectVersionId`、專案版本管理 | D-094 第 1、3 點（回報自己標不確定該算過期還是已涵蓋） |
| `application-service.md:37-38` | 所有 use case 都要院區檢查 | D-047（`SYSTEM_ADMIN` 的讀取例外） |
| `application-service.md:115-131` | 抽選的 `mode`、抽樣與排除 | D-086 第 6～8 點 |
| `application-service.md:116、159` | 重跑的輸入叫 `previousBatchId`；提交初審帶 `submissionId` | D-086 第 3 點、D-058 |
| `application-service.md:158、207、248` | 草稿與修正的輸入有 `attachments` | D-085 第 12 點 |
| `application-service.md:328、455-469` | 多角色授權、use case 名稱 unknown | D-107、D-054、D-053、D-069 |

另有 `application-service.md:39` 的檢查順序（先身分後狀態）與 spec 多支 use case 的順序（先狀態後身分）不同；D-053、D-054 的錯誤代碼表支持 spec，但 DDD 那一句可能只是實作指引，回報標不確定。

`application-service.md` 的章節從 §10.2 直接跳到 §11.1，§11 的標題不見了。

## 五、已經登記的延後（不是新發現）

| 事項 | 登記在哪裡 |
|---|---|
| 母體來源的介接 | D-086 第 1 點；題目清單第 1 題 |
| 抽選失敗（`FAILED`、`SamplingBatchFailed`） | D-086 第 1 點；`sampling-batch/model.yaml` 的 `deferred_*` |
| 重跑的成功路徑 | D-086 第 2 點 |
| 抽樣比例、排除條件、分層、八個 policy 屬性、生效期間 | D-086 第 6 點；`review-project/model.yaml` 的 `deferred_attributes` |
| 規則快照的完整內容與用途 | D-011、D-086 第 8 點、D-094 第 4 點 |
| 附件（`attachFile`、`ReviewAttachmentAdded`） | D-085 第 12 點 |
| `visibilityRule`、CONDITIONAL 必答的求值 | D-014、D-085 第 7 點 |
| 「已發布」與「已被採用」 | `score-sheet/OPEN-QUESTIONS.md`（專案那一邊同型的用詞差異沒有登記） |
| `scoreType` 的意義與 `weight` 的範圍 | `score-sheet/OPEN-QUESTIONS.md` |
| 初審總分的量尺；綁定時版本是否要已發布 | `review-project/OPEN-QUESTIONS.md` |
| 同時寫入的競爭 | D-045（樂觀鎖回 `CONFLICT`）。spec 有 `CONFLICT` 的範例（`review-case/examples.yaml` 5 處），`ReviewCaseEntity` 有 `@Version`；「真正同時」沒有規則，是已知的剩餘風險 |

## 六、登記本身過期

| 位置 | 問題 |
|---|---|
| `specs/score-sheet/OPEN-QUESTIONS.md:28` 與「建立新的草稿版本」兩列；`specs/review-project/OPEN-QUESTIONS.md` 的「建立新草稿版本」 | 仍列為未決，但 D-094 第 1、2 點已經裁決不開放改版、`freezeVersion` 不做（`score-sheet/model.yaml:118` 已經照改） |
| `specs/review-submission/model.yaml:60` | 附件的出處寫「D-085 第 11 點」，裁決原文是第 12 點 |
| `specs/README.md:18` | 現況表仍寫「改派、修正、不經複審結案、取消、退回還沒有立法」，這些已由 D-080、D-082、D-083 立法 |
| `specs/sampling-batch/model.yaml:80` | `deferred_transitions` 只列 `SAMPLING→FAILED`；`state-machine.md` 與程式的 `fail()` 另外允許從 `STARTED`、`COLLECTING_CANDIDATES` 失敗（沒有核對） |

這四處都在律法路徑裡，要改得開修法 PR。

## 七、對應是間接的（不算落差，供判斷）

- 「未發布版本不得抽選」沒有單一規則，由 `RP-ACT-03`（未發布不能啟用）加 `SB-EXE-01`（未啟用不能抽選）組合保證；D-068、D-094 第 6 點決定不另立規則。
- 「開始複審、提交複審需初審已固定」靠狀態可達性保證，沒有明文規則。
- 「草稿保存不改變案件主狀態」靠沒有對應的轉移保證。
- `ReviewCase` 的屬性表只列 8 個；`batchId`、`projectId`、`finalScore` 等只出現在輸出欄位或規則文字。`ReviewSubmission` 沒有屬性區段。
- 六個事件的規則只寫出 DDD「最低必要欄位」的一部分；其中四個有裁決明定（D-066 第 2 點、D-067 第 3 點、D-076），其餘欄位由稽核 detail 的範例守。

## 八、spec 有、DDD 沒有

數量多，是後來的裁決加的，DDD 沒有跟上，不逐條列。主要的：`SendToRereview`、`CloseRereview`、`FixInitialReview` 與各種列表、查詢共 20 支 use case；D-122（別人的草稿只有作者讀得到）；D-108、D-109、D-135（`assignedToMe`、`awaitingMyAction`）；D-071 的稽核遮罩；專案與評分表所有命令與查詢的角色；`permission-matrix.md` 完全沒有 `GetCaseLifecycle`、`ListAuditTrails` 的角色。

## 九、建議的下一步

由負責人決定，這裡只是整理：

1. 第 1～3 項（讀取授權沒有律法）最接近既有的漏網類型，可以合成一份草稿立法，並依 D-128 判斷要不要記進漏網紀錄。
2. 第 9、10、13、14、15 項需要負責人裁決業務上要哪一邊。
3. 第四、六節是整理文件：第四節只改 `docs/`；第六節要一張修法 PR。
4. 第 7 項先補核對再決定。
