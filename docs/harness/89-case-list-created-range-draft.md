# 草稿 89：案件列表的「建立時間區間」篩選

狀態：**已裁決（D-140，2026-12-06）**。負責人對 X-1～X-6 全部照建議裁決（X-3 選 A）。本文件不是律法。

來源：題目清單「做完的題目留下、還沒有立題的事項」第 18 項（D-138 第 7 點）：「UI-009 列了 `createdFrom`、`createdTo`，後端沒有。做法同 D-138，比對 `createdAt`。」

## 查到的事實（2026-12-06，`main` = `2caf39a`）

律法沒有說，不是缺陷，不記漏網（`AGENTS.md` §5.0.2）。

| 項目 | 現況 | 怎麼查的 |
|---|---|---|
| 頁面規格 | UI-009 篩選列「建立時間區間｜date range｜createdAt」；第 10 節建議 `createdFrom`、`createdTo`（`datetime`） | `docs/05-ui/ui-page-spec-*009*.md` |
| 輸出 | 列表每一筆有 `createdAt`（`SYSTEM_ADMIN` 的 metadata 形狀沒有） | `specs/review-case/usecases.yaml` |
| 可為 null | V6 之前已存在的案件 `created_at` 是 NULL，不落在任何時間區間（D-057）；正式環境導入前沒有資料 | `V6__review_case_created_at.sql` |
| 同類的做法 | 匯出依 `createdAt` 過濾，含起不含迄（D-057）；D-138 的到期日區間也是含起不含迄 | decision-log |
| `SYSTEM_ADMIN` | 白名單沒有 `createdAt`（列表的 metadata 形狀，`permission-matrix.md` §5.1 的 UI-009）；不能用白名單以外的欄位篩選，`medicalRecordType` 是當成沒有給（RC-LST-05） | 讀文件 |

### 對照權威文件（D-128）

新增輸入，不是照程式立規則。依據：UI-009；D-057（建立時間的區間）；D-138（同一頁的區間寫法）；RC-LST-05、§5.1（`SYSTEM_ADMIN` 的篩選）。

## 建議

| 題號 | 內容 | 建議 |
|---|---|---|
| X-1 | 參數與邊界 | `createdFrom`、`createdTo`（帶時區），選填，可以只給一端；`createdFrom` 含、`createdTo` 不含，與 D-057、D-138 一致；`createdAt` 是 null 的案件給了區間就不列出 |
| X-2 | 不合理的輸入 | 兩端都給而且 `createdFrom` 不早於 `createdTo`：`BAD_REQUEST`，在角色檢查之後（比照 RC-LST-12） |
| X-3 | `SYSTEM_ADMIN` | **A（建議）：當成沒有給**，比照 RC-LST-05：`createdAt` 不在它的白名單，用它篩選會透露值。前端對它不顯示這個篩選。**B**：採用（只透露建立時間，不是案件內容）。**C**：拒絕 |
| X-4 | 規則與範例 | RC-LST-13（X-1）、RC-LST-14（X-2）、RC-LST-15（X-3）。範例：區間內外、只給一端、兩端的邊界、不合理的區間、`SYSTEM_ADMIN` 給了也不篩選、經過 HTTP 一個。紅的凍結 |
| X-5 | 分批 | 修法 PR → 後端建構 PR → 前端建構 PR（UI-009 的日期區間，與到期日相同的寫法；`SYSTEM_ADMIN` 不顯示）。query 參數不在 HTTP 契約的涵蓋內 |
| X-6 | 題目清單第 18 項 | 前端建構合併後標完成 |

## 守不到的

- 前端把日期換成時間點只有前端單元測試守。
- V6 之前的舊案件（`createdAt` 是 null）在正式環境不存在，範例沒有走到。
