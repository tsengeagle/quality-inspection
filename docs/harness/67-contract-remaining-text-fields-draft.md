# 草稿 67：D-115 沒有立的四個欄位（`allowedActions`、`actorRole`、`blockedReason`、`tone`）

狀態：**已裁決**（2026-12-05，負責人指示 C-1～C-9 全部照建議）。條文是 D-118（修法 PR 已合併）；前端的建構 PR 已做（2026-12-05）：重新產生型別、分派頁／初審頁／複審頁／抽選頁改用列舉、載入失敗不再借用 `blockedReason`、訊息的對照表用列舉當鍵、落後清單清空；E-12 的 19 個值也補了經過 HTTP 的測試。第一個建構 PR（#275）沒有做的兩項，負責人 2026-12-05 指示要改，已在第二個建構 PR 做：畫面模型的 `actorRole` 改成契約的列舉（刪掉兩個餵舊別名 `MANAGER` 的頁面測試；metadata 形狀沒有這一欄，歷程頁的畫面模型用 `null` 表示）；初審頁、複審頁每個原因各有一句訊息，對照表用列舉當鍵。本文件不是律法；題號只在本文件使用（C-1～C-9）。來源是 D-115 第 4、5 點留下的：這四個欄位在 HTTP 契約裡還是 `text`，實際只有固定幾個值。

## 一、問題

與草稿 63 相同：契約寫 `text`，後端多送一個值、改掉拼法，契約比對不會發現；前端拼錯，編譯不會發現。D-115 處理了 34 個欄位，這四個當時各有一個沒想清楚的地方，所以留下來：

| 欄位 | D-115 留下來的理由 |
|---|---|
| `allowedActions` | 值是指令的名稱；一個列舉還是每個脈絡一個，要先想清楚 |
| `actorRole` | 牽涉雙角色的身分怎麼表示（D-107） |
| `blockedReason` | 值沒有清點、散在多處 |
| `tone` | 與 `blockedReason` 一起留下，沒有另外的理由 |

## 二、查到的事實（2026-12-05，`main` = `763f196`，讀程式整理）

### 2.1 出現在契約的哪裡

| 欄位 | 契約的位置 | 處數 |
|---|---|---|
| `allowedActions`（`[ text ]`） | `review-case/http.yaml`：案件詳情的 `initialReviewContext`、`rereviewContext`；分派脈絡 | 3 |
| `actorRole`（`text`） | `review-case/http.yaml`：案件詳情（完整的形狀；metadata 的形狀沒有這個欄位） | 1 |
| `blockedReason`（`text?`） | `review-case/http.yaml`：`initialReviewContext`、`rereviewContext`、分派脈絡、分派候選人的每一項；`sampling-batch/http.yaml`：抽選執行脈絡 | 5 |
| `tone`（`text`） | `sampling-batch/http.yaml`：抽選執行脈絡的 `postExecuteSummary` | 1 |

### 2.2 後端實際會送的值

| 欄位與脈絡 | 值 | 程式的位置 |
|---|---|---|
| `allowedActions`／初審 | `START_INITIAL_REVIEW`、`SAVE_INITIAL_REVIEW_DRAFT`、`SUBMIT_INITIAL_REVIEW`、`REVISE_INITIAL_REVIEW`、`FIX_INITIAL_REVIEW`（5） | `GetReviewCaseDetailUseCase.resolveInitialAllowedActions` |
| `allowedActions`／複審 | `START_REREVIEW`、`SAVE_REREVIEW_DRAFT`、`SUBMIT_REREVIEW`、`REVISE_REREVIEW`、`CLOSE_REREVIEW`（5） | 同上，`resolveRereviewAllowedActions` |
| `allowedActions`／分派 | `ASSIGN_REVIEWER`、`REASSIGN_REVIEWER`、`ASSIGN_REREVIEWER`、`REASSIGN_REREVIEWER`（4） | `GetCaseAssignmentContextUseCase.allowedActions` |
| `actorRole` | `role.name()`，`role` 是這次讀取採用的身分（D-107）。`SYSTEM_ADMIN` 走 metadata 的形狀、沒有這個欄位，所以實際是 `HOSPITAL_MANAGER`、`REVIEWER`、`REREVIEWER`、`AUDITOR`（4） | `GetReviewCaseDetailUseCase` |
| `blockedReason`／初審 | `ROLE_DENIED`、`NOT_ASSIGNED_REVIEWER`、`CASE_ALREADY_CLOSED`、`CASE_ALREADY_CANCELLED`、`INITIAL_REVIEW_FIXED`、`CASE_NOT_IN_INITIAL_REVIEW_STAGE`（6） | `resolveInitialBlockedReason` |
| `blockedReason`／複審 | `ROLE_DENIED`、`NOT_ASSIGNED_REREVIEWER`、`CASE_ALREADY_CANCELLED`、`CASE_ALREADY_CLOSED`、`CASE_NOT_IN_REREVIEW_STAGE`（5） | `resolveRereviewBlockedReason` |
| `blockedReason`／分派脈絡 | `CASE_ALREADY_CLOSED`、`CASE_ALREADY_CANCELLED`、`CASE_NOT_ASSIGNABLE_IN_CURRENT_STATUS`、`REVIEWER_ASSIGNMENT_MISSING`（4） | `GetCaseAssignmentContextUseCase.resolveBlockedReason` |
| `blockedReason`／分派候選人 | `CANDIDATE_INACTIVE`、`INITIAL_ASSIGNMENT_NOT_ALLOWED`、`REREVIEW_ASSIGNMENT_NOT_ALLOWED`、`REREVIEWER_SAME_AS_REVIEWER`、`REREVIEWER_HAS_READ_INITIAL`（5） | `ListCaseAssignmentCandidatesUseCase.resolveCandidateBlockedReason` |
| `blockedReason`／抽選執行 | `PROJECT_VERSION_NOT_PUBLISHED`、`PROJECT_NOT_ACTIVE`（2） | `GetSamplingExecuteContextUseCase.resolveBlockedReason` |
| `tone` | `success`、`failed`（2，小寫） | `GetSamplingExecuteContextUseCase` |

五個脈絡的 `blockedReason` 合起來有 19 個不同的值，其中 `ROLE_DENIED`、`CASE_ALREADY_CLOSED`、`CASE_ALREADY_CANCELLED` 在不只一個脈絡出現。這些值在程式裡都是字串字面值，不是 Java 的列舉。

### 2.3 前端怎麼用（查的過程發現的不一致）

| 項目 | 現況 |
|---|---|
| `allowedActions` | 三個頁面用 `allowedActions.includes('…')` 決定按鈕能不能按；型別是 `string[]`，拼錯編譯不會發現 |
| `actorRole` | 只有修訂歷程頁用它決定預設的頁籤 |
| 分派脈絡的 `blockedReason` | 有三個值的中文訊息；**`REVIEWER_ASSIGNMENT_MISSING` 沒有**（走預設的訊息） |
| 分派候選人的 `blockedReason` | 有 `CANDIDATE_INACTIVE`、`REREVIEWER_SAME_AS_REVIEWER` 的中文訊息；**`INITIAL_ASSIGNMENT_NOT_ALLOWED`、`REREVIEW_ASSIGNMENT_NOT_ALLOWED`、`REREVIEWER_HAS_READ_INITIAL` 沒有，畫面直接顯示英文代碼**；另外處理了一個後端不會送的值 `HOSPITAL_SCOPE_MISMATCH` |
| 前端自己造的值 | 載入失敗時前端把 `blockedReason` 設成 `ASSIGNMENT_CONTEXT_LOAD_FAILED`、`CASE_DETAIL_LOAD_FAILED`。這兩個不是後端送的，與後端的值放在同一個欄位 |
| 抽選頁的 `blockedReason`、`tone` | 前端沒有用到（`features/sampling` 裡找不到） |

候選人的三個值直接顯示英文代碼這一項，當時這個範圍是已立法的（`review-case`），值也是後端照規格算出來的；缺的是前端的訊息，契約與規格都沒有要求「每一個值都要有訊息」。要不要記成漏網由負責人決定（C-8）。

### 2.4 工具

- 契約的陣列寫成只有一個元素的清單，元素是一個形狀；純量的形狀已經支援 `enum X` 與 `enum 目錄.X`（D-115）。所以 `[ enum X ]` **讀程式判斷應該可以直接用**，後端的比對器與前端的產生器都不用改。**沒有試過**；現在的契約裡沒有任何一處這樣寫。
- 值有小寫的（`tone`）：列舉的值沒有規定要大寫（沒有查 `spec_lint` 對 `enums` 的值有沒有格式的限制）。

## 三、要裁決的

| 題號 | 問題 | 選項 | 建議 |
|---|---|---|---|
| C-1 | `allowedActions` 一個列舉還是每個脈絡一個 | A：三個列舉（`InitialReviewAction`、`RereviewAction`、`AssignmentAction`），各自只有那個脈絡的值。B：一個列舉 14 個值 | **A**。與 D-115 三種 `pageMode` 各自一個列舉同一個理由：合成一個的話初審脈絡可以合法地送 `CLOSE_REREVIEW` |
| C-2 | `allowedActions` 的值與指令（use case）名稱的關係 | 值是 `START_INITIAL_REVIEW` 這種寫法，use case 是 `StartInitialReview`。A：列舉照現在的值立，在 `model.yaml` 註明各自對應哪一個 use case，不做機械的檢查。B：加一項檢查，要求每個值都對應到存在的 use case | **A**。B 要改 `spec_lint`，而且分派的四個值對應的是兩個 use case（指派、改派各含初審與複審），不是一對一 |
| C-3 | `actorRole` | A：在 `review-case/model.yaml` 立 `CaseDetailActorRole`，四個值（沒有 `SYSTEM_ADMIN`）。B：立含五個角色的列舉，共用給之後其他欄位。C：不立 | **A**。這個欄位的意思是「這次讀取採用的身分」（D-107），`SYSTEM_ADMIN` 的回應沒有這個欄位；四個值比五個值多擋一種錯。角色的名稱本身已經在 `spec-profile.yaml`，這裡只是列出這個欄位會出現的 |
| C-4 | `blockedReason` 怎麼分 | A：每個脈絡一個列舉，共五個（`InitialReviewBlockedReason`、`RereviewBlockedReason`、`AssignmentBlockedReason`、`AssignmentCandidateBlockedReason`、`SamplingBlockedReason`）；重複的值各自列。B：一個列舉 19 個值。C：不立，維持 `text?` | **A**。理由同 C-1；而且前端可以用型別要求「每一個值都有訊息」（C-7） |
| C-5 | `tone` | A：在 `sampling-batch/model.yaml` 立 `PostExecuteTone`，值照現在的小寫 `success`、`failed`。B：順便改成大寫 | **A**。改大寫是改後端的行為，不在這一題；前端現在也沒有用到 |
| C-6 | 前端自己造的值（`ASSIGNMENT_CONTEXT_LOAD_FAILED`、`CASE_DETAIL_LOAD_FAILED`） | A：不進契約；前端改成用另外的欄位或另外的型別表示「載入失敗」，不與後端的 `blockedReason` 混在一起。B：維持混用，前端的型別寫成「契約的列舉加上這兩個」 | **A**。混在一起的話，看到這個值分不出是後端說的還是前端說的。做法在前端的建構 PR 決定，改動只在兩個頁面 |
| C-7 | 前端沒有訊息的值（2.3） | A：建構 PR 補上四個值的中文訊息，拿掉後端不會送的 `HOSPITAL_SCOPE_MISMATCH`；訊息的對照表用列舉當鍵（`Record<列舉, string>`），之後少一個編譯就失敗。B：只補訊息，不改寫法 | **A**。訊息的文字要負責人看過（建構 PR 的說明會列出來） |
| C-8 | 候選人的三個值直接顯示英文代碼，要不要記成漏網 | A：記一筆（`12-escaped-defects.md`），類別是「契約沒有列出值，前端不知道有哪些值要處理」。B：不記，當成這一題的起因寫在裁決的 Evidence | **A**。它是使用者看得到的缺陷，而且正好是這一題要擋的那一種 |
| C-9 | 分批 | 一：修法 PR——契約 10 處改成列舉、兩份 `model.yaml` 新立 10 個列舉、落後清單登記、裁決與修法紀錄；先確認 `[ enum X ]` 兩個工具都能用（不能用的話同一個 PR 改工具並加測試）。二：前端的建構 PR——重新產生型別、三個頁面改用列舉、C-6、C-7、清掉落後清單。後端不用改 | 照左列 |

新立的列舉合計 10 個：`allowedActions` 3、`actorRole` 1、`blockedReason` 5、`tone` 1。

## 四、沒有查的

- 2.2 的值是讀程式整理的，沒有窮舉的證明；有沒有別的地方也會設這些欄位（例如轉換的過程中改寫），只查了字面值所在的 use case。
- 後端的 HTTP 測試有沒有觀察到每一個值：契約比對只擋「觀察到的值不在列舉裡」，沒有被任何測試觀察到的值，立了列舉也不會被驗證。哪些值沒有被觀察到，沒有查。
- `[ enum X ]` 沒有實際試過（2.4）。
- `spec_lint` 對列舉的值有沒有格式的限制（小寫的 `success`）。
- 其他目錄的契約（`review-project`、`score-sheet`、報表）還有沒有同樣的 `text` 欄位，沒有查（D-115 也沒有查）；這一題只處理 D-115 點名的四個。
- 前端的訊息文字（C-7）還沒有寫。
