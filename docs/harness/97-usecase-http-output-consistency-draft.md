# 草稿 97：use case 的輸出與 HTTP 契約的一致性（E-16、E-17）

狀態：**已裁決（D-148，2026-12-11）**。負責人對 W-1～W-7 全部照建議裁決（W-1、W-2、W-3 選 A）。本文件不是律法。

來源：`docs/review/requirements-spec-reconciliation-2026-12-10.md` 第 3.4 節第 2、4、5、6 項與第六節第 3 點。負責人 2026-12-11：「從 1 開始」。

## 查到的事實（2026-12-11，`main` = `9f40ce7`）

每支端點的輸出寫在兩個地方：

- `usecases.yaml` 的輸出欄位表：範例執行器在 use case 層斷言它（D-133）。
- `http.yaml` 的契約：契約比對器拿經過 HTTP 的回應比對它（D-061）。

沒有任何檢查要求兩者一致。逐支比對 53 支端點：use case 的輸出欄位（含 `output.variants`）對 HTTP 契約 `data` 的第一層欄位（含 `variants`，去掉 `?`）。

結果：一致 39 支，不一致 14 支，分成三類。

### 甲、兩邊說的不同，程式照 HTTP（已實測，記為漏網）

| # | 端點 | use case 有、HTTP 沒有 | 實測 |
|---|---|---|---|
| F-1 | `GetReviewProjectDetail`（`ListReviewProjects` 的每一項相同） | `medicalRecordTypes`、`qualityThreshold`、`initialReviewWeight`、`rereviewWeight`（D-043、D-133；`visible_to` 也列了） | 建立時帶了這四個值，詳情回應裡都沒有。記為 E-16 |
| F-2 | `StartRereview` | `submissionId` | 回 `data: null`。記為 E-17 |

前端現在沒有讀這些欄位：沒有顯示專案品質線或權重的頁面，`startRereview` 也不用回傳值。所以目前畫面上看不出問題。

### 乙、同一個值，兩邊的名字或包裝不同

use case 回傳的物件用規格的名字；controller 轉成 DTO 時改名。改名發生在 `interfaces` 的對應，不是寫錯。

| 端點 | use case | HTTP |
|---|---|---|
| `GetReviewProjectDetail` | `versionNo`、`versionPublished`、`scoreSheetVersionRef` | `currentVersionNumber`、`currentVersionPublished`、`scoreSheetVersionId` |
| `GetReviewProjectVersion` | `versionNo` | `versionNumber` |
| `GetScoreSheetDetail`、`GetScoreSheetVersion` | `versionNo` | `version` |
| `GetRevisionHistory` | `entries` | `submissions` |
| `ListCaseAssignmentCandidates` | `candidates`（清單） | `data` 直接是陣列 |
| `GetCaseLifecycle` | `entries`（清單） | `data` 直接是陣列 |

### 丙、HTTP 有、use case 的輸出表沒寫

| 端點 | 只在 HTTP 的欄位 |
|---|---|
| `GetReviewCaseDetail` | `owner` |
| `GetSamplingExecuteContext` | `previewReady`、`executing`、`executeFailed`、`ruleSummary`、`previewStats`、`postExecuteSummary` |
| `SubmitInitialReview` | `caseId`、`status` |
| `SaveRereviewDraft` | `submissionId`、`stage`、`status`、`totalScore` |
| `CreateReviewProject` | `status` |
| `RetrySamplingBatch` | `batchId` |

程式有回這些欄位，HTTP 契約守得到；use case 層的範例不能斷言它們（D-133），`visible_to` 的檢查也看不到。

### 對照權威文件（D-128）

| 事實 | 權威文件 | 是否一致 |
|---|---|---|
| F-1 | D-043（專案的計分輸入）、D-133（輸出欄位表）；`api-spec.md` §7.8 沒有寫詳情的回應；`http.yaml` 的註解寫「採程式現況」 | use case 層有裁決依據；HTTP 契約只有程式現況 |
| F-2 | `api-spec.md` §12.1 沒有寫回應；§12.3 提交複審要在請求裡帶 `submissionId`（D-058），所以呼叫端需要這個值。`domain-events.md` §6.7（`RereviewStarted` 帶 `submissionId`）；開始初審回 201 與 `submissionId` | use case 層與事件一致；HTTP 契約與程式不給，呼叫端要從別的查詢拿 |

### 為什麼 D-147 的偵測器沒擋到

D-147 的檢查只看「`visible_to` 沒有的欄位在 HTTP 契約裡可不可以沒有值」。F-1 的四個欄位在 `visible_to` 裡，F-2 不是查詢。

## 建議

| 題號 | 內容 | 建議 |
|---|---|---|
| W-1 | 偵測器 | **A（建議）：`spec_lint` 加一項檢查。** 每支端點，HTTP 契約 `data` 的第一層欄位要等於 use case 的輸出欄位（兩邊都把各形狀合起來看）。名字不同時，在 `http.yaml` 的端點寫對照：`output_names: { currentVersionNumber: versionNo }`。`data` 直接是陣列時寫 `output_from: candidates`，表示陣列就是 use case 的那個清單欄位。沒寫對照又不一致就擋下。HTTP 是 `'null'` 時，use case 不能有輸出欄位。只比第一層，與 D-133、D-147 相同。`harness-core/` 是律法，檢查、`http.yaml` 的 schema 與違規樣本放在同一個修法 PR，`VERSION` 照 D-123、D-133、D-137、D-147 的先例不升。**B**：不加，只修甲類 |
| W-2 | E-16 | **A（建議）：HTTP 契約與程式補上四個欄位。** use case 層的輸出有裁決依據（D-043），HTTP 契約只是程式現況。`ListReviewProjects` 共用同一個形狀，一起補。新增欄位照 `specs/README.md` 第七節的過渡寫法：修法 PR 加新的形狀，新舊兩種都標 `transition: D-148`；建構 PR 改程式與前端型別；收尾的修法 PR 刪掉舊形狀。**B**：use case 的輸出表刪掉這四個欄位（沒有人讀）。這等於推翻 D-043 的輸出 |
| W-3 | E-17 | **A（建議）：HTTP 回 `{ submissionId }`，狀態碼維持 200。** 與開始初審、`RereviewStarted` 事件一致。過渡寫法同 W-2。前端 `startRereview` 現在不用回傳值，型別跟著改即可。**B**：use case 的輸出表刪掉 `submissionId` |
| W-4 | 乙類 | 在 `http.yaml` 寫 W-1 的對照，不改名、不改程式、不改前端。改名牽動前端與 Java 的 view，沒有好處 |
| W-5 | 丙類 | 把只在 HTTP 的欄位補進 use case 的輸出表，`source` 用該端點 HTTP 契約的依據。只是補表，不改程式；範例從此可以斷言它們。`GetReviewCaseDetail` 的 `owner` 要看 `visible_to`：`SYSTEM_ADMIN` 的 metadata 形狀有沒有它（建構時查） |
| W-6 | 漏網紀錄 | E-16 的回應改成「修訂律法（W-2）與新增偵測器（W-1）」；E-17 改成「修訂律法（W-3）與新增偵測器（W-1）」 |
| W-7 | 分批 | 修法 PR 一：D-148；W-1 的檢查；W-4、W-5 的表；W-2、W-3 的新形狀與 `transition`；前端落後清單登記。→ 後端與前端建構 PR：W-2、W-3 的程式；HTTP 測試觀察到新形狀。→ 修法 PR 二：刪舊形狀、拿掉 `transition`、漏網紀錄改成已完成 |

## 守不到的

- 只比第一層。巢狀欄位（例如 `ruleSnapshot` 底下）兩邊的名字仍然可以不同。
- 檢查只比兩份律法，不比程式。程式少回一個欄位，仍然要靠 HTTP 的契約比對與涵蓋。
- 對照（`output_names`）寫錯對象時，檢查照樣通過。
