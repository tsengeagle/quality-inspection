# 草稿 86：`SYSTEM_ADMIN` 的白名單在每一個情境、每一層都檢查

狀態：**已裁決（D-137，2026-12-06）**。負責人選 A，H-1～H-8 照建議；§5.1 的不一致照現況補進 §5.1。本文件不是律法。

來源：題目清單「做完的題目留下、還沒有立題的事項」第 13 項（D-123 Evidence「這條檢查守不到的」）：「封閉的範例只有一個情境、只到第一層：別的狀態下會不會多出欄位沒有逐一試。」

## 查到的事實（2026-12-06，`main` = `e6f5724`）

這是閘門的弱點，不是缺陷，不記漏網（`AGENTS.md` §5.0.2）。

| 項目 | 現況 | 怎麼查的 |
|---|---|---|
| 範圍 | `actor.roles` 有 `SYSTEM_ADMIN` 的查詢 17 支（review-case 8、review-project 3、sampling-batch 2、score-sheet 4），D-123 第 1 點 | `specs/*/usecases.yaml` |
| 每支查詢的封閉範例 | **17 支都剛好 1 個**。`SYSTEM_ADMIN` 執行成功的次數最多 3 次（`ListReviewCases`、`ListScoreSheetSummaries`），其中只有 1 次有 `only` | 掃 `specs/*/examples.yaml`（`as` 是只有 `SYSTEM_ADMIN` 的操作者、結果 `SUCCESS`） |
| 白名單寫在哪 | 只有 `docs/02-ddd/permission-matrix.md` §5.1（文件）；可執行的只有各範例自己寫的 `only` | 讀文件 |
| 深度 | `spec_lint` 只要求第一層；第二層以下由寫範例的人決定（D-123 第 3 點） | `specs/README.md` 第九節 |
| 程式怎麼遮罩 | 案件詳情用 `CaseDetailMetadataMapper` 另外組一份 metadata；生命週期與稽核軌跡在用例裡判斷角色。遮罩不依案件狀態分支，但每支寫法不同，沒有共用的白名單 | `GetReviewCaseDetailUseCase.java:49`、`GetCaseLifecycleUseCase.java:35`、`ListAuditTrailsUseCase.java:36` |
| 讀取有沒有副作用 | 查詢不寫讀取紀錄（找不到讀取紀錄的程式） | `git grep` |
| 範例執行器 | `ExampleRunner.java` 執行 `only`（第 1014 行）；屬於測試程式，不在問題側 | 讀程式 |

風險是：某支查詢在別的狀態（例如進入複審、結案、取消）會多回一個欄位，或在第二層（例如列表的每一筆、章節裡的題目）多回欄位，現在的 17 個封閉範例都看不到。

## 建議

| 題號 | 內容 | 建議 |
|---|---|---|
| H-1 | 白名單寫成可執行的形式 | **A（建議）**：每支 `SYSTEM_ADMIN` 讀得到的查詢，在 `usecases.yaml` 的 `output` 加 `visible_to: { SYSTEM_ADMIN: [路徑…] }`，路徑可以到任何一層（例如 `content[*].caseId`）。它就是 `permission-matrix.md` §5.1 在這支查詢的樣子，兩者要一致。**B**：維持只有範例的 `only`，多寫幾個狀態的封閉範例（每支查詢 × 每個狀態，數量很大，而且新增狀態時沒人會記得補）。**C**：不做，接受現況 |
| H-2 | 在哪些情境檢查 | **A（建議）：影子執行**。範例執行器在每個範例的斷言全部做完之後，把這個範例裡**任何操作者**成功執行過的、`SYSTEM_ADMIN` 讀得到的查詢，用同樣的輸入以 `SYSTEM_ADMIN` 再執行一次；成功時，輸出中每一個不是 null 的屬性都必須在 `visible_to` 之內。這樣每個範例走到的狀態都會被檢查，不用另寫範例。**B**：只檢查範例裡本來就以 `SYSTEM_ADMIN` 執行的那幾次（每支 1～3 次，覆蓋不多） |
| H-3 | 影子執行的邊界 | 在斷言之後才執行，不影響範例原本的結果；`SYSTEM_ADMIN` 被拒絕（例如輸入裡帶了它不能用的篩選）時略過，不算失敗；只對查詢（`kind: query`）。報告列出每支查詢被影子執行的次數與走到的案件狀態 |
| H-4 | `spec_lint` | `closed_output_roles` 列出的角色讀得到的查詢，必須有 `visible_to` 那個角色的清單，沒有就擋下。D-123 的封閉範例規則**保留**（它守的是「至少有一個情境被實際比對」，與影子執行互補） |
| H-5 | 清單太寬 | 和 D-123 一樣守不到：`visible_to` 列了不該給的欄位，靠審查與 §5.1 對照。修法 PR 起草時逐支對照 §5.1，不一致的列出來請負責人裁決（D-128 的「對照權威文件」） |
| H-6 | 格式與 harness-core | `visible_to` 是 `usecases.yaml` 的新欄位（封閉結構要加進格式表）；角色名稱不寫死在 `spec_lint`，照 D-123 第 8 點從 `closed_output_roles` 來 |
| H-7 | 分批 | **修法 PR**（裁決、`specs/README.md`、17 支的 `visible_to`、`spec_lint` 與它的測試）→ **建構 PR**（`ExampleRunner` 的影子執行與報告，`ExampleRunnerTest` 補「多回一個欄位會被擋下」「第二層多回會被擋下」「被拒絕時略過」）。影子執行打開時如果找到超出白名單的欄位，那是真的漏網：記進 `12-escaped-defects.md`，另立題目修，建構 PR 先凍結 |
| H-8 | 題目清單第 13 項 | 做完標完成 |

## 守不到的

- 範例沒走到的狀態：影子執行只覆蓋現有範例走到的狀態，覆蓋面比現在大很多，但不是全部。
- HTTP 層：守的是 use case 的輸出；回應的形狀由 `http.yaml` 的契約守。
- `visible_to` 寫得太寬（H-5）。
