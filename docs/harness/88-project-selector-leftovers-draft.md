# 草稿 88：專案選擇器留下的四件事

狀態：**已裁決（D-139，2026-12-06）**。負責人對 W-1～W-7 全部照建議裁決。本文件不是律法。

來源：題目清單「做完的題目留下、還沒有立題的事項」第 7 項（D-117 Evidence）：「匯出（UI-017）要不要加專案的條件、可搜尋的選單、`SYSTEM_ADMIN` 選了院區時清單不跟著縮小；後端的 `GET /review-projects` 醫師不能呼叫。」

## 查到的事實（2026-12-06，`main` = `b966404`）

都不是缺陷（律法沒有說，或照 D-117、D-051 在做），不記漏網（`AGENTS.md` §5.0.2）。

| 項目 | 現況 | 怎麼查的 |
|---|---|---|
| 匯出的輸入 | `ExportReport` 收 `reportType`、`hospitalId`、`from`、`to`、`page`、`size`，**沒有 `projectId`**。儀表板 `GetDashboardSummary` 有 `projectId` | `specs/review-case/usecases.yaml` |
| 匯出頁 | 院區是文字框；沒有專案。UI-017 §3.4 的資料列有「專案」欄（`SYSTEM_ADMIN` 的 metadata 形狀沒有） | `report-export-page.component.html`、`ui-page-spec-ui017報表匯出頁.md` |
| `SYSTEM_ADMIN` 用專案篩選 | `projectId` 是參照，可以用來篩選（`permission-matrix.md` §5.1，D-100）；RC-LST-05 案件列表照常採用 | 讀文件 |
| 列出專案 | `ListReviewProjects` 的 `hospitalId` 只有 `SYSTEM_ADMIN` 採用（RP-LST-02）；前端的選單不帶參數 | `specs/review-project/usecases.yaml`、`ProjectSelect` |
| 儀表板的院區 | `SYSTEM_ADMIN` 在文字框打院區；專案選單仍列全部院區的專案（UI-015「本版不做」） | `report-dashboard-page.component.html` |
| 可搜尋的選單 | 沒有資料量的依據（D-117 第 5 點）；`ListReviewProjects` 一次回全部 | 同上 |
| 醫師列出專案 | `REVIEWER`、`REREVIEWER` 不能呼叫（RP-G-01、D-051）；醫師的頁面沒有專案的選單（D-117 第 3 點），沒有畫面需要 | 讀規格與前端 |

### 對照權威文件（D-128）

新增輸入與頁面行為，不是照程式立規則。依據：UI-017 §3.4；`permission-matrix.md` §5.1；D-117；D-051；RP-LST-02。

## 建議

| 題號 | 內容 | 建議 |
|---|---|---|
| W-1 | 匯出加專案的條件 | **做**：`ExportReport` 新增選填 `projectId`，資料列與摘要都只算這個專案的案件（與儀表板相同）。`SYSTEM_ADMIN` 也可以用（參照，§5.1）；它的資料列照舊沒有 `projectId` 欄。不存在的專案不報錯，得到空的結果（與案件列表的 `projectId` 相同） |
| W-2 | `SYSTEM_ADMIN` 選了院區時專案清單縮小 | **做（只改前端）**：儀表板與匯出頁，`SYSTEM_ADMIN` 填了院區時，選單用 `GET /review-projects?hospitalId=` 重新載入；已選的專案不在新清單時改回「全部專案」。其他角色本來就只看到本院（RP-LST-01），不變 |
| W-3 | 可搜尋的選單 | **不做，結案**：沒有資料量的依據；之後真的太多再另立 |
| W-4 | 醫師列出專案 | **不做，結案**：沒有畫面需要；D-051 不變 |
| W-5 | 規則與範例 | 新增 RC-RPT-15（`projectId` 只算那個專案，資料列與摘要一致）。範例：兩個專案的案件只匯出指定的一個、摘要的件數跟著變、`SYSTEM_ADMIN` 用 `projectId` 篩選、不存在的專案得到空結果。紅的凍結 |
| W-6 | 分批 | 修法 PR（裁決、`usecases.yaml`、範例、`api-spec.md` 匯出的 query、UI-017 與 UI-015 的頁面規格）→ 後端建構 PR（`ExportReport` 的條件）→ 前端建構 PR（匯出頁的專案選單、兩頁的院區縮小清單）。HTTP 契約不涵蓋 query，不用過渡形狀 |
| W-7 | 題目清單第 7 項 | 前端建構合併後標完成 |

## 守不到的

- W-2 只有前端單元測試守；院區文字框打錯時清單是空的（後端照輸入縮小）。
- 匯出的 CSV 內容由前端組，規格的範例只看 use case 的輸出。
