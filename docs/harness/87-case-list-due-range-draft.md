# 草稿 87：案件列表的「到期日區間」篩選

狀態：**已裁決（D-138，2026-12-06）**。負責人對 V-1～V-9 全部照建議裁決。本文件不是律法。

來源：題目清單「做完的題目留下、還沒有立題的事項」第 6 項：「案件列表的『到期日區間』篩選：UI-009 列了，後端沒有。（D-110、D-111，原第 17 題）」。D-110 Evidence：「將來要做時得先決定它比對的是哪一個期限」。

## 查到的事實（2026-12-06，`main` = `07249bb`）

範圍（`ListReviewCases`）已立法。後端沒有這個輸入是律法沒有說，不是缺陷，不記漏網（`AGENTS.md` §5.0.2）。

| 項目 | 現況 | 怎麼查的 |
|---|---|---|
| 頁面規格 | UI-009 篩選列有「到期日區間｜date range｜dueAt」與「建立時間區間｜createdAt」；第 10 節建議參數 `dueFrom`、`dueTo`、`createdFrom`、`createdTo`（`datetime`） | `docs/05-ui/ui-page-spec-*009*.md` 第 306、307、601～604 行 |
| 規格的輸入 | `ListReviewCases` 沒有任何期限或時間的輸入 | `specs/review-case/usecases.yaml` |
| 列表的 `dueAt` | 目前階段的期限（RC-LST-08，D-110）：待複審、複審中是複審期限，還沒有指派複審醫師時是 null；其他狀態是初審期限（還沒有指派初審醫師時是 null） | 同上；`ReviewCaseQueryAdapter.currentStageDueAt` |
| 篩選怎麼做 | 其他篩選都是資料庫的條件（`buildPredicates`）；目前階段的期限可以用 `CASE` 寫成條件 | `ReviewCaseQueryAdapter.java` |
| HTTP 契約 | 不涵蓋 query 參數（`specs/README.md` 第七節第 8 點）；加輸入不改回應形狀，不用過渡形狀，前端的型別檔也不會落後 | 讀文件 |
| `SYSTEM_ADMIN` | 列表的白名單有 `dueAt`（RC-LST-03），用它篩選不違反「不能用白名單以外的欄位篩選」 | `permission-matrix.md` §5.1 |
| 時間的格式 | HTTP 的時間要帶時區（D-073、D-075、D-124） | decision-log |
| 前端 | 篩選列沒有到期日區間 | `frontends/.../features/cases` |

### 對照權威文件（D-128）

這題是新增輸入，不是照程式立規則。依據：UI-009 篩選欄位與第 10 節；RC-LST-08（列表顯示的期限）；D-110 Evidence；D-073、D-075（時間帶時區）。

## 建議

| 題號 | 內容 | 建議 |
|---|---|---|
| V-1 | 比對哪一個期限 | **A（建議）：目前階段的期限，也就是列表顯示的 `dueAt`（RC-LST-08）**。使用者看到什麼就篩什麼。**B**：一律初審期限。**C**：初審或複審任一個落在區間 |
| V-2 | 參數 | `dueFrom`、`dueTo`，`datetime`（帶時區），都是選填，可以只給一端 |
| V-3 | 區間的邊界 | **A（建議）：`dueFrom` 含、`dueTo` 不含**（`dueFrom <= dueAt < dueTo`）。前端選「到 12/10」時送 12/11 00:00（台北時間），不會漏掉當天最後一刻。**B**：兩端都含 |
| V-4 | 沒有期限的案件 | 只要給了任一端，`dueAt` 是 null 的案件（還沒指派、待複審但還沒指派複審醫師）不列出 |
| V-5 | 不合理的輸入 | `dueFrom` 不早於 `dueTo`：`BAD_REQUEST`（與 RC-LST-02 一致，在角色檢查之後）；不帶時區：照 D-075 拒絕 |
| V-6 | 角色 | 五個角色都可以用；`SYSTEM_ADMIN` 也可以（`dueAt` 在白名單內） |
| V-7 | 建立時間區間 | **不在這一題**。UI-009 同一列還有 `createdFrom`、`createdTo`，後端也沒有；加進題目清單另立（做法相同，比對的欄位沒有爭議） |
| V-8 | 規則與範例 | 新增 RC-LST-11（第 1、3、4 點）、RC-LST-12（第 5 點）。範例：初審期限落在區間內外、複審中看複審期限而不是初審期限、只給一端、`dueTo` 那一刻不列出、沒有期限的不列出、`dueFrom` 不早於 `dueTo` 被拒、經過 HTTP 一個。在現在的程式上紅的凍結 |
| V-9 | 分批 | 修法 PR（裁決、`usecases.yaml` 的輸入與規則、範例、`api-spec.md` §10.1 的 query）→ 後端建構 PR（`ReviewCaseQueryCriteria`、`buildPredicates`、controller 的 query 參數、解凍範例）→ 前端建構 PR（UI-009 的日期區間、送出時換成台北時間的 00:00） |

## 守不到的

- 前端把日期換成時間點的方式只有前端單元測試守。
- 規格的範例不管畫面上日期選擇器的行為。
