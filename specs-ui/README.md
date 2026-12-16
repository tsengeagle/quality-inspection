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

第四份是 `batch-list-page/`（D-170）：抽選批次列表（UI-007）整頁裡依登入者決定看得到什麼的部分。一列是一種登入脈絡用一種網址參數開這一頁；執行器畫整頁，不先抽函式（D-170 第 2 點）。 D-181 加了 `load`、`metrics`、`message`、`reads` 四欄：讀取中、讀清單失敗、重跑失敗時的畫面（UI007-PAGE-09、10）。 D-185 加了 `url_filter`、`sent_filter`、`filter_chips` 三欄：網址的 `batchId` 不採用（UI007-PAGE-11）。 D-186 加了 `project_input` 一欄：專案輸入框顯示網址的 projectId（UI007-PAGE-12）。

第五份是 `case-list-page/`（D-171）：案件列表（UI-009）整頁裡依登入者決定看得到什麼的部分。一列是一種登入脈絡、一種假的回應、一種網址參數；`response` 欄決定假的查詢回完整形狀、metadata 形狀或沒有案件。 D-181 加了 `empty_hint`、`message` 兩欄，`response` 多了查詢失敗與一直不回的值（UI009-PAGE-10、11）。

第六份是 `dashboard-page/`（D-172）：儀表板（UI-015）裡依登入者決定看得到什麼、送出什麼的部分。一列是一種登入脈絡，加上執行器要不要在表單裡填院區。

第七份是 `export-page/`（D-174）：報表匯出（UI-017）裡依登入者、依回應的形狀決定看得到什麼、送出什麼的部分。一列是一種登入脈絡加一種假的回應；`response` 欄決定假的匯出服務回完整、分數被遮罩、metadata、兩種形狀混在一起或零筆。

第八份是 `sampling-execute-page/`（D-175）：抽選執行頁（UI-006）在哪一種狀態下看得到哪些區塊、可以按哪些按鈕。這一頁不看登入者；一列是一種假的 `execute-context` 加上執行器依序做的步驟（`steps` 欄），其餘欄位是做完之後的畫面。 D-181 加了 `message` 欄，`context` 多了讀取中與讀取失敗、`steps` 多了 `preview_fail`（UI006-PAGE-07～09）。

第九份是 `revision-history-page/`（D-176）：revision 歷程頁（UI-014）讀到資料之後畫面上出現什麼。這一頁不看登入脈絡的角色，看的是案件詳情回應的形狀、案件狀態與後端這次採用的身分；一列是一種假的回應（`load` 欄決定回三筆、零筆、錯誤或一直不回）加上網址的頁籤參數。 D-181 加了 `message`、`buttons` 兩欄，`load` 的失敗分成 `forbidden`、`not_found`、`failed`、`offline`（UI014-PAGE-07）。

第十、十一份是 `initial-review-page/`、`rereview-page/`（D-177）：初審作業頁（UI-012）與複審作業頁（UI-013）進來之後有哪些區塊、哪些按鈕、能不能改。兩頁不看登入脈絡；一列是一種假的案件詳情（載入結果、案件狀態、後端給的作業脈絡與允許的動作、題目），後面的欄位是畫面。表單的互動與命令的流程不在這裡，由兩頁的單元測試守。

第十二份是 `case-detail-page/`（D-178）：案件詳情頁（UI-010）讀到資料之後有哪些區塊、哪些導頁按鈕。這一頁不看登入脈絡；一列是一種假的案件詳情（載入結果、回應的形狀、後端採用的身分、是不是本案目前的醫師、案件狀態、有沒有複審提交），後面的欄位是畫面。執行器另外按下每個按鈕檢查導到的路由，並檢查醫師的畫面上沒有分數與評語。作答內容區的內容不在這裡，由頁面的單元測試守。

第十三份是 `case-assignment-page/`（D-179）：案件分派頁（UI-011）讀到資料之後有哪些輸入、哪些按鈕、提交按鈕能不能按。這一頁不看登入脈絡；一列是一種假的分派脈絡與候選人清單，加上執行器替使用者做的操作（`pick` 點候選人、`due` 填截止日），後面的欄位是畫面。按下提交送出什麼不在這裡，由頁面的單元測試守。 D-181 加了 `candidates_error` 欄（UI011-PAGE-10）。

第十七份是 `identity-change/`（D-182）：頁面開著的時候登入的身分改變，什麼算改變、各頁怎麼反應。一列是一頁加上一種登入脈絡的變化；執行器從真的路由表找到這一頁，照路由的寫法畫出來（子元件不畫、讀資料的服務一直不回），換一次登入脈絡，比對頁面是不是換成新建立的、進頁面時讀的端點被呼叫幾次。

第十八份是 `list-paging/`（D-183）：兩個清單頁（UI-009、UI-007）的換頁。一列是一頁、進頁面時網址的 `page`、假的後端的總筆數、使用者做的一件事；執行器在真的頁面上執行（UI-007 照路由的寫法包在 `IdentityScopeComponent` 裡），假的 Router 把頁面要改的查詢參數併回網址，比對依序送給後端的頁碼、清單的位置顯示什麼、換頁列的文字與兩個按鈕、做完之後網址的 `page`。

第十四到十六份不是頁面，是每一頁都會用到的零件（D-180）：`actor-roles/`（shell 給的角色字串怎麼整理成五個正式角色、主要角色是哪一個）、`access-permissions/`（持有哪些角色就有哪些權限、進得了哪些有進入條件的頁面）、`access-directives/`（`appHasPermission`、`appCanAccess` 什麼時候顯示內容、登入脈絡改變時重新判斷）。這三份的執行器不畫頁面，直接呼叫真的服務與 directive，只有 shell 的來源是假的。各頁拿這些零件顯示什麼，在各頁自己的規格。
