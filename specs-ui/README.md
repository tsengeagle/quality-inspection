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

各欄位的意思寫在檔案的註解。不認得的欄位、列的長度與 `columns` 不同、`rules` 沒有被任何範例用到時，轉換腳本判為失敗（建構 PR 實作）。

第一份是 `case-list/`（UI-009 §4.2.2 每一列的按鈕），是試寫（D-141 第 7 點），由下一個修法 PR 加入。
