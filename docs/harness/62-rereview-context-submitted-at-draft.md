# 草稿 62：案件詳情的複審脈絡，草稿的 `submittedAt` 契約寫成必有

狀態：**待裁決**（2026-12-05 寫成；負責人指示立題）。本文件不是律法；題號只在本文件使用。來源是 D-099 批 3：前端的假回應改成經過契約產生的型別之後，編譯器指出來的。

## 一、問題

`GET /review-cases/{caseId}`（`GetReviewCaseDetail`）full 形狀的 `rereviewContext` 裡，三個「送出版本的參照」的 `submittedAt` 都寫成必有的文字。後端在複審醫師有草稿時，`currentSubmission`、`editableSubmission` 指到的是草稿，草稿沒有送出時間，送的是 `null`。契約與程式不一致，錯的是契約。

## 二、查到的事實

| 項目 | 現況 |
|---|---|
| 契約（`specs/review-case/http.yaml`） | `rereviewContext.currentSubmission.submittedAt: text`、`editableSubmission.submittedAt: text`、`basedOnVersion.submittedAt: text` |
| 同一份契約的初審那一邊 | `initialReviewContext.currentSubmission.submittedAt: 'text?'`、`editableSubmission.submittedAt: 'null'`、`basedOnVersion.submittedAt: text`。這是對的 |
| 後端（`GetReviewCaseDetailUseCase.buildRereviewContext`） | `currentSubmission` = 有草稿時是草稿，否則是最新的已送出版本；`editableSubmission` = 有草稿時是草稿，否則 `null`；`basedOnVersion` = 最新的已送出版本。兩個脈絡的寫法相同 |
| 所以正確的形狀 | 與初審那一邊相同：`currentSubmission.submittedAt` 可為 null、`editableSubmission.submittedAt` 一律是 null、`basedOnVersion.submittedAt` 必有 |
| 後端的契約比對為什麼沒有擋下 | 比對的對象是測試裡實際出現的回應。**推得的、沒有逐一確認**：現有的範例沒有「複審醫師有草稿時讀案件詳情」這一種回應，所以沒有比到 |
| 前端 | `mapSubmissionRef` 把 null 轉成 `undefined`，畫面不受影響。批 3 的假回應用 `contract-samples.ts` 的 `REREVIEW_DRAFT_SUBMITTED_AT` 繞過型別（兩處：`cases.service.spec.ts`） |
| 實測 | `live-run.js` 的流程有「複審醫師開始複審後開複審作業頁」，頁面正常（113 項 0 項不符，H2）。沒有直接斷言這個欄位的值 |

這是漏網紀錄 E-10、E-11 同一類：契約照著當時看得到的回應寫，沒看到的情境就寫窄了。對使用者沒有影響；影響是前端的型別在這三個欄位上是錯的，寫 `submittedAt.substring(...)` 之類的程式編譯會過、執行會壞。

## 三、要裁決的

| 題號 | 問題 | 選項 | 建議 |
|---|---|---|---|
| W-1 | 契約改成什麼 | A：與初審那一邊相同（`currentSubmission.submittedAt: 'text?'`、`editableSubmission.submittedAt: 'null'`、`basedOnVersion` 不動）。B：兩個都寫 `'text?'` | **A**。程式的行為就是這樣；`'null'` 比 `'text?'` 精確，前端不會誤以為草稿可能有送出時間 |
| W-2 | 要不要加範例讓比對真的看到這種回應 | A：加一個範例「複審醫師儲存草稿之後讀案件詳情」，斷言 `rereviewContext` 的 `hasDraft`、`currentSubmission` 是草稿。B：只改契約 | **A**。不加的話這次改對了也沒有東西守著；也順便確認第二節「推得的」那一格 |
| W-3 | 初審那一邊要不要也補同樣的範例 | A：補（初審醫師有草稿時讀詳情）。B：不補 | **A**，如果現有範例沒有涵蓋；修法 PR 寫的時候先查，有就不補 |
| W-4 | 前端什麼時候跟上 | 修法 PR 改 `http.yaml`；前端的建構 PR 重新產生型別檔、刪掉 `REREVIEW_DRAFT_SUBMITTED_AT`。若 D-099 批 4 已經合併，修法 PR 要在 `contract-lag.txt` 登記這個端點，建構 PR 刪掉 | 照左列 |
| W-5 | 後端要不要改 | 不用。程式是對的 | **不改** |

## 四、做法

1. 修法 PR（要簽章）：裁決、`specs/review-case/http.yaml` 兩行、W-2／W-3 的範例、修法紀錄。範例在現在的程式上應該是綠的（程式沒有錯），不需要凍結；如果是紅的，表示第二節查錯了，先停下來回報。
2. 前端的建構 PR：重新產生型別檔，刪掉繞過用的常數，兩處假回應改回 `null`。

## 五、沒有查的

- 其他端點有沒有同一類問題（契約寫必有、某個沒有被範例涵蓋的情境實際是 null）。批 3 只改寫了前端既有的假回應碰得到的端點與情境；沒有被假回應碰到的不會被發現。D-099 第 6 點的涵蓋清單（批 4）做完之後會比較清楚。
- 對 Oracle 的行為。
