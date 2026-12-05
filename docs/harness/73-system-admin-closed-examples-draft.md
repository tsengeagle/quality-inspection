# 草稿 73：`SYSTEM_ADMIN` 讀得到的查詢，必須有封閉的範例

狀態：**已裁決**（2026-12-05 起草；負責人當天全部照建議裁決，條文是 D-123）。本文件不是律法；題號只在本文件使用（S-1～S-7）。來源是題目清單第 11 題（草稿 49 第五節、漏網紀錄 E-10、E-11 的共同成因）。

## 一、問題

`SYSTEM_ADMIN` 只能看白名單裡的案件欄位（`docs/02-ddd/permission-matrix.md` §5.1）。白名單是一張表，但「哪些查詢要套用它」沒有清單：E-10（案件列表）、E-11（匯出）都是某一支查詢多給了欄位，而當時沒有任何東西會發現。

範例的 `only` 可以把一次輸出封閉起來：輸出裡不是 null 的屬性都必須在清單裡，多一個欄位就失敗。D-100 之後有四支查詢有這種範例，但沒有檢查要求「每一支都要有」。新增一支查詢、或既有的查詢多回一個欄位時，仍然靠人記得。

## 二、現況（2026-12-05 讀規格並實測）

做法：讀四個目錄的 `usecases.yaml`，列出 `actor.roles` 有 `SYSTEM_ADMIN` 的 use case；再用暫時的範例（`only: { ".": [zzz] }`，一定失敗）以 `SYSTEM_ADMIN` 身分各讀一次，從失敗訊息讀出實際拿到的欄位。暫時的範例沒有提交。

- `actor.roles` 有 `SYSTEM_ADMIN` 的 use case 共 **17 支，全部是查詢**（沒有命令）。
- 已經有封閉範例的 **4 支**；有 `SYSTEM_ADMIN` 的範例但沒有 `only` 的 **9 支**；完全沒有 `SYSTEM_ADMIN` 範例的 **4 支**。

| 目錄 | 查詢 | 現有的 `SYSTEM_ADMIN` 範例 | `SYSTEM_ADMIN` 實際拿到的（不是 null 的） |
|---|---|---|---|
| review-case | `ListReviewCases` | 有 `only`（`content[*]`；沒有封閉最外層） | 每列：白名單八欄。最外層另有 `page`、`size`、`totalElements`、`totalPages` |
| review-case | `GetReviewCaseDetail` | 有 `only`（`.`） | `caseId`、`caseStatus`、`projectName`、`hospitalId`、`reviewerId`、`rereviewerId`、`updatedAt` |
| review-case | `GetRevisionHistory` | 有 `only`（`.`、`entries[*]`） | 與範例相同 |
| review-case | `ExportReport` | 有 `only`（`rows[*]`；沒有封閉最外層與 `summary`） | 每列七欄；最外層另有 `reportType`、`summary`（七個統計數字）、分頁四欄 |
| review-case | `GetSubmissionDetail` | 只有 `absent` | `submissionId`、`caseId`、`stage`、`revisionNo`、`status`、`reviewerId`、`submittedAt`、`maskedFields` |
| review-case | `GetCaseLifecycle` | 只有 `absent`（`detail`） | 每筆：`id`、`entityType`、`entityId`、`action`、`actorUserId`、`actorUserName`、`hospitalId`、`occurredAt` |
| review-case | `ListAuditTrails` | 只有 `absent`（`detail`） | 每筆同上；最外層有分頁 |
| review-case | `GetDashboardSummary` | 沒有斷言欄位 | 七個統計數字 |
| review-project | `ListReviewProjects` | 沒有斷言欄位 | 每筆十一欄（含 `qualityThreshold`、兩個權重） |
| review-project | `GetReviewProjectDetail` | **沒有** | 十二欄（完整） |
| review-project | `GetReviewProjectVersion` | **沒有** | `versionNo`、`published` |
| sampling-batch | `ListSamplingBatches` | 沒有斷言欄位 | 每筆十三欄（含 `projectName`、各種筆數）；最外層有分頁 |
| sampling-batch | `GetSamplingBatchDetail` | 只有 `absent`（`selectedCases`） | 十欄加 `ruleSnapshot`（四欄）；沒有 `selectedCases` |
| score-sheet | `ListScoreSheetSummaries` | 沒有斷言欄位 | 每筆六欄 |
| score-sheet | `GetScoreSheetDetail` | 沒有斷言欄位 | 六欄 |
| score-sheet | `GetScoreSheetSections` | **沒有** | 章節與題目（完整） |
| score-sheet | `GetScoreSheetVersion` | **沒有** | 三欄 |

### 2.1 對照權威文件（E-10 的教訓：照程式立法之前先對照）

| 查詢 | 權威文件怎麼說 | 判斷 |
|---|---|---|
| 案件的四支（列表、詳情、歷程、匯出） | 白名單 §5.1；D-100 | 已經對過，這次實測相符 |
| `GetSubmissionDetail` | RC-SBV-02。**`permission-matrix.md` §5.1 的補充寫它「有用 `only` 封閉的範例」，實際是 `absent`** | 文件與範例不符，這次補上就相符 |
| 生命週期、稽核軌跡 | 規則只說 `SYSTEM_ADMIN` 沒有 `detail`。其餘八欄（誰、什麼時候、做了什麼動作）不在白名單，白名單也沒有提稽核紀錄 | **沒有找到權威文件說這八欄可以給。** 見 S-5 |
| 儀表板 | 只有統計數字，沒有個別案件的欄位 | 沒有找到明文；見 S-5 |
| 抽選的兩支 | 規則已經拿掉 `selectedCases`。其餘是批次的筆數與規則快照，不是案件的內容 | 沒有找到明文；見 S-5 |
| 專案、評分表的七支 | `permission-matrix.md` §5 明寫 `SYSTEM_ADMIN` 的題目定義用 `GET /score-sheets/{id}/sections`；專案與評分表是設定，不是案件的內容 | 評分表章節有明文；其他沒有找到，照「設定不是案件內容」理解 |

這次實測**沒有發現新的、明顯超出白名單的案件欄位**。但上表有三組是「沒有找到明文」，不是「確認可以」。

## 三、待裁決

| 題號 | 題目 | 選項 | 建議 |
|---|---|---|---|
| S-1 | 檢查的範圍 | A：`actor.roles` 有 `SYSTEM_ADMIN` 的每一支查詢（現在 17 支）。B：只有 review-case 與 sampling-batch（與案件有關的 10 支）。C：只有 review-case（8 支） | **A**。問題就是「哪些要套用沒有清單」；用角色來定範圍，新增查詢時不用有人判斷它算不算。專案與評分表的範例寫起來是「全部欄位」，成本是多 7 個範例 |
| S-2 | 什麼樣的範例算數 | 執行者的角色**只有** `SYSTEM_ADMIN`（同時是管理者的不算）；結果是 `SUCCESS`；`then` 或 `observe` 的斷言有 `only` | 照左列 |
| S-3 | 要封閉到多深 | A：有 `only` 就算。B：`only` 必須有 `.`（最外層）；而且輸出裡每一個「物件或物件清單」的欄位，要嘛在 `only` 有對應的路徑（`x` 或 `x[*]`），要嘛列在 `absent`。只檢查第一層，更深的不檢查。C：每一層都要 | **B**。A 太弱：案件列表與匯出現在都沒有封閉最外層。C 要讓檢查看懂巢狀的型別，成本高；第二層以下留給審查，寫明是限制 |
| S-4 | 要不要有豁免的寫法 | A：沒有，17 支都補。B：可以在 `not_covered` 寫理由 | **A**。數量小；有豁免就又回到「靠人判斷」 |
| S-5 | 沒有找到明文的三組（稽核紀錄的八欄、儀表板的統計、抽選批次的筆數與規則快照）怎麼封閉 | A：照現況封閉，裁決條文明寫「`SYSTEM_ADMIN` 可以看這些，因為不是案件的內容」，並補進 `permission-matrix.md`。B：先收斂再封閉（例如稽核紀錄拿掉 `actorUserName`） | **A，但這是業務判斷，請負責人決定**。尤其稽核紀錄：`SYSTEM_ADMIN` 現在看得到每個案件誰在什麼時候做了什麼動作（沒有內容） |
| S-6 | 順帶處理 | (1) `permission-matrix.md` §5.1 說提交明細有 `only`，補上範例後相符，不用改文件。(2) 案件列表、匯出的範例補上最外層。(3) 案件列表的 `usecases.yaml` 輸出只寫了 `content`，實際還有分頁四欄——要不要補進輸出的欄位表 | (1)(2) 照做。(3) **不在這一題處理**：其他分頁的查詢也一樣，另外立題 |
| S-7 | 分批 | 一張修法 PR：裁決、`spec_lint.py` 的檢查與自我測試、17 支查詢的範例（4 支補強、13 支新增）、`permission-matrix.md` 的補充、`specs/README.md` 的說明。範例只是把現況封閉，預期全部通過，**不需要建構 PR**。若有範例失敗，表示找到新的漏網，停下來回報 | 照左列 |

## 四、沒有驗證的

- 實測只讀了一種情境（每支查詢一個案件或批次的狀態）。別的狀態下會不會多出欄位（例如結案後的案件、失敗的批次），沒有逐一試；封閉的範例也只守它執行的那個情境。
- `only` 只管不是 null 的屬性。原本是 null、某個情境才有值的欄位，要那個情境有範例才守得到。
- S-3 選 B 時，第二層以下（例如 `ruleSnapshot` 裡面、章節裡的題目）檢查不會要求封閉。
- `spec_lint.py` 現在能不能從 `output_types` 判斷一個欄位是不是物件，我讀過欄位表的格式（`list<型別>`、型別名稱），還沒有寫程式確認每個目錄都判斷得出來。
- HTTP 層（`http.yaml` 的形狀）不在這一題：這裡守的是 use case 的輸出。
