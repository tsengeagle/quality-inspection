# 草稿 105：沒有規則說它的值的 9 個輸出欄位（題目清單第 28 題）

狀態：**已裁決**（負責人 2026-12-14：O-1、B-1、B-2、T-1～T-3「同意建議」）。條文是 D-161。本文件不是律法。

來源：D-160 第 4 點。補輸出欄位的值的斷言時，有 9 個欄位沒有規則說它的值應該是什麼，照程式現況寫斷言等於把還沒決定的行為立法，所以另外立題（負責人 2026-12-13：「甲類另外立題」）。

| 欄位 | 在哪裡 | 個數 |
|---|---|---|
| `initialReviewContext.blocked`、`rereviewContext.blocked` | `GetReviewCaseDetail`（案件詳情；初審、複審作業頁也讀這支） | 2 |
| `owner` | `GetReviewCaseDetail` | 1 |
| `startedAt`、`finishedAt` | `GetSamplingBatchDetail`、`ExportSamplingBatchResult`（`detail.`）、`ListSamplingBatches`（`content.`） | 6 |

做法：每個欄位寫出「程式現在怎麼做」（實測）、「權威文件怎麼說」，再建議規則。規則定了，修法 PR 補規則與斷言；斷言都寫在既有的成功範例裡。

## 一、查到的事實（2026-12-14，`main` = `21e84adf`）

### 1.1 實測的方法

在 `specs/review-case/examples.yaml`、`specs/sampling-batch/examples.yaml` 暫時加 10 個範例，斷言故意寫錯的值，跑 `./gradlew test --tests "*AcceptanceExamplesTest*"`（Windows、JDK 17），從失敗訊息讀出實際值，跑完 `git checkout` 還原，沒有提交。下表的「實際」都來自這次執行。

### 1.2 `blocked`

| 操作者、案件 | `initialReviewContext` | `rereviewContext` |
|---|---|---|
| 初審醫師 u-r1，案件剛指派、還沒開始初審 | `pageMode` = `NEW_INITIAL_REVIEW`，`blocked` = **false** | （沒有斷言） |
| 初審醫師 u-r1，複審已提交（`REREVIEW_IN_PROGRESS`） | `READONLY_BLOCKED`，`blocked` = **true** | `blockedReason` = `ROLE_DENIED`，`blocked` = **true** |
| 複審醫師 u-rr1，同上 | `blockedReason` = `ROLE_DENIED`，`blocked` = **true** | `blocked` = **false** |
| 管理者 u-m1，同上 | `blocked` = **true** | `blocked` = **true** |
| 複審醫師 u-rr1，結案（`CLOSED`） | （沒有斷言） | `blocked` = **true** |

程式（`GetReviewCaseDetailUseCase`，讀程式）：兩個脈絡都是先算 `blockedReason`，`blocked = blockedReason != null`；`blocked` 為 true 時 `pageMode` 一律是 `READONLY_BLOCKED`，為 false 時是另外三種模式之一。三者永遠一致，沒有其他來源。

現有的規則 RC-DTC-01～03 寫了 `pageMode`、`blockedReason`、`allowedActions`，沒有寫 `blocked`。

分派作業頁（`GetCaseAssignmentContext`）也有 `blocked`，範例已經斷言過值（`assignment_context_of_a_returned_case_is_blocked` 等），但它的規則同樣只寫 `pageMode`、`blockedReason`，沒有寫 `blocked`。D-160 的檢查列不到它，因為已經有斷言。

### 1.3 `owner`

| 操作者、案件 | `owner` |
|---|---|
| 初審醫師 u-r1，案件剛指派 | **true** |
| 初審醫師 u-r1，複審已提交 | **true** |
| 複審醫師 u-rr1，複審已提交 | **true** |
| 複審醫師 u-rr1，結案 | **true** |
| 管理者 u-m1 | **false** |
| 稽核 u-au1 | **false** |
| 初審醫師 u-r1 寫了草稿、案件退回、重開、改派給 u-r2 之後 | 讀不到：`ACCESS_DENIED`（訊息是「outside the actor's assignment/submission scope」；推測是只寫過草稿不算提交過，沒有查規則），`owner` 談不上 |

程式（讀程式）：`owner = 操作者的 userId 等於案件的 reviewerId 或 rereviewerId`。不看這次採用的角色、案件狀態、投影。

**沒有實測的**：同時具備 `HOSPITAL_MANAGER` 與 `REVIEWER` 的使用者被指派為本案初審醫師、以管理者身分讀的情形。照程式是 true（只比 userId），沒有跑過。

前端（`case-detail-page.component.ts` 第 274 行）用它決定案件詳情頁的模式：不是結案或取消、不是管理角色時，`owner` 為 true 或角色是 `AUDITOR` 就是 `ROLE_LIMITED`，否則唯讀。

`owner` 是 D-088 照程式登記進 HTTP 契約、D-148 補進輸出欄位表的，從來沒有規則。

### 1.4 `startedAt`、`finishedAt`

| 情形 | `startedAt` | `finishedAt` |
|---|---|---|
| 在 `clock_start`（`2026-11-19T17:00:00+08:00`）執行抽選，讀詳情 | `2026-11-19T09:00:00Z` | `2026-11-19T09:00:00Z` |
| 同上，讀匯出的 `detail` | `2026-11-19T09:00:00Z` | `2026-11-19T09:00:00Z` |
| 時鐘推進一小時再執行一次，讀列表第一筆（新的那一個） | `2026-11-19T10:00:00Z` | `2026-11-19T10:00:00Z` |

程式（`ExecuteSamplingUseCase`，讀程式）：一開始取一次 `now`，`SamplingBatch.start(…, now)` 與 `batch.complete(now)` 用同一個值，整個執行在一個交易裡。所以 `COMPLETED` 的批次兩個時間永遠相同。

已經有規則的部分：

- 進行中的批次（`STARTED`、`COLLECTING_CANDIDATES`、`SAMPLING`）`finishedAt` 是 null（D-121）。現在沒有任何行為會留下進行中的批次，只有 HTTP 測試直接存進去才觀察得到（#282）。
- `FAILED` 的批次：沒有任何行為會產生（D-086 第 1 點延後）。
- 列表「依開始時間由新到舊」（SB-LST-04）：用到 `startedAt` 排序，但沒有說它的值是什麼。

## 二、對照權威文件（D-128）

| 文件 | 說了什麼 | 與程式 |
|---|---|---|
| 需求書 `0_品質審查系統規格草案.md` §9.4 抽選批次 | 欄位只列「執行時間」一個 | 一致（兩個時間相同，等於只有一個執行時間） |
| `docs/02-ddd/domain-model.md` `SamplingBatch` | `startedAt: datetime`、`finishedAt: datetime?` | 一致 |
| `docs/05-ui/ui-page-spec-ui007抽選批次列表頁.md` | 欄位「開始時間」「結束時間」；§6.3 進行中「finishedAt 可能為空」；範例的回應 `finishedAt` 比 `startedAt` 晚 72 秒與 10 秒 | **範例與程式不同**：程式兩者相同。頁面規格的範例是示意，沒有規則說兩者要不同 |
| `docs/05-ui/ui-page-spec-ui010案件詳情頁.md` 的動作表 | 開始／繼續初審「僅本人」，開始／繼續複審「僅本人」；「assigned reviewer 可見」 | 一致：`owner` 就是「本人」（目前被指派的初審或複審醫師），前端用它決定模式 |
| `docs/05-ui/ui-page-spec-ui012初審作業頁.md`、`ui013` 的「blocked 模式」 | 「案件目前不可執行初審作業」；`READONLY_BLOCKED` 與原因 | 一致：`blocked` 等於 `pageMode` 是 `READONLY_BLOCKED` |
| `docs/02-ddd/state-machine.md` §4.4、`permission-matrix.md` | terminal state 要有 blocked reason、動作 disabled／hidden | 一致 |
| `docs/03-contracts/api-spec.md` §10.2 | 沒有提到 `blocked`、`owner` | 沒有說法 |

沒有找到與程式衝突的規則。唯一不同的是 UI-007 的範例資料（見 T-2）。

## 三、要裁決的

| 題號 | 題目 | 選項 | 建議 |
|---|---|---|---|
| O-1 | `owner` 的值 | **A** 照程式寫成規則：操作者是本案**目前的**初審醫師或複審醫師（`reviewerId` 或 `rereviewerId` 是他）時為 true；與這次採用的角色、案件狀態、投影無關，結案、取消後仍然是 true。**B** 拿掉這個欄位，前端自己比 `reviewerId`、`rereviewerId`（要改契約、前端，另外兩張建構 PR）。**C** 改成別的意思（例如只在未結案時為 true） | **A**。與 UI-010「僅本人」一致；結案、取消時前端本來就先判斷成唯讀，用不到它 |
| B-1 | 作業頁脈絡的 `blocked` | **A** 寫成規則：`blocked` 為 true，若且唯若 `pageMode` 是 `READONLY_BLOCKED`（也就是 `blockedReason` 有值）。兩個脈絡都適用。**B** 不寫規則，登記 `unasserted`（理由：由 `pageMode` 推得） | **A**。它是 `pageMode` 的另一種寫法，一句話就定得下來；不寫的話把它改壞沒有範例會發現 |
| B-2 | 分派作業頁（`GetCaseAssignmentContext`）的 `blocked` | **A** 同一句規則也寫進分派作業頁（範例已經有斷言，只是沒有規則可指）。**B** 這次不動 | **A**。同一個欄位名稱、同樣的意思，規則分兩處不一致反而奇怪 |
| T-1 | `startedAt` 的值 | **A** 執行抽選的那一刻（操作時的時鐘） | **A** |
| T-2 | `COMPLETED` 批次的 `finishedAt` | **A** 照程式：執行在一個交易內完成，`finishedAt` 與 `startedAt` 相同。之後有非同步的執行（題目清單第 1 題，母體來源）再改。**B** 改程式，完成時再讀一次時鐘：正式環境會晚幾毫秒到幾秒，但範例的時鐘是固定的，**範例分不出 A、B**，規則的文字只能寫「不早於 `startedAt`」 | **A**。需求書只有一個「執行時間」；B 改了程式，卻沒有範例守得住差別。UI-007 範例的時間差是示意，不改它（或之後順手改成相同） |
| T-3 | 規則寫在哪、斷言補在哪 | 規則寫在 `ExecuteSampling`（批次的時間是在那裡決定的），詳情、匯出、列表三支查詢的範例各補斷言；`finishedAt` 為 null 與 `FAILED` 維持現在的作法（D-121 的 HTTP 測試、D-086 的延後），不新增範例 | 照這樣 |

## 四、裁決後的修法（預估）

一張修法 PR，不用改程式：

1. `specs/review-case/usecases.yaml`：`GetReviewCaseDetail` 新增兩條規則（`owner`；兩個脈絡的 `blocked`），B-2 選 A 時 `GetCaseAssignmentContext` 的規則補一句。
2. `specs/review-case/examples.yaml`：在既有的成功範例補斷言，每個值至少一個 true、一個 false（例如 `manager_reads_the_full_case_detail` 補 `owner: false` 與兩個 `blocked: true`；`rereviewer_reads_a_blind_case_detail` 補 `owner: true`、`rereviewContext.blocked: false`），`basis` 加上新規則。
3. `specs/sampling-batch/usecases.yaml`：`ExecuteSampling` 新增一條時間的規則。
4. `specs/sampling-batch/examples.yaml`：詳情、匯出、列表的範例補 `startedAt`、`finishedAt`。列表用既有的「兩個批次相隔一小時」那個範例，斷言新的那一筆是推進後的時間。
5. `decision-log.md` 新增裁決；`docs/harness/25-topic-backlog.md` 第 28 題移到完成。

做完之後 `spec_lint` 列出的「沒有斷言過值的欄位」從 90 個變成 81 個，剩下的就是未立題事項第 27 項。

修法時要做弄壞實驗：把 `owner` 的判斷、`blocked` 的算法、`complete(now)` 的時間各改一處，確認對應的範例變紅，再還原。

## 五、不確定的

- ~~O-1 那個「`HOSPITAL_MANAGER` 加 `REVIEWER` 的使用者是本案初審醫師、以管理者身分讀」的情形沒有實測~~。**更正（修法時查到）**：這種多角色讀不到案件詳情（RC-DET-01，範例 `rejects_case_detail_for_a_manager_who_is_also_a_reviewer`）；以 `AUDITOR` 登入的目前複審醫師也讀不到（RC-DET-03）。情形不存在，規則（RC-DTV-07）不寫「與角色無關」。
- 「`blocked` 只是 `pageMode` 的另一種寫法」是讀程式得到的；實測的 6 種情形都一致，其他狀態沒有逐一跑。

## 六、修法的結果（2026-12-14）

| 項目 | 內容 |
|---|---|
| 規則 | RC-DTC-04（作業頁脈絡的 `blocked`）、RC-DTV-07（`owner`）、RC-ACX-07（分派作業頁的 `blocked`）、SB-EXE-S11（批次的兩個時間） |
| 斷言 | 既有的 11 個範例（review-case 8、sampling-batch 3），沒有新增範例 |
| `spec_lint` | 通過；沒有斷言過值的輸出欄位 90 → 81 |
| 驗收範例 | 750 個全部通過（本機 Windows、JDK 17） |
| 弄壞實驗 | 同時改壞五處：`owner` 拿掉複審醫師、初審脈絡的 `blocked` 一律 false、複審脈絡的 `blocked` 反過來、`complete(now)` 晚一秒、分派作業頁結案時 `blocked` 是 false。變紅 8 個，都是這次補斷言的範例，每一處都有範例變紅；其他範例沒有變紅。還原後全綠 |
