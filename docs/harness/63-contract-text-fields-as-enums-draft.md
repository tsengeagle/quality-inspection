# 草稿 63：契約裡是 `text`、實際只有固定幾個值的欄位

狀態：**已裁決**（2026-12-05，負責人指示 X-1～X-7 全部照建議）。條文是 D-115，由修法 PR 帶入（X-7 的第一、二批合成一個修法 PR）。做的時候發現 `spec_lint` 不檢查 `http.yaml` 的列舉，所以要改的工具是兩個（比對器、產生器），不是第二節寫的三個。本文件不是律法；題號只在本文件使用。來源是 D-099 批 3：前端改用契約產生的型別之後，這些欄位在型別上只是 `string`，前端要自己收窄。

## 一、問題

HTTP 契約有一批欄位寫的是 `text`，但後端只會送固定的幾個值，前端也是照固定的值在分支（顯示哪個模式、哪個按鈕可按、是不是 metadata 形狀）。契約沒有把值寫出來，所以：

- 後端多送一個新的值、改掉一個值的拼法，契約比對不會發現。
- 前端把值拼錯（例如 `'REVISON'`），編譯不會發現。批 3 之後前端用 `assumed<T>()` 把 `string` 當成自己宣告的聯集（`cases.service.ts`，10 處），那個聯集是前端自己寫的，沒有來源。
- 假回應裡這些欄位寫什麼字串都能通過編譯（D-099「擋不到的」第 2 點的一部分）。

## 二、查到的事實

| 欄位 | 出現在 | 後端實際送的值 | 現有的列舉 |
|---|---|---|---|
| `stage` | 案件詳情的 `submissions[]`、修正歷史、送出版本詳情、草稿／修正指令的回應（`review-case/http.yaml` 約 12 處） | `INITIAL`、`REREVIEW` | `ReviewStage`，在 `specs/review-submission/model.yaml` |
| 送出版本的 `status` | 同上，加上脈絡裡三個參照（約 20 處） | `DRAFT`、`SUBMITTED`、`SUPERSEDED` | `SubmissionStatus`，在 `specs/review-submission/model.yaml` |
| `scoreType`、`requiredRule` | `GetReviewCaseScoreSheet` | 同評分表 | `ScoreType`、`RequiredRule`，在 `specs/score-sheet/model.yaml`（`score-sheet/http.yaml` 已經用列舉；`review-case/http.yaml` 的註解寫明「本目錄沒有這兩個列舉，所以寫 text」） |
| `projectionType` | 案件列表每一列、案件詳情 full 形狀 | `FULL`、`METADATA_ONLY` | 沒有 |
| `actorRole` | 案件詳情 full 形狀 | 角色名稱（沒有逐一列出後端會送哪些） | 沒有 |
| `pageMode`（初審脈絡） | 案件詳情 | `NEW_INITIAL_REVIEW`、`EDIT_DRAFT`、`REVISION`、`READONLY_BLOCKED` | 沒有 |
| `pageMode`（複審脈絡） | 案件詳情 | `NEW_REREVIEW`、`EDIT_DRAFT`、`REVISION`、`READONLY_BLOCKED` | 沒有 |
| `pageMode`（分派脈絡） | `GetCaseAssignmentContext` | `ASSIGN_INITIAL`、`REASSIGN_INITIAL`、`MIXED_ASSIGNMENT`、`READONLY_BLOCKED` | 沒有 |
| `allowedActions[]` | 兩個審查脈絡、分派脈絡 | 審查脈絡約 10 個動作名稱（`START_INITIAL_REVIEW`、`SAVE_INITIAL_REVIEW_DRAFT`、`SUBMIT_INITIAL_REVIEW`、`REVISE_INITIAL_REVIEW`、`FIX_INITIAL_REVIEW`、`START_REREVIEW`、`SAVE_REREVIEW_DRAFT`、`SUBMIT_REREVIEW`、`REVISE_REREVIEW`、`CLOSE_REREVIEW`）；分派脈絡另有 4 個 | 沒有 |
| 候選人的 `role` | `ListCaseAssignmentCandidates` | `REVIEWER`、`REREVIEWER` | 沒有 |
| `blockedReason` | 三個脈絡、候選人、抽樣的執行脈絡 | 一組原因代碼（沒有清點） | 沒有 |
| `tone` | 抽樣執行脈絡的 `postExecuteSummary` | 沒有清點 | 沒有 |

上表「後端實際送的值」是讀 `GetReviewCaseDetailUseCase` 等程式整理的，**不是窮舉的證明**；修法 PR 要逐一對程式確認。

**工具的限制**：`enum X` 只能指到**同一個目錄**的 `model.yaml`。後端的比對器（`HttpContract.java`，列舉以 aggregate 目錄為鍵）與前端的產生器（`contract-types.js`，「列舉 X 不在同目錄的 model.yaml」）都是這樣。`ReviewStage`、`SubmissionStatus`、`ScoreType`、`RequiredRule` 都已經有列舉，只是在別的目錄，`review-case/http.yaml` 用不到。這是前四列寫成 `text` 的直接原因。

## 三、要裁決的

| 題號 | 問題 | 選項 | 建議 |
|---|---|---|---|
| X-1 | 要不要把這些欄位改成列舉 | A：分兩類處理（X-2、X-3）。B：全部不動，前端繼續自己收窄 | **A** |
| X-2 | 已經有列舉、只是在別的目錄的四個（`stage`、送出版本的 `status`、`scoreType`、`requiredRule`） | A：讓 `enum X` 可以指到別的目錄，寫成 `enum review-submission.ReviewStage`。要改比對器、`spec_lint`、產生器（三個都是 gate）。B：在 `review-case/model.yaml` 重複宣告同名的列舉。C：不動 | **A**。重複宣告（B）會有兩份值，改一邊忘了另一邊就不一致，而且沒有東西比對兩份。A 的改動集中在三個工具各一處，之後所有契約都能用 |
| X-3 | 還沒有列舉的（`projectionType`、三種 `pageMode`、候選人的 `role`、`allowedActions`） | A：在 `review-case/model.yaml` 立列舉，值照現在的程式。B：只立值少而穩定的（`projectionType`、候選人的 `role`、三種 `pageMode`），`allowedActions` 先不動。C：不動 | **B**。`allowedActions` 的值就是指令的名稱，之後加指令就要改列舉；它值得做，但要先想清楚是一個列舉還是每個脈絡一個，另立一題比較穩 |
| X-4 | `pageMode` 是一個列舉還是三個 | A：三個（`InitialReviewPageMode`、`RereviewPageMode`、`AssignmentPageMode`）。B：一個大的 | **A**。三個脈絡的值不同；合成一個，初審脈絡就可以合法地送 `NEW_REREVIEW` |
| X-5 | `actorRole`、`blockedReason`、`tone` | A：這一輪不動，寫進「沒有立法的」。B：一起立 | **A**。`actorRole` 牽涉雙角色的身分怎麼表示（D-107），`blockedReason` 的值沒有清點、散在多處；硬立會立錯 |
| X-6 | 這些列舉的來源寫什麼 | 列舉的 `source` 指到程式現在的行為與本裁決（比照 E-10、E-11 之後的做法：照程式立法時要寫明是照程式） | 照左列 |
| X-7 | 分批 | 一：X-2 的工具改動（修法 PR：比對器、`spec_lint`、產生器與各自的測試）。二：改契約與 `model.yaml`（修法 PR）。三：前端重新產生型別、拿掉對應的 `assumed()`（建構 PR）。後端不用改 | 照左列。一與二可以合成一個修法 PR，但工具改動要先有測試 |

## 四、與其他題目的關係

- **草稿 62**（複審脈絡的 `submittedAt`）改同一個端點的契約；兩題都裁決的話，契約的修改可以放在同一個修法 PR。
- **D-099 批 4**（落後清單）：這一題的契約修改會動到很多端點。批 4 先合併的話，修法 PR 要把受影響的端點登記進 `contract-lag.txt`；這一題先做的話，批 4 建立清單時就不用登記。**建議批 4 先做**，這一題正好是落後清單第一次真的被用到。
- 做完之後前端的 `assumed()` 只剩 X-5 留下的欄位。

## 五、沒有查的

- 第二節各欄位的值沒有對程式窮舉；`blockedReason`、`tone`、`actorRole` 沒有清點。
- 其他 aggregate 的契約（`review-project`、`sampling-batch`、`score-sheet`、報表）有沒有同樣的 `text` 欄位，只看了前端用到的。
- X-2 選 A 時三個工具實際要改多少，沒有試寫。
