# 草稿 69：修訂歷程不列出草稿

狀態：**已裁決**（2026-12-05，負責人指示 H-1～H-7 全部照建議）。條文是 D-119（修法 PR #276，已合併）；後端的建構已做（`GetRevisionHistoryUseCase` 過濾草稿，已知失敗清單的 4 項清掉），還剩收尾的修法 PR 與前端的建構 PR。**更正**：1.1 節說「不列草稿之後就讀不到」說得太滿——做修法 PR 時確認，管理者用提交明細（`GetSubmissionDetail`）仍然讀得到草稿；D-119 只讓歷程不列草稿，要不要限制提交明細是另一個題目。第三節第一項（10 個範例的操作者是否讀得到草稿的明細）已確認都讀得到。負責人 2026-12-05 指示「修訂歷程不用列出草稿」，方向已定；本文件把做法與牽連拆成要裁決的題目。本文件不是律法；題號只在本文件使用（H-1～H-7）。來源是 D-114 第 3 點留下的題目。

## 一、現況（查過的）

| 項目 | 現況 | 依據 |
|---|---|---|
| 後端 | `GET /review-cases/{caseId}/revision-history` 列出案件**所有**提交，包含 `DRAFT`；內容照角色遮罩 | `GetRevisionHistoryUseCase`（`findAllByCaseId`，沒有照狀態過濾） |
| 規格 | `GetRevisionHistory` 的規則只講授權與遮罩（RC-RVH-01～05、RC-VIS-01～05），沒有一條說列不列草稿 | `specs/review-case/usecases.yaml` |
| 契約 | `submissions[].submittedAt` 是 `'text?'`，理由就是「歷程會列出草稿，草稿沒有送出時間」 | D-114 第 3 點 |
| UI-014 | 空狀態寫「可顯示目前是否仍在 draft 階段」 | `ui-page-spec-ui014revision歷程頁.md` §9.2 |
| 前端 | 歷程頁的程式沒有針對草稿的處理（搜尋 `DRAFT`、`草稿` 沒有結果） | `features/cases/revision-history/` |

### 1.1 現況的一個後果

管理者、稽核讀歷程時是完整內容（RC-VIS-01）。因為歷程列出草稿，**還沒有送出的草稿的分數與評語，現在管理者與稽核讀得到**。不列草稿之後就讀不到。這是不是原本就不該讀到，權威文件沒有寫；提出來讓負責人知道這次改動會收緊這一點。

### 1.2 最大的牽連：10 個範例靠歷程觀察草稿

`specs/review-case/examples.yaml` 有 31 個範例用 `GetRevisionHistory` 觀察結果，其中 **10 個斷言歷程裡有一筆 `DRAFT`**（開始初審、存草稿、開始複審、重開之後的草稿等），用來證明「指令之後真的有一筆草稿、分數是多少」：

`starts_the_initial_review`、`saves_the_draft`、`a_started_initial_review_is_a_first_draft_scored_zero`、`a_started_rereview_is_a_draft_scored_zero`、`a_saved_rereview_draft_is_scored`、`a_rereview_draft_cleared_of_answers_is_scored_zero`、`starts_the_rereview`、`saves_the_rereview_draft`、`restarts_with_the_same_draft_after_reopen`、`restarts_with_a_new_draft_after_reopen_and_reassign`

歷程不列草稿之後，這 10 個範例要改用別的查詢觀察。`GetSubmissionDetail`（`GET /review-submissions/{submissionId}`）的回應有 `status`、`revisionNo`、`reviewerId`、`totalScore`、`comment`，欄位夠用；**它對草稿的授權規則是否讓這 10 個範例的操作者都讀得到，沒有逐一查**。

## 二、要裁決的

| 題號 | 題目 | 選項 | 建議 |
|---|---|---|---|
| H-1 | 對誰不列 | A：所有角色都不列，包含草稿的作者本人。B：只對作者以外的人不列 | **A**。作者在作業頁看得到自己的草稿；歷程的意思是「送出過的版本」。B 讓同一個端點對不同人回不同筆數，規則與測試都變多 |
| H-2 | 「不列草稿」寫成什麼規則 | A：`GetRevisionHistory` 加一條規則：歷程只有 `SUBMITTED`、`SUPERSEDED` 的提交。B：只改程式不寫規則 | **A**。現在沒有任何一條規則管這件事，才會是「行為的問題」 |
| H-3 | 只有草稿、還沒有送出過的案件 | A：回 200，`submissions` 是空的清單。B：回 404 | **A**。案件存在，只是還沒有歷程；UI-014 §9.2 本來就有空狀態 |
| H-4 | 契約 | A：`submissions[].submittedAt` 改回 `text`（不再可為 null）；`status` 維持 `enum SubmissionStatus`。B：`status` 另立只有兩個值的列舉 | **A**。不改回 `text` 的話，「可為 null 的欄位 null 與非 null 都要出現」的涵蓋檢查會失敗。`status` 另立列舉的好處小，H-2 的規則加一個範例斷言就夠 |
| H-5 | 10 個靠歷程觀察草稿的範例 | A：改用 `GetSubmissionDetail` 觀察；讀不到的（授權不允許）再個別處理。B：保留歷程列草稿，只在前端濾掉 | **A**。B 等於後端行為不變，1.1 的後果還在，也與負責人的指示不合 |
| H-6 | UI-014 §9.2 的「可顯示目前是否仍在 draft 階段」 | A：刪掉這一句，空狀態只顯示「目前尚無 revision 歷程」。B：保留，改由案件狀態判斷 | **A**。歷程不再有草稿的資料可以判斷；案件狀態在頁首已經有 |
| H-7 | 分批 | 一：修法 PR——裁決、`usecases.yaml` 的規則、`examples.yaml`（10 個範例改寫＋新範例「有草稿時歷程不列」）、`http.yaml`、UI-014、修法紀錄。二：建構 PR——`GetRevisionHistoryUseCase` 過濾草稿、相關測試；前端重新產生型別（`submittedAt` 變成必有）、清落後清單 | 照左列。**順序的問題**：修法 PR 改了範例之後，程式還沒有改，驗收測試會失敗；要照既有的作法登記進 `known-test-failures.txt` 或用過渡中的形狀（D-094），做修法 PR 時確認用哪一個 |

## 三、沒有驗證的

- `GetSubmissionDetail` 對草稿的授權，10 個範例的操作者是否都讀得到（H-5）。
- 1.1：管理者、稽核讀得到草稿的分數與評語，是讀程式與規則推出來的，沒有用測試確認。
- 其他地方有沒有靠「歷程列出草稿」運作的（前端的歷程頁沒有；案件詳情頁的 `submissions` 是另一個欄位，不在這個題目裡，沒有查它列不列草稿）。
- 31 個用歷程的範例裡，另外 21 個是否有不寫 `status: DRAFT` 但實際依賴草稿出現的（例如斷言筆數），沒有逐一看。
