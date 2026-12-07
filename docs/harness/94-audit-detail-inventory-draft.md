# 草稿 94：其餘稽核 action 的 `detail` 盤點

狀態：**已裁決**（2026-12-07）。負責人：「N1~N6 依照建議裁決」。條文是 D-145。本文件不是律法。

來源：草稿 93 的 M-4；負責人 2026-12-07：「M4 另外盤點補完」。題目清單第 26 題。

這一份接在 D-144（修法 PR #363）之後。D-144 已經替 10 種 action 立了 `detail` 的規則；這裡盤點剩下的 22 種。都是照程式現況補規則，所以有「對照權威文件」一節（D-128）。沒有找到程式違反已立法規則的地方，不記漏網。

## 盤點的方法

程式裡每一個事件類別把 `entityType` 與 action 寫死，全部找出來是 32 種（讀程式）。`detail` 的內容是在 `specs/review-case/examples.yaml` 暫時加範例、執行 `AcceptanceExamplesTest`、讀失敗訊息裡的實際值，再還原檔案（2026-12-07，分支疊在 #363 上）。下表「實測」欄沒有打勾的只有一列。

## 已經有規則的 10 種（D-144 之後）

| entityType | action | 規則 |
|---|---|---|
| `ReviewCase` | `REASSIGNED` | RC-RAS-S3 |
| `ReviewCase` | `RETURNED` | RC-RET-S3 |
| `ReviewCase` | `CANCELLED` | RC-CAN-S3 |
| `ReviewCase` | `INITIAL_REVIEW_FIXED` | RC-FIX-S6 |
| `ReviewCase` | `REREVIEWER_ASSIGNED` | RC-ARR-S3、RC-RRR-S4 |
| `ReviewCase` | `REREVIEW_REVISED` | RC-RVR-S5 |
| `ReviewCase` | `CASE_ESCALATED_TO_REREVIEW` | RC-SND-S2（只有手工的那一半；自動的在下表） |
| `ReviewSubmission` | `DRAFT_SAVED` | RC-DRF-S4、RC-RDR-S3 |
| `ReviewSubmission` | `REVISED` | RC-RVI-S4、RC-RVR-S5 |
| `ReviewProject` | `SCORE_SHEET_BOUND` | RP-BND-S3 |

## 還沒有規則的 22 種

「範例」欄是現在有沒有範例直接比對這個 `detail` 的字串。

### `ReviewCase`（8 種，加上自動進複審的那一半）

| action | 實測的 `detail` | 實測 | 範例 | 結案前遮罩 |
|---|---|---|---|---|
| `ASSIGNED` | `{"reviewerId":"u-r1","dueAt":"2026-11-26T23:59:59Z"}` | ✓ | 有 | 否 |
| `INITIAL_REVIEW_STARTED` | `{"reviewerId":"u-r1","submissionId":…}` | ✓ | 沒有 | 沒有查 |
| `INITIAL_REVIEW_COMPLETED` | `{"projectId":…,"submissionId":…,"reviewerId":"u-r1","totalScore":20,"qualityThreshold":5}` | ✓ | 只斷言遮罩 | 是（既有範例） |
| `CASE_ESCALATED_TO_REREVIEW`（自動） | `{"score":20,"threshold":5}` | ✓ | 只斷言遮罩 | 是（既有範例） |
| `REREVIEW_STARTED` | `{"submissionId":…}` | ✓ | 沒有 | 沒有查 |
| `REREVIEW_SUBMITTED` | `{"rereviewScore":20,"finalScore":20.00}` | ✓ | 有 | 是 |
| `CASE_CLOSED_AFTER_REREVIEW` | `{"submissionId":…}` | ✓ | 沒有 | 不適用（已結案） |
| `CASE_CLOSED_WITHOUT_REREVIEW` | `{"finalScore":5}` | ✓（既有範例） | 有 | 不適用（已結案） |
| `REOPENED` | `{"reviewerId":"u-r1","dueAt":"2026-11-26T23:59:59Z"}` | ✓ | 有 | 否 |

### `ReviewSubmission`（1 種）

| action | 實測的 `detail` | 實測 | 範例 |
|---|---|---|---|
| `SUBMITTED` | `{"caseId":…,"totalScore":20,"reviewerId":"u-r1"}`；複審的提交相同，`reviewerId` 是複審醫師 | ✓ | 有（初審的） |

### `ReviewProject`（5 種）

| action | 實測的 `detail` | 實測 | 範例 |
|---|---|---|---|
| `CREATED`、`DRAFT_UPDATED`、`VERSION_PUBLISHED`、`ACTIVATED`、`DEACTIVATED` | 沒有 `detail`（null） | ✓ | 沒有 |

### `SamplingBatch`（5 種）

| action | 實測的 `detail` | 實測 | 範例 |
|---|---|---|---|
| `STARTED` | `{"projectId":…,"executionMode":"MANUAL"}` | ✓ | 沒有 |
| `CANDIDATES_PREPARED` | `{"populationCount":1,"eligibleCount":1,"excludedCount":0}` | ✓ | 沒有 |
| `CASES_SELECTED` | `{"selectedCount":1}` | ✓ | 沒有 |
| `COMPLETED` | `{"projectId":…,"selectedCount":1,"populationCount":1,"eligibleCount":1,"excludedCount":0}` | ✓ | 沒有 |
| `FAILED` | 讀程式是沒有 `detail`（null） | 做不出來 | 沒有 |

`FAILED`：沒有任何行為會產生失敗的批次（D-086 第 1、2 點），所以實測不到。重試的批次（`executionMode` 是 `RETRY`）沒有另外實測。

### `ScoreSheetDefinition`（3 種）

| action | 實測的 `detail` | 實測 | 範例 |
|---|---|---|---|
| `DRAFT_CREATED`、`DRAFT_UPDATED`、`VERSION_PUBLISHED` | `{"projectId":…}` | ✓ | 沒有 |

## 看到的不一致（不是錯）

1. **鍵的名稱不統一**：自動進複審的 `detail` 用 `score`、`threshold`；初審完成的用 `totalScore`、`qualityThreshold`，是同一組值。
2. **`SCORE_SHEET_BOUND` 的 `scoreSheetId`**：值其實是評分表版本 id。D-090 第 4 點已經裁決沿用。
3. **`CASE_CLOSED_AFTER_REREVIEW` 不帶 `finalScore`**，`CASE_CLOSED_WITHOUT_REREVIEW` 帶。複審路徑的分數在前一筆 `REREVIEW_SUBMITTED`。
4. **`ASSIGNED` 帶 `dueAt`，`REREVIEWER_ASSIGNED` 不帶**：D-144 第 5 點已經裁決照現況。

## 對照權威文件（D-128）

| 項目 | 權威文件怎麼說 | 與程式是否一致 |
|---|---|---|
| `detail` 的格式 | `domain-events.md` §2a（D-098）：鍵的順序是寫出的順序；分數照 `BigDecimal` 的寫法 | 一致（`finalScore` 是 `20.00`，`totalScore` 是 `20`） |
| 帶分數的 action | D-071 第 1 點列出 `INITIAL_REVIEW_COMPLETED`（`totalScore`、`qualityThreshold`）、`CASE_ESCALATED_TO_REREVIEW`（`score`、`threshold`）、`REREVIEW_SUBMITTED`（`rereviewScore`、`finalScore`）、`CASE_CLOSED_WITHOUT_REREVIEW` | 一致。鍵的名稱不統一是 D-071 就記下的現況 |
| `REOPENED` | `domain-events.md` §6.13：`{"reviewerId":"…","dueAt":"…"}` | 一致 |
| `CASE_CLOSED_WITHOUT_REREVIEW` | `domain-events.md` §6.14：`{"finalScore":…}` | 一致 |
| `ASSIGNED` 的 `dueAt` | D-072：改成帶時區的寫法 | 一致（`…Z`） |
| `COMPLETED` | D-068：五個鍵，`projectId`、`selectedCount`、`populationCount` 在前，`eligibleCount`、`excludedCount` 接在後面 | 一致 |
| `CANDIDATES_PREPARED`、`CASES_SELECTED` | D-067、`domain-events.md` §5.2、§5.3 只寫事件的欄位，沒有寫 `detail` | 文件沒有說；`detail` 的鍵與事件的計數欄位同名 |
| 其餘（`INITIAL_REVIEW_STARTED`、`REREVIEW_STARTED`、`CASE_CLOSED_AFTER_REREVIEW`、`SUBMITTED`、`STARTED`、`ReviewProject` 的五種、`ScoreSheetDefinition` 的三種） | 沒有找到寫 `detail` 內容的地方 | 文件沒有說，只有程式。我只搜尋了 `domain-events.md` 與 decision-log 裡的關鍵字，沒有逐條讀完 |

## 建議

| 題號 | 內容 | 建議 |
|---|---|---|
| N-1 | 要補哪些 | **A（建議）**：21 種全部照現況補（`FAILED` 除外，見 N-3）：每一種在發出它的 use case 加一條「稽核 `detail` 是…」的規則，各有一個範例。已經有範例的 5 種（`ASSIGNED`、`REOPENED`、`REREVIEW_SUBMITTED`、`CASE_CLOSED_WITHOUT_REREVIEW`、`SUBMITTED`）只補規則，範例的 `basis` 加上新規則。**B**：只補帶業務資料的，`ReviewProject` 那五種沒有 `detail` 的不立規則 |
| N-2 | 沒有 `detail` 的五種（`ReviewProject`） | **A（建議）**：立一條規則「這五種稽核紀錄沒有 `detail`」，範例用 `absent` 斷言。之後有人加上 `detail` 就要修法。**B**：不立；加 `detail` 不算違反 |
| N-3 | `SamplingBatch` 的 `FAILED` | 不立規則（做不出範例，行為本身也列在 `deferred_behaviors`）。等失敗的批次有行為產生時一起立 |
| N-4 | 鍵的名稱不統一（`score`／`threshold`） | **A（建議）**：照現況立法，不改名。改名要改程式，既有的稽核紀錄不會回填，同一種 action 會有兩種格式。**B**：改成 `totalScore`、`qualityThreshold`（要建構 PR，並決定舊紀錄怎麼辦） |
| N-5 | `EventDetailCharacterizationTest` | **A（建議）**：不動。全部補完之後它與範例重複，但它還守著範例做不出來的值（null、`FAILED`、數字的各種寫法）。**B**：列為律法路徑 |
| N-6 | 分批 | 全部照建議時：一張修法 PR（裁決 D-145），不用改程式。規則分在四個目錄（`review-case`、`review-project`、`sampling-batch`、`score-sheet`），新範例大約 16 個 |

## 守不到的

- `detail` 的規則寫的是鍵與順序；數字的寫法（`20` 與 `20.00`）只由範例裡出現的那幾個值守。
- `FAILED`、重試批次的 `STARTED`（`executionMode` 是 `RETRY`）沒有實測。
- `INITIAL_REVIEW_STARTED`、`REREVIEW_STARTED` 在結案前會不會被遮罩沒有查；寫範例時會實測。
- 這份盤點是「程式有哪些事件類別」。之後新增事件而沒有補規則，沒有閘門會擋（`spec_lint` 不知道程式有哪些 action）。
