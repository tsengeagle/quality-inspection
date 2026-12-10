# 草稿 98：使用者輸入的文字長度（E-18）

狀態：**已裁決（D-149，2026-12-11）**。負責人 W-1 選 A（評語 1000 字、其他 255 字），W-2～W-9 照建議。本文件不是律法。

來源：`docs/review/requirements-spec-reconciliation-2026-12-10.md` 第 3.3 節第 2、3 項。負責人 2026-12-11：「可以繼續」（缺口 3）。

## 查到的事實（2026-12-11，`main` = `6e0e2e4`）

### F-1：超過 255 字就存不進去（已實測，記為漏網 E-18）

實測做法：暫時把三個既有的 HTTP 測試改成寫入 300 字，在斷言前印出結果，跑完還原。

| 輸入 | 結果 |
|---|---|
| 保存初審草稿的評語 300 字 | `Value too long for column "COMMENT_TEXT CHARACTER VARYING(255)"` |
| 取消案件的原因 300 字 | `Value too long for column "CANCEL_REASON …(255)"` |
| 建立專案的描述 300 字 | `Value too long for column "DESCRIPTION …(255)"` |

三個都是 `DataIntegrityViolationException` 一路丟出 controller。`GlobalExceptionHandler` 沒有接這種例外，所以正式環境回的是框架預設的 500，不是回應外殼。

同樣是 `varchar2(255 char)`、由使用者輸入的欄位：

| 欄位 | 使用者在哪裡輸入 |
|---|---|
| `review_submission.comment_text` | 初審的保存草稿、修正；複審的保存草稿、提交、修正（5 支 use case） |
| `review_case.cancel_reason`、`return_reason` | 取消、退回案件 |
| `review_project.name`、`description` | 建立專案、修改專案草稿 |
| `score_sheet_section.title` | 建立、修改評分表草稿 |
| `score_sheet_item.code`、`title`、`condition_expression` | 建立、修改評分表草稿 |

批次的 `failure_reason` 也是 255，但程式沒有任何地方會讓批次失敗，到不了，不列。

### F-2：章節的業務鍵沒有唯一約束

`score_sheet_section` 沒有「同一版本內 `sectionId` 不重複」的唯一約束。這是 SS-INV-05，domain 有檢查，有範例守，所以不是缺陷，只是資料表少一道防線。

### 對照權威文件（D-128）

| 事實 | 權威文件 | 是否一致 |
|---|---|---|
| F-1 | 規格裡這些輸入的型別都是 `text`，沒有長度，也沒有拒絕規則。`persistence-model.md` §5.14 評語是 `text`，其他欄位只寫 `varchar`。需求書 §8 只說「評語與備註輸入」。所有裁決都沒有寫長度 | 規格說可以接受，程式在資料表那一層失敗；沒有任何文件決定上限 |
| F-2 | SS-INV-05；`persistence-model.md` §5.6 約束；D-016 | 規格與 domain 一致；資料表少約束 |

## 建議

| 題號 | 內容 | 建議 |
|---|---|---|
| W-1 | 長度上限 | **A（建議）：評語 1000 字，其他維持 255 字。** 評語是醫師的審查意見，可能較長；`persistence-model.md` 本來就把它寫成不限長度的 `text`。1000 個中文字在 Oracle UTF-8 約 3000 bytes，`varchar2(1000 char)` 放得下（上限 4000 bytes）。名稱、標題、代碼、條件式、原因用 255 字夠，不改資料表。**B**：全部維持 255 字，只補拒絕規則，不改資料表。**C**：負責人另外指定每個欄位的上限 |
| W-2 | 規則 | 每支收這些輸入的 use case 各加一條拒絕規則：超過上限時 `REJECTED`、`VALIDATION_ERROR`（三個目錄都已經有這個代碼）。長度以字元計算（Unicode 字元，不是 bytes；`varchar2(n char)` 也是這樣算）。輸入照原樣計算，不先去掉空白 |
| W-3 | 範例 | 每個欄位一個「剛好上限、讀回不變」的範例，以及每條規則一個「多一字被拒絕」的範例。上限的範例經過資料表讀回（D-147 第 9 點），資料表比規格短時就會變紅，等於守住 migration 的長度。範例一開始是紅的，列進 `known-test-failures.txt`，由建構 PR 移除 |
| W-4 | 程式 | A 的話新增 `V10`：`review_submission.comment_text` 改成 `varchar2(1000 char)`。驗證照現有 `VALIDATION_ERROR` 規則的寫法放（建構時查是 domain 還是 application） |
| W-5 | 未處理的資料庫例外 | **不在這張處理。** W-2 之後，這些輸入在寫入前就被拒絕。資料庫例外變成框架的 500 是另一個題目（任何未預期的例外都一樣），列進題目清單 |
| W-6 | F-2 | **不加約束。** SS-INV-05 已由 domain 與範例守住；資料表的約束只在繞過 domain 時才有用。列在「守不到的」 |
| W-7 | 偵測器 | **不另外做。** W-3 的上限範例就是守門，與 E-14 相同（D-147 第 6 點）。migration 列進律法清冊仍是 harness 缺口盤點第 4 項 |
| W-8 | 漏網紀錄 | E-18 的回應改成「修訂律法（W-2、W-3）」 |
| W-9 | 分批 | 修法 PR（D-149；W-2 的規則、W-3 的範例與 `known-test-failures.txt`）→ 建構 PR（W-4 的 `V10` 與驗證，移除凍結的失敗）。HTTP 契約不變，不需要收尾的修法 PR |

## 守不到的

- 欄位很多，範例只守規格寫出來的輸入；將來新增的文字輸入，要起草的人記得寫上限。
- 資料表與規格的長度仍然沒有機械比對；靠的是每個欄位都有上限範例。
- F-2：繞過 domain 直接寫資料表時，章節的業務鍵可能重複。
- 未處理的例外仍然回框架的 500（W-5）。
