# 草稿 82：範例斷言的輸出欄位必須寫在輸出欄位表

狀態：**已裁決（D-133，2026-12-06）**。負責人對 K-1～K-7 全部照建議裁決。本文件不是律法。

來源：題目清單「做完的題目留下、還沒有立題的事項」第 14 項（D-132 第 4 點留下）。D-132 補的分頁欄位，範例早就在斷言，`usecases.yaml` 的輸出欄位表卻只有 `content`；沒有任何檢查發現這個落差。

## 查到的事實（2026-12-06，`main` = `96bbe72`）

用一支暫時的腳本（沒有提交）掃四個擋下的目錄的 `examples.yaml`：凡是 `when.run` 或 `observe` 執行一支 use case、而且斷言有 `output`、`only`、`absent` 的，取出斷言用到的**第一層**欄位，和那支 use case 的 `output.fields` 比對。一共 274 個斷言，14 處欄位不在表裡，分成三類：

| 類別 | 處數 | 內容 | 判斷 |
|---|---|---|---|
| `absent` 列了表裡沒有的欄位 | 9 | `SubmitRereview`（2 個範例）、`CloseRereview`、`ReviseRereview` 的範例斷言輸出**沒有** `finalScore`、`initialReviewScore`、`initialScore` | **刻意的**：守的是「命令的回應不帶出分數」。表裡本來就沒有，程式多回了就會被抓到 |
| `output`、`only` 用到 metadata 形狀的欄位 | 3 欄 | `GetReviewCaseDetail` 的 `SYSTEM_ADMIN` 範例（`admin_reads_case_metadata_only`）斷言 `caseStatus`、`updatedAt`，`only` 列了 `projectName`。這三欄只寫在規則 RC-DTV-04 的文字裡，輸出欄位表只有完整投影的形狀 | **真的缺漏**：表沒有寫出 metadata 的形狀。`ListReviewCases` 用 `output_types` 的 `CaseSummaryMetadata` 處理同一件事，`GetReviewCaseDetail` 沒有 |
| `only` 列了表裡沒有的欄位 | 1 | `GetReviewProjectDetail` 的 `SYSTEM_ADMIN` 範例的 `only` 有 `scoreSheetVersionRef` | **真的缺漏**：程式的 `ReviewProjectSummary` 有這一欄，輸出欄位表沒有。`ListReviewProjects` 的 `items` 註明「與 `GetReviewProjectDetail` 的輸出相同」，所以列表也一樣缺 |

另外：

| 項目 | 現況 |
|---|---|
| 沒有輸出欄位表的 use case | 18 支（全是命令，例如 `AssignReviewCase`、`SaveInitialReviewDraft`）。其中 **`SaveInitialReviewDraft` 有一個範例斷言輸出**（`a_fixed_item_scores_the_maximum_whatever_the_answer` 斷言 `totalScore: "20"`）；HTTP 契約寫了它回 `submissionId`、`status`、`stage`、`totalScore` |
| `save:` 讀輸出的路徑 | 34 處，全部在表裡 |
| 經過 HTTP 的範例（`when.http`） | 回應的形狀由 `http.yaml` 的契約比對守，不在這一題 |

範圍（四個目錄的 `usecases.yaml`、`examples.yaml`）都已立法。缺的是規格的寫法，程式的行為沒有錯，不記漏網（`AGENTS.md` §5.0.2）。

### 對照權威文件（D-128）

這一題是檢查工具，不是照程式立行為規則。上面要補的三處，各自的依據：`GetReviewCaseDetail` 的 metadata 欄位是 RC-DTV-04 與 `permission-matrix.md` §5.1；`scoreSheetVersionRef` 是 RP-BND-S1 與程式；`SaveInitialReviewDraft` 的輸出是 `http.yaml` 與程式。

## 建議

| 題號 | 內容 | 建議 |
|---|---|---|
| K-1 | 檢查什麼 | 斷言的 `output` 的鍵、`only` 的路徑（含 `.` 列出的欄位）、`save:` 的路徑，取第一層，必須是那支 use case 輸出欄位表的欄位。**`absent` 不檢查**：斷言「沒有這個欄位」本來就可以是表外的欄位（第一類的 9 處是刻意的） |
| K-2 | 深度 | **只檢查第一層**，與 D-123 相同。第二層要看 `output_types`，型別名稱有一部分沒有宣告（D-123 也是因此改成「不是純量就算物件」），另立一題 |
| K-3 | 一支查詢有兩種形狀（`SYSTEM_ADMIN` 的 metadata） | **A（建議）**：`output` 可以多寫 `variants`，每一種是名稱與 `fields`，例如 `variants: { metadata: { rule: RC-DTV-04, fields: [...] } }`；檢查時欄位在主表或任何一種 variant 裡就算有。寫法比照 `http.yaml` 已有的 `variants`。**B**：把 metadata 的欄位直接加進主表、加註「只有 `SYSTEM_ADMIN`」——表會同時列出兩種形狀的欄位，讀的人分不出來 |
| K-4 | 沒有輸出欄位表的 use case，範例卻斷言輸出 | 算問題（現在只有 `SaveInitialReviewDraft` 一處）。沒有斷言輸出的命令不要求補表 |
| K-5 | 現有的缺漏 | 同一張修法 PR 補齊：`GetReviewCaseDetail` 加 `variants.metadata`（RC-DTV-04 的七欄）；`GetReviewProjectDetail` 加 `scoreSheetVersionRef`（型別 `id?`）；`SaveInitialReviewDraft` 加輸出欄位表（照 HTTP 契約的四欄，`totalScore` 是 `decimal(2)`，與 `SubmitInitialReview` 一致） |
| K-6 | 放哪裡、擋不擋 | 做在 `harness-core/spec_lint.py`，跟著既有的 `spec-check`；擋下的目錄算問題，`spec-draft/` 只列出。工具的修改先寫測試（每一種情況改壞一處，確認被擋下），規格格式的說明寫進 `specs/README.md` |
| K-7 | PR | 一張修法 PR（工具、測試、`specs/README.md`、三處規格、裁決、修法紀錄）。範例的執行器不用改（它看實際的輸出），程式不用改，沒有建構 PR |

## 守不到的

- 第二層以下的欄位（K-2）。
- `absent` 寫錯名稱（例如拼錯）時，斷言永遠成立，看不出來（K-1 刻意不查 `absent`）。
- 欄位表寫了、程式卻沒回的欄位：這是另一個方向，範例沒有斷言的欄位，這條檢查不知道。HTTP 層由契約的涵蓋檢查部分補上。
- `given` 裡沒有斷言的步驟。
