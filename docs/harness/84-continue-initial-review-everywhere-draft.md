# 草稿 84：案件列表的每一筆標出「輪到我」，讓「繼續初審」在每個頁籤都顯示

狀態：**已裁決（D-135，2026-12-06）**。負責人對 F-1～F-8 全部照建議裁決。本文件不是律法。

來源：題目清單「做完的題目留下、還沒有立題的事項」第 5 項（D-109 第 11 點留下）：「『初審完成、還沒固定』的案件全面顯示『繼續初審』：現在只在『我的佇列』沒有按狀態時顯示；要全面顯示得讓列表多回一個欄位（要修法）。」

## 查到的事實（2026-12-06，`main` = `11cd91e`）

範圍（`ListReviewCases`）已立法。程式照 D-109 第 11 點做，不是缺陷，不記漏網（`AGENTS.md` §5.0.2）。

| 項目 | 現況 | 怎麼查的 |
|---|---|---|
| 列表每一筆的欄位 | `CaseSummary`：`caseId`、`batchId`、`hospitalId`、`sourceCaseKey`、`status`、`reviewerId`、`rereviewerId`、`createdAt`、`assignedAt`、`dueAt`。沒有「初審是否已固定」 | `specs/review-case/usecases.yaml` 的 `output_types` |
| 前端怎麼決定按鈕 | `resolveCaseRowWorkAction`：初審完成的案件只在 `listedAsAwaitingActor` 是 `true` 時顯示「繼續初審」，也就是這一頁是後端用 `awaitingMyAction=true` 篩過的（「我的佇列」沒有按狀態）。其他頁籤、或按了「初審完成」狀態時，沒固定的也不顯示按鈕 | `case-row-action-set.component.ts`、`case-list-page.component.html` |
| 頁面規格 | UI-009 §4.2.2 寫「初審完成還沒固定 → 繼續初審（限制見下）」，三個頁籤同一套規則 | `docs/05-ui/ui-page-spec-*009*.md` |
| 後端已經會判斷 | RC-LST-07 的篩選用 `initialFixedAt is null` 判斷沒固定（`ReviewCaseQueryAdapter`） | 讀程式 |
| 誰看得到列表 | 非 `SYSTEM_ADMIN` 看得到本院全部案件（RC-LST-01），不只自己的 | `usecases.yaml` |
| 固定之後的流向 | 分數 > 品質線自動進待複審；≤ 品質線或沒有品質線，停在初審完成（D-054 第 3 點） | decision-log |

### 直接回「是否已固定」會透露分數的範圍

固定之後還停在初審完成，就表示分數沒有超過品質線。列表是本院所有人都看得到的（RC-LST-01），回 `initialFixed`（或 `initialFixedAt`）會讓同院的其他醫師從列表推出別人案件的分數落在品質線哪一邊。案件詳情目前只對本案初審醫師說出已固定（`pageMode = READONLY_BLOCKED`、`INITIAL_REVIEW_FIXED`，`api-spec.md` 附錄）。

### 對照權威文件（D-128）

這題是改輸出的形狀，不是照程式立規則。依據：D-109 第 7、11 點；UI-009 §4.2.2；RC-LST-01、RC-LST-07。

## 建議

| 題號 | 內容 | 建議 |
|---|---|---|
| F-1 | 要不要做 | **做**：UI-009 §4.2.2 的「限制見下」拿掉，三個頁籤都照表顯示 |
| F-2 | 多回什麼 | **A（建議）**：每一筆多一個布林 `awaitingMyAction`，值的定義就是 RC-LST-07 的條件（這一筆會不會被 `awaitingMyAction=true` 列出來），對操作者本人計算。不是本案醫師的人一律是 `false`，透露不出別人案件固定與否。**B**：回 `initialFixed`（或 `initialFixedAt`）。前端自己判斷，但會透露分數落在品質線哪一邊（見上） |
| F-3 | `SYSTEM_ADMIN` 的 metadata 形狀 | **不加**：白名單不變（RC-LST-03），他沒有作業按鈕 |
| F-4 | 規則 | 新增 RC-LST-10：「每一筆的 awaitingMyAction 是這一筆是否符合 RC-LST-07 的條件，用登入者的身分判斷；與輸入有沒有給 awaitingMyAction 無關」 |
| F-5 | 範例 | 初審醫師看自己沒固定的初審完成案件是 `true`、已固定的是 `false`；同院別的醫師看同一筆是 `false`；複審醫師在複審中是 `true`；`awaitingMyAction=true` 列出的每一筆都是 `true`；一個經過 HTTP 的範例 |
| F-6 | 前端 | 建構時改用每一筆的 `awaitingMyAction` 決定「繼續初審」，拿掉 `listedAsAwaitingActor`；UI-009 §4.2.2 同步改 |
| F-7 | 案件詳情 | 不在這一題，詳情已經有 `initialReviewContext.pageMode` |
| F-8 | 分批 | **修法 PR**（裁決、`usecases.yaml` 的輸出與規則、範例（新範例在現在的程式上是紅的，凍結在 `known-test-failures.txt`）、`http.yaml`、`api-spec.md` §10.1、前端落後清單）→ **建構 PR**（後端算出欄位、解凍範例；前端重新產生型別、改按鈕、改 UI-009） |

## 守不到的

- 前端怎麼用這個欄位，只有前端的單元測試守，規格的範例不管畫面。
- 欄位的值是讀取當下的；畫面停留期間案件被固定，要重新整理才會變。
