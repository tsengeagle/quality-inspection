# 草稿 92：DDD 對照留下、要負責人選哪一邊的五件事

狀態：**已裁決（D-143，2026-12-07）**。負責人對 K-1～K-7 全部照建議裁決。本文件不是律法。

來源：題目清單「還沒有立題的事項」第 19 項（`docs/review/ddd-spec-reconciliation-2026-12-07.md` 第三節第 9、10、13、14、16 項）。題目清單第 24 題。

## 查到的事實（2026-12-07，`main` = `fb36370`）

這五件都是「文件之間、或文件與程式之間說法不同」，不是程式違反已立法的規則，不記漏網（`AGENTS.md` §5.0.2）。除了註明的以外，都是讀文件與程式得到的，沒有實測。

### 一、`ReviewCaseCreated` 事件

| 項目 | 現況 | 出處 |
|---|---|---|
| DDD | §6.1 定義這個事件：`createFromSelection(...)` 成功、`caseId` 成立時發布。§5.3 的補充寫「實際 case entity 建立後，仍可再發」（「可」不是「必須」）。§9.1 的流程以它開頭 | `domain-events.md` 356、424-437、1071；`domain-model.md` 366 |
| 規格 | `ExecuteSampling` 只發四個批次事件；範例用完整清單斷言，等於正面規定抽選時沒有第五個事件。`SB-EXE-S2`（每一筆建立一個案件）的 source 引用了 §6.1 | `specs/sampling-batch/usecases.yaml` 116、125-128 |
| 程式 | 沒有這個事件類別。案件由 `ExecuteSamplingUseCase`、`RetrySamplingBatchUseCase` 呼叫 `ReviewCase.createFromSampling` 建立，不發事件。所以案件自己的稽核紀錄沒有「建立」這一筆，從指派開始；建立時間在案件的 `createdAt` | `application/sampling/` |
| 裁決 | `decision-log.md` 搜尋不到 `ReviewCaseCreated`。D-066、D-086 立法抽選時沒有提 | — |

### 二、評分分布

| 項目 | 現況 | 出處 |
|---|---|---|
| 需求書 | 查詢與報表的項目列了「評分分布」；驗收條件 12.6「可查詢審查完成率、逾期率、評分分布與複審率」 | `0_品質審查系統規格草案.md` 221、392 |
| DDD、頁面清冊 | 都列了 | `context-map.md` 176；`ui-page-inventory.md` 542 |
| 頁面規格 | UI-015 把它列在「不屬於本頁處理的事項」：後端沒有分數相關欄位，「若要加入，需先另行裁決後端契約與遮罩規則」 | `ui-page-spec-ui015` §9 |
| 規格與程式 | 儀表板只有四個件數與三個比率 | `GetDashboardSummary`；D-087 |
| 裁決 | D-055 的說明：統計摘要只有件數與比率，不含分數（當時是描述現況，不是裁決不做） | `decision-log.md` 2100 |

需求書的權威高於 DDD 與契約，所以這是「需求有、還沒做、也沒有登記延後」。

### 三、`revisionNo` 的唯一性

| 項目 | 現況 | 出處 |
|---|---|---|
| DDD、資料模型 | 「同一案件、同一階段、同一 `revisionNo` 不得重複」；資料表的關鍵約束 unique `(case_id, stage, revision_no)` | `domain-model.md` 423；`persistence-model.md` 561、742、844 |
| 裁決 | D-081 第 2 點：重開後改派，新醫師開始初審時另建一份提交（`RC-STI-S5`，`DRAFT`、`revisionNo = 1`），原本的草稿維持 `DRAFT`、不作廢不刪除。同案同階段因此有兩筆 `revisionNo = 1`。D-081 沒有提到這條不變量 | `decision-log.md` D-081 |
| 規格 | 沒有唯一性的規則。`RS-INV-01`、`RS-INV-03` 只說起始值是 1、修正時加 1 | `specs/review-submission/model.yaml` |
| 程式 | migration 沒有這個唯一約束 | `V1__baseline_schema.sql` |
| 實際的影響 | 重複只會發生在「被留下的舊草稿」與新的那一串之間。舊草稿的醫師已經不是受指派的人，不能再保存或提交；修訂歷程不列草稿（D-119）。送出過的提交（`SUBMITTED`、`SUPERSEDED`）之間，依建立的方式不會重複：修正只能從目前有效的那一份加 1 | 讀規則得到的 |

### 四、修正時提交者不符的錯誤代碼

| 項目 | 現況 | 出處 |
|---|---|---|
| 裁決 | D-053、D-054 的代碼表：「操作者不是這份有效結果的提交者」是 `NOT_SUBMISSION_OWNER`。D-083 立法修正時沿用。更早有一行「修正已提交的複審要不要改用 `REVISION_ACTOR_MISMATCH`，等複審立法」，之後沒有再提 | `decision-log.md` 1988、2037、2734 |
| 契約 | 修正初審、修正複審的端點都寫 `403 NOT_SUBMISSION_OWNER`。但 §4.2 的代碼總表還列著 `REVISION_ACTOR_MISMATCH` | `api-spec.md` 1561、1679、183 |
| 規格與程式 | `RC-RVI-04`、`RC-RVR-05` 是 `NOT_SUBMISSION_OWNER`；不是受指派的複審醫師是 `NOT_ASSIGNED_REREVIEWER`（`RC-RVR-02`） | `specs/review-case/usecases.yaml` |
| 測試情境、權限矩陣 | TS-RV-002、TS-RV-004 寫 `403 REVISION_ACTOR_MISMATCH`；`permission-matrix.md` §8 列 `REVISION_ACTOR_MISMATCH` / `SUBMISSION_NOT_OWNED_BY_ACTOR` | `test-scenarios.md` 560、599；`permission-matrix.md` 182 |
| 沒有人用的代碼 | `REVISION_ACTOR_MISMATCH`、`REVISION_NOT_ALLOWED`、`SUBMISSION_STAGE_MISMATCH` 三個在 `specs/`、後端、前端都搜尋不到，只留在 `api-spec.md` §4.2 的總表 | `git grep` |

### 五、`AUDITOR` 的多院區授權

| 項目 | 現況 | 出處 |
|---|---|---|
| 裁決 | D-009：「`AUDITOR` 不具預設跨院全域查詢權，只能查詢授權院區或授權範圍內資料」。沒有定義授權怎麼給、一個人能不能有多個院區 | `decision-log.md` D-009 |
| 權限矩陣、契約 | 「authorized hospitals only」「授權範圍內」 | `permission-matrix.md` 80；`api-spec.md` 多處 |
| 規格 | 院區一律是操作者的那一個院區（`RC-G-03`、D-042）。`AUDITOR` 與 `HOSPITAL_MANAGER` 的院區判斷相同 | `specs/` |
| 程式 | 操作者只有一個院區：部署設定的 `quality-inspection.hospital-id` 優先，其次是登入憑證裡的 `hospital_id`（單一值）。沒有「授權院區清單」的來源 | `TzJwtParser.java` 104-115；`ActorContext` |

單一院區的情況下，規格與 D-009 不矛盾（稽核員只看得到自己那一個院區）。差別在「一個稽核員被授權看兩個以上的院區」目前做不到。

## 建議

| 題號 | 內容 | 建議 |
|---|---|---|
| K-1 | `ReviewCaseCreated` | **A（建議）：不發**。抽選一次建立多筆案件，批次的四個事件已經記下誰在何時抽選、抽中幾筆；案件有 `createdAt` 與 `batchId` 可以追到批次。目前沒有任何流程需要逐案的建立事件。要改的：`domain-events.md` §6.1 標為不採用（保留標題）、§5.3 的補充與 §9.1 的流程、`domain-model.md` 366；`SB-EXE-S2` 的 source 拿掉 §6.1（規格的修改，要修法）。**B**：發。每建立一個案件發一筆，案件的稽核紀錄多一筆「建立」；要新增事件、規則、範例與建構，大批次時稽核紀錄的筆數跟著增加 |
| K-2 | 評分分布 | **B（建議）：登記為延後，另立題目**。做之前要先裁決四件事：算哪個分數（初審分數或 `finalScore`）、哪些案件算進去（只有結案的？）、怎麼分組（1～10 逐分或分段）、遮罩（D-055 第 6 點對匯出的限制適不適用；件數少的時候分布等於逐案的分數）。現在登記在題目清單，`ui-page-spec-ui015` §9 已經寫了同樣的話。**A**：現在就做（那就先回答上面四件事，我再起草）。**C**：不做，那要改需求書 12.6。這一題是產品上的取捨，我沒有依據判斷急不急 |
| K-3 | `revisionNo` 的唯一性 | **A（建議）：把唯一性的範圍寫明是「送出過的提交」**。新不變量 `RS-INV-07`：同一案件、同一階段，送出過的提交（`SUBMITTED`、`SUPERSEDED`）`revisionNo` 不重複；`DRAFT` 不在此限（D-081 留下的舊草稿）。加一個範例：重開後改派、新醫師提交之後，修訂歷程的初審只有一筆 `revisionNo = 1`。`domain-model.md` 423 與 `persistence-model.md` 三處跟著改寫。不加資料庫約束（現在也沒有）。不用改程式。**B**：改派後的新草稿編成 2。要改程式；但舊草稿從來沒有送出，歷程會從 2 開始。**C**：改派時把舊草稿作廢。與 D-081 第 2 點相反 |
| K-4 | 修正的錯誤代碼 | **A（建議）：維持 `NOT_SUBMISSION_OWNER`**，D-053、D-054、D-083 與 `api-spec.md` 的端點說明已經一致。只改文件：TS-RV-002 改成 `403 NOT_SUBMISSION_OWNER`；TS-RV-004 的前提是「不是受指派的複審醫師」，改成 `403 NOT_ASSIGNED_REREVIEWER`；`permission-matrix.md` §8 那一列改成 `NOT_SUBMISSION_OWNER` / `SUBMISSION_NOT_OWNED_BY_ACTOR`；`api-spec.md` §4.2 的總表拿掉三個沒有人用的代碼。**B**：修正改用 `REVISION_ACTOR_MISMATCH`，要修法、改程式 |
| K-5 | `AUDITOR` 的多院區 | **A（建議）：現階段把 D-009 的「授權院區」定為登入脈絡的那一個院區**，寫成裁決，`permission-matrix.md` 80 加註。一個稽核員看多個院區要等登入端能提供授權院區的清單，登記在題目清單，與母體來源一樣等外部條件。**B**：現在就立題做多院區。要先確定授權清單從哪裡來（登入憑證或本系統自己維護） |
| K-6 | 分批 | 全部照建議時：一張修法 PR（裁決 D-143；`RS-INV-07` 與一個範例；`SB-EXE-S2` 的 source；DDD、契約、測試情境、資料模型、題目清單同步）。不用改程式，沒有建構 PR。範例的預期值先在本機實測再送 |
| K-7 | 題目清單 | 「還沒有立題的事項」第 19 項在修法 PR 合併後標完成；K-2、K-5 延後的部分各列一項 |

## 守不到的

- K-1 選 A 之後，「抽選時沒有第五個事件」由既有範例的完整清單守；DDD 的文字只是文件。
- K-3 的 `RS-INV-07` 只有一個範例（重開後改派那一條路）；「修正只能從目前有效的那一份加 1」由既有的 `RS-INV-03` 與修正的規則守。沒有資料庫約束。
- K-4 只改文件，沒有閘門檢查文件裡的錯誤代碼是否存在於規格。
