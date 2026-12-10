# 草稿 96：評分題目的權重精度（E-14）、`SYSTEM_ADMIN` 讀抽選批次詳情的回應形狀（E-15）

狀態：**已裁決（D-147，2026-12-10）**。負責人對 W-1～W-8 全部照建議裁決（W-3、W-5 選 A）；W-9 同日另外裁決。本文件不是律法。

來源：`docs/review/requirements-spec-reconciliation-2026-12-10.md` 第 3.3 節第 1 項、第 3.4 節第 1 項；漏網紀錄 E-14、E-15（PR #369）。負責人 2026-12-10：「E14 和 E15 都要補」。

## 查到的事實（2026-12-10，`main` = `80cb82a`）

實測的做法：在 `interfaces/rest/` 暫時加一個 MockMvc 測試，執行 `./gradlew test --tests '*TmpReconciliationProbeTest'`，讀回應與契約比對報告，然後刪除，沒有提交。

| # | 情境 | 程式現在的行為（實測） | 律法現在怎麼寫 | 當時是否已立法 |
|---|---|---|---|---|
| F-1 | `PUT /score-sheets/{id}` 新增權重 `0.1234` 的題目，再 `GET /score-sheets/{id}/sections` | 更新回 200；讀回 `weight: 0.12` | `ScoreItem.weight` 是 `decimal(4)`（`specs/score-sheet/model.yaml` 98 行，D-050）；HTTP 契約寫 `decimal`，不比精度 | 已立法（`domain/scoresheet/` 是 `legislated`）。缺陷在 migration：`V1__baseline_schema.sql` 161 行 `weight number(19,2)`。migration 不在律法清冊。記為 E-14 |
| F-2 | `SYSTEM_ADMIN` 讀 `GET /sampling-batches/{batchId}`（批次屬於 H001，有一筆抽中的案件） | 200，`selectedCases: null`，其餘欄位照給。契約比對報告：「[擋] GET /sampling-batches/{batchId} … `$.data.selectedCases`：不可為 null」 | SB-DET-02（D-086 第 12 點）：`SYSTEM_ADMIN` 沒有 `selectedCases`；use case 層的範例 `system_admin_detail_has_no_selected_cases` 用 `absent` 與 `only` 斷言。`sampling-batch/http.yaml` 的 `GetSamplingBatchDetail` 只有一種形狀，`selectedCases` 是必填清單 | 已立法。use case 層的規則與 HTTP 契約互相矛盾；程式照 use case 層。記為 E-15 |

F-1 的影響：權重乘進題目分數（RC-INV-08：FIXED 得 滿分 × 權重）。滿分 10、權重 0.1234 應得 1.23，存檔後得 1.20。

F-2 為什麼沒被擋下：

- use case 層的範例過了，因為執行器把 null 與「沒有欄位」視為相同（已知的限制，`harness-gap-inventory-2026-12-07.md` 第五節）。
- HTTP 層沒有任何測試以 `SYSTEM_ADMIN` 打這支端點，觀察式的比對器沒有看到。

### 同類的還有沒有

`SYSTEM_ADMIN` 讀得到、而 HTTP 契約只有一種形狀的查詢有 6 支。逐支比對 `visible_to` 與契約的欄位：

| 查詢 | `visible_to` 沒有的欄位 | 契約裡那些欄位 | 結果 |
|---|---|---|---|
| `GetSamplingBatchDetail` | `selectedCases` | 必填清單 | **矛盾（F-2）** |
| `GetRevisionHistory` | `totalScore`、`comment` | `'decimal?'`、`'text?'` | 契約允許 null，不矛盾 |
| `GetCaseLifecycle` | `detail` | `'text?'` | 不矛盾 |
| `ListAuditTrails` | `detail` | `'text?'` | 不矛盾 |
| `GetDashboardSummary` | 沒有 | — | 不矛盾 |
| `ListSamplingBatches` | 沒有 | — | 不矛盾 |

F-2 是唯一的一支。

資料表裡其他的小數欄位，型別都容得下規格的精度：`max_score number(19,2)` 對 `decimal(2)`，專案的兩個權重 `number(3,2)` 對 `decimal(2)`，三個分數 `number(10,2)` 對 RC-INV-08 的兩位小數。

### 對照權威文件（D-128）

| 事實 | 權威文件 | 是否一致 |
|---|---|---|
| F-1 | D-050 第 4 點（權重沒有輸入時是 1，範圍不限制）；`persistence-model.md` §5.7 `weight decimal(10,4)`；`domain-model.md` §5.2 | 規格與文件一致（四位小數），migration 不一致 |
| F-2 | D-086 第 12 點；`permission-matrix.md` §5.1 的 `SYSTEM_ADMIN` 白名單；D-100、D-137（`SYSTEM_ADMIN` 的形狀與白名單）。同類的先例：案件列表、案件詳情、匯出的 `SYSTEM_ADMIN` 都是 HTTP 契約另一種形狀（`variants` 的 `metadata`），程式用另一個 view（`CaseDetailMetadataView`、`ReviewCaseMetadataSummary`），沒有的欄位不輸出 | use case 層一致；HTTP 契約漏了 `SYSTEM_ADMIN` 的形狀 |

## 建議

| 題號 | 內容 | 建議 |
|---|---|---|
| W-1 | E-14 的程式 | 新增 `V9`：`score_sheet_item.weight` 改成 `number(21,4)`（整數位維持 17 位，小數位 4 位）。正式資料庫還沒有上線（D-045），不需要轉換資料。規格不變（`decimal(4)` 已是現行規則），建構 PR 宣告 D-050 |
| W-2 | E-14 的範例 | 範例的 `basis` 要指向規則，現在只有屬性型別 `decimal(4)`、沒有規則，所以先加一條不變式 `SS-INV-07`：題目的權重保留到四位小數，寫入後讀回的值不變（source：D-050、`persistence-model.md` §5.7）。再加兩個範例：(1) `specs/score-sheet/examples.yaml`：新增權重 `"0.1234"` 的題目，`GetScoreSheetSections` 讀回 `"0.1234"`（basis：SS-INV-07）；(2) 權重 `"0.1234"`、滿分 10 的 FIXED 題目，初審提交後總分 `"1.23"`（basis：RC-INV-08，寫在 `review-case/examples.yaml`）。驗收範例跑在 H2 上，經過真的資料表，兩個都會先紅，列進 `known-test-failures.txt`，由建構 PR 移除 |
| W-3 | E-15 的修法：選哪一邊 | **A（建議）：契約加上 `SYSTEM_ADMIN` 的形狀，程式改成不輸出這個欄位。** `GetSamplingBatchDetail` 的 `success` 改成 `variants`：`full`（現在的形狀）與 `metadata`（沒有 `selectedCases`），與案件列表、詳情、匯出的寫法相同。程式為 `SYSTEM_ADMIN` 回另一個 view，不再輸出 `selectedCases: null`。前端的型別要看是否把 `selectedCases` 當必填（建構時查）。**B**：契約的 `metadata` 形狀寫 `selectedCases: 'null'`，程式不改。改動最小，但與 SB-DET-02「沒有 `selectedCases`」的字面、與先例都不同 |
| W-4 | E-15 的過渡 | A：修法 PR 的 `metadata` 形狀標 `transition: D-147`（`specs/README.md` 第七節），因為程式還沒改，觀察到的回應不符合它；建構 PR 改程式並加一支以 `SYSTEM_ADMIN` 讀批次詳情的 HTTP 測試（涵蓋要求每一種形狀都被觀察到）；收尾的修法 PR 拿掉 `transition` |
| W-5 | E-15 的偵測器 | **A（建議）：`spec_lint` 加一項檢查。** 查詢有 `visible_to` 而 HTTP 契約只有一種形狀時，契約 `data` 裡不在 `visible_to` 的欄位必須可為 null（`?` 或 `'null'`）；否則要求契約有 `variants`。依上面的比對，現在只會擋下 F-2。`harness-core/` 是律法，檢查與它的違規樣本放在同一個修法 PR，版本加一。**B**：不加，只靠 W-4 的 HTTP 測試 |
| W-6 | E-14 的偵測器 | **不另外做。** W-2 的範例已經守住這個欄位。「migration 的型別與規格的精度比對」要解析 SQL，成本高，只抓得到這一類。migration 列進律法清冊是 harness 缺口盤點第 4 項，另外處理 |
| W-7 | 漏網紀錄 | E-14 的回應改成「修訂律法（W-2 的範例）」；E-15 改成「修訂律法（W-3、W-4）與新增偵測器（W-5）」。W-5 選 B 時，閘門的弱點（契約比對不要求每個角色的形狀都被觀察到）記在 `03-harness-plan.md` |
| W-8 | 分批 | 修法 PR 一（D-147；W-2 的範例與 `known-test-failures.txt`；W-3 的契約加 `transition`；W-5 的 `spec_lint`；W-7）→ 後端建構 PR（W-1 的 `V9`；W-3 的程式與 HTTP 測試；移除凍結的失敗）→ 修法 PR 二（拿掉 `transition`）。W-3 選 B 時沒有修法 PR 二。前端看 W-3 的建構時查到的結果，可能不用改 |

## 起草修法時發現的（W-9）

W-2 假設範例「經過真的資料表，會先紅」，實際上兩個範例是綠的。原因：`AcceptanceExamplesTest` 把每個範例放在一個會回滾的交易裡（`TransactionTemplate`、`setRollbackOnly`），use case 加入同一個交易，後面的步驟從持久化脈絡拿到同一個物件，沒有從資料表讀回。整套範例因此看不到資料表的型別與限制。

實測：執行器在每一步成功之後 `flush()`、`clear()`，644 個範例只有 W-2 的兩個變紅（總分預期 1.23、實際 1.20；權重預期 0.1234、實際 0.12），其餘照舊通過。

| 題號 | 內容 | 裁決 |
|---|---|---|
| W-9 | 範例執行器每一步成功之後送出寫入並清空持久化脈絡（use case 步驟與 http 步驟都是） | 負責人 2026-12-10 照建議：併入 D-147，放在同一張修法 PR（`acceptance/` 是律法） |

## 守不到的

- 其他小數欄位將來改精度時，migration 與規格的不一致仍然沒有閘門（W-6）。
- W-5 只看「欄位可不可以是 null」。`SYSTEM_ADMIN` 拿到值是 null、而不是沒有那個欄位的情形（例如修訂歷程的 `totalScore`），W-5 不擋；這是 D-088「值是 null 的欄位照常輸出」接受的寫法。
- 執行器分不出 null 與「沒有欄位」的限制不變。
