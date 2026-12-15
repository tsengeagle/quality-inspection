# 頁面行為的規格（D-141）

本目錄是律法（`law/manifest.txt` 的 `spec`），修改需要修法紀錄與簽章。`specs/` 是後端的規格（`spec_lint` 檢查）；這裡是前端頁面行為的規則與範例，由前端的單元測試執行（D-141 第 5 點，建構 PR 之後）。

每一頁一個目錄，裡面一個 `rules.yaml`：

| 欄位 | 內容 |
|---|---|
| `spec_version` | `1` |
| `kind` | `ui-rules` |
| `page` | 頁面編號，例如 `UI-009` |
| `component` | 執行範例的元件 |
| `sources` | 依據（`doc`、`decision`） |
| `rules[]` | `id`、`text`、`source` |
| `examples` | `columns`（欄位名稱）與 `rows`（每一列的值，順序同 `columns`）；`null` 表示沒有 |

各欄位的意思寫在檔案的註解。不認得的欄位、列的長度與 `columns` 不同時，轉換腳本（`frontends/quality-inspection-frontend/tools/ui-rules/`）判為失敗。範例的列沒有規則編號，所以不檢查每條規則有沒有被範例用到。

改了 `rules.yaml` 之後，在前端的目錄執行 `node tools/ui-rules/generate.js` 重新產生 `src/app/contract/ui-rules.generated.ts`；`npm run contract:check` 會比對兩者是否同步，CI 也執行它。

第一份是 `case-list/`（UI-009 §4.2.2 每一列的按鈕），是試寫（D-141 第 7 點）。

第二份是 `route-access/`（D-168）：哪一種登入脈絡進得了哪一條路由。它不是單一頁面，`page` 填 `ROUTES`、`component` 填 `route-guards`；一列是一種登入脈絡進一條路由。產生的 `ui-rules.generated.ts` 是律法（D-168 第 8 點），跟著 `rules.yaml` 在同一個修法 PR 裡改。

第三份是 `batch-list/`（D-169）：抽選批次列表（UI-007）每一列的三個按鈕。一列是一種登入脈絡看一種狀態的批次。

第四份是 `batch-list-page/`（D-170）：抽選批次列表（UI-007）整頁裡依登入者決定看得到什麼的部分。一列是一種登入脈絡用一種網址參數開這一頁；執行器畫整頁，不先抽函式（D-170 第 2 點）。

第五份是 `case-list-page/`（D-171）：案件列表（UI-009）整頁裡依登入者決定看得到什麼的部分。一列是一種登入脈絡、一種假的回應、一種網址參數；`response` 欄決定假的查詢回完整形狀、metadata 形狀或沒有案件。

第六份是 `dashboard-page/`（D-172）：儀表板（UI-015）裡依登入者決定看得到什麼、送出什麼的部分。一列是一種登入脈絡，加上執行器要不要在表單裡填院區。

第七份是 `export-page/`（D-174）：報表匯出（UI-017）裡依登入者、依回應的形狀決定看得到什麼、送出什麼的部分。一列是一種登入脈絡加一種假的回應；`response` 欄決定假的匯出服務回完整、分數被遮罩、metadata、兩種形狀混在一起或零筆。

第八份是 `sampling-execute-page/`（D-175）：抽選執行頁（UI-006）在哪一種狀態下看得到哪些區塊、可以按哪些按鈕。這一頁不看登入者；一列是一種假的 `execute-context` 加上執行器依序做的步驟（`steps` 欄），其餘欄位是做完之後的畫面。

第九份是 `revision-history-page/`（D-176）：revision 歷程頁（UI-014）讀到資料之後畫面上出現什麼。這一頁不看登入脈絡的角色，看的是案件詳情回應的形狀、案件狀態與後端這次採用的身分；一列是一種假的回應（`load` 欄決定回三筆、零筆、錯誤或一直不回）加上網址的頁籤參數。

第十、十一份是 `initial-review-page/`、`rereview-page/`（D-177）：初審作業頁（UI-012）與複審作業頁（UI-013）進來之後有哪些區塊、哪些按鈕、能不能改。兩頁不看登入脈絡；一列是一種假的案件詳情（載入結果、案件狀態、後端給的作業脈絡與允許的動作、題目），後面的欄位是畫面。表單的互動與命令的流程不在這裡，由兩頁的單元測試守。
