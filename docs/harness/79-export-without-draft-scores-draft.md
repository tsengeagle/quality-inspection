# 草稿 79：報表與匯出不帶出草稿的分數

狀態：**已裁決（D-130，2026-12-05）**。負責人對 R-1～R-5 全部照建議裁決。本文件不是律法。

來源：題目清單「做完的題目留下、還沒有立題的事項」第 1 項（D-122 留下）：「報表與匯出會不會帶出草稿的分數：只搜尋過程式，沒有測試證明。」

## 查到的事實（2026-12-05，`main` = `8debbdd` 之後）

這一題的範圍（`ExportReport`、`GetDashboardSummary`、`SaveInitialReviewDraft`、`SaveRereviewDraft`）都已立法。下面沒有找到缺陷，所以不記漏網（`AGENTS.md` §5.0.2）。

| 項目 | 現況 | 怎麼查的 |
|---|---|---|
| 匯出的分數從哪裡來 | 只讀案件的 `initialScore`、`finalScore`（`ExportReportUseCase`），不讀提交 | 讀程式 |
| 儀表板 | 只有件數與比率（`DashboardSummary` 七個欄位），沒有分數 | 讀程式 |
| 案件的分數什麼時候寫入 | 只在送出初審（`completeInitialReview`）、送出複審（`completeRereview`）、修正（`recordRereviewRevision`、初審的修正）。保存草稿的兩個 use case 不碰案件的分數 | 讀 `ReviewCase` 與呼叫端 |
| 哪些狀態的匯出看得到分數 | `REREVIEW_IN_PROGRESS`、`CLOSED`、`CANCELLED`（RC-RPT-08 以外，RC-RPT-11）。初審的草稿只存在於 `INITIAL_REVIEW_IN_PROGRESS`，那時分數一律遮罩，所以**初審草稿不可能出現在匯出裡**。會有草稿、分數又照常輸出的情況只有一種：**案件有複審草稿**（複審中，或複審中被取消） | RC-RPT-08、RC-RPT-11 |
| 實測 | 暫時加兩個範例（沒有提交）：fixture `rereview_answered`（初審 20 分、複審草稿作答 10 分）之後，管理者匯出。複審中：`initialScore = 20`、`finalScore = null`；取消之後：相同。草稿的分數（10，或加權後的 15）都沒有出現 | 本機跑 `AcceptanceExamplesTest`，看完還原 |
| 規格 | 沒有任何規則寫「保存草稿不改變案件的分數」，也沒有「匯出的分數是已送出的結果」。RC-DRF、RC-RDR 的 state 只寫草稿本身的內容 | 讀 `specs/review-case/usecases.yaml` |

結論：現在不會外洩，但這是程式的現況，不是律法。之後有人讓保存草稿時順便更新案件的分數（例如為了 D-106 的「草稿也計分」），沒有任何範例會失敗。

## 建議

| 題號 | 內容 | 建議 |
|---|---|---|
| R-1 | 規則放哪裡 | 放在匯出：新增 **RC-RPT-14**「`initialScore` 是已送出的初審結果，`finalScore` 是案件結算的結果；保存中的草稿不影響這兩個欄位」。理由：要守的是「報表看不到草稿」，放在匯出最直接；保存草稿那一側的 state 要觀察案件的分數，還得另找查詢 |
| R-2 | 範例 | 兩個，就是實測用的那兩個情境：(a) `rereview_answered` 之後匯出，`initialScore: "20"`、`finalScore: null`；(b) 再取消，匯出相同。兩個都以 `manager_h1` 匯出、`maskedFields: []` |
| R-3 | 儀表板 | 不立規則。它沒有分數欄位，HTTP 契約的封閉形狀已經擋住多出來的欄位 |
| R-4 | 初審草稿 | 不另外寫範例。理由在上表：初審草稿只存在時分數一律遮罩（RC-RPT-08 已有範例） |
| R-5 | PR | 一張修法 PR（`usecases.yaml` 一條規則、`examples.yaml` 兩個範例、decision-log）。程式不用改，範例現在就會通過，沒有建構 PR |

## 守不到的

- 範例只走 `rereview_answered` 這一條路。複審的修正（`ReviseRereview`）會不會在送出前留下草稿、影響案件的分數，沒有查。
- 「改派之後舊草稿的內容沒有被改動」（同一節第 2 項）不在這一題。
