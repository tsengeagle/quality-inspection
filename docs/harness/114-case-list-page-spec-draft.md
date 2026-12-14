# 草稿 114：UI-009 頁面其餘部分的頁面行為規格（題目清單第 22 題的第四個範圍）

狀態：**已裁決**（負責人 2026-12-14：P-1～P-10 都照建議，條文是 D-171）。

來源：題目清單第 22 題；負責人 2026-12-14：「UI-009 其餘部分」。

## 一、範圍與做法

- 範圍是案件列表（UI-009）整頁裡「依登入者決定看得到什麼」的部分：三個頁籤、預設頁籤、查詢帶哪一種條件、專案的篩選、建立日期的篩選、metadata 的提示、視角的標示、表格的欄位。每一列的按鈕已經立法（D-141，`specs-ui/case-list/`），不在這一份。
- 這次做的（2026-12-14，`main` = `9c63bdc5`）：
  - 讀了頁面元件（`.ts`、`.html`）、`case-work-queue-table`、`case-work-queue-filter-bar`、`case-summary-header`、`mode-indicator-strip`、`cases.service.ts` 的 `getCases`、`actor-role.resolver.ts`。
  - **實測**：暫時寫一支 Karma 測試，用真的 `ActorContextService`、真的頁面元件與六個子元件（只有 `CasesService`、`ReviewProjectsService`、`Router` 是假的），對 17 種登入脈絡畫出整頁，另外測了 12 種網址參數（ChromeHeadless，1 個測試通過，0.2 秒）。假的回應照後端的規則給：持有 `SYSTEM_ADMIN` 的人拿到 metadata 形狀，其他人拿到完整形狀。測試檔已刪除。
  - 對照頁面規格 `ui-page-spec-ui009案件列表頁.md`、`permission-matrix.md` §4 與 §5.1、後端規格 `specs/review-case/usecases.yaml` 的 `ListReviewCases`（RC-LST-01～15）、後端 `ListReviewCasesUseCase.java`。
- 沒有做的：沒有在瀏覽器裡操作；沒有對執行中的後端驗證；沒有跑 E2E。

## 二、現況

### 2.1 程式怎麼判斷

| 項目 | 算法 |
|---|---|
| 主要角色 | 持有的角色裡優先序最高的：`SYSTEM_ADMIN` > `HOSPITAL_MANAGER` > `AUDITOR` > `REREVIEWER` > `REVIEWER`。角色寫的順序不影響 |
| 「我的佇列」頁籤 | 持有 `REVIEWER` 或 `REREVIEWER`（聯集） |
| 「我管理的專案」頁籤 | 主要角色是 `HOSPITAL_MANAGER`（等於「持有 `HOSPITAL_MANAGER` 而且沒有 `SYSTEM_ADMIN`」） |
| 預設頁籤 | 看主要角色：`SYSTEM_ADMIN` →「所有案件」；`HOSPITAL_MANAGER` →「我管理的專案」（預設狀態「待分派」）；兩種醫師 →「我的佇列」；`AUDITOR` → 有醫師角色時「我的佇列」，否則「所有案件」 |
| 專案的篩選 | 持有 `SYSTEM_ADMIN`、`HOSPITAL_MANAGER`、`AUDITOR` 任何一個（聯集，D-117） |
| 建立日期的篩選 | 沒有持有 `SYSTEM_ADMIN`（D-140） |
| metadata 視角（提示、標示、表格欄位、每一列的按鈕） | **看回應**：這一頁第一筆的 `projectionType` 是 `METADATA_ONLY`。不看角色 |
| 視角的標示 | metadata →「唯讀（metadata-only）」；主要角色是 `HOSPITAL_MANAGER` →「管理者視角」；其他 →「審查佇列」 |

後端（RC-LST-03，`ListReviewCasesUseCase`）：只要持有 `SYSTEM_ADMIN`，回應就是 metadata 形狀，不管還有沒有其他角色。

### 2.2 實測結果（網址沒有參數）

| 登入脈絡 | 頁籤 | 選中 | 查詢 | 專案篩選 | 建立日期 | metadata 提示 | 標示 | 內容欄（來源案件、病歷類型） | 待分派的列有「指派」 |
|---|---|---|---|---|---|---|---|---|---|
| `HOSPITAL_MANAGER` | 所有案件／我管理的專案 | 我管理的專案 | 狀態＝待分派 | 有 | 有 | 沒有 | 管理者視角 | 有 | 有 |
| `REVIEWER`、`REREVIEWER`、兩者都有 | 我的佇列／所有案件 | 我的佇列 | 等我處理 | 沒有 | 有 | 沒有 | 審查佇列 | 有 | 沒有 |
| `AUDITOR` | 所有案件 | 所有案件 | 不篩選 | 有 | 有 | 沒有 | **審查佇列** | 有 | 沒有 |
| `SYSTEM_ADMIN` | 所有案件 | 所有案件 | 不篩選 | 有 | 沒有 | 有 | 唯讀（metadata-only） | 沒有 | 沒有 |
| `HOSPITAL_MANAGER` + `REVIEWER` | 我的佇列／所有案件／我管理的專案 | 我管理的專案 | 狀態＝待分派 | 有 | 有 | 沒有 | 管理者視角 | 有 | 有 |
| `HOSPITAL_MANAGER` + `AUDITOR` | 所有案件／我管理的專案 | 我管理的專案 | 狀態＝待分派 | 有 | 有 | 沒有 | 管理者視角 | 有 | 有 |
| `AUDITOR` + `REVIEWER` | 我的佇列／所有案件 | 我的佇列 | 等我處理 | 有 | 有 | 沒有 | 審查佇列 | 有 | 沒有 |
| `HOSPITAL_MANAGER` + `SYSTEM_ADMIN` | 所有案件（**沒有「我管理的專案」**） | 所有案件 | 不篩選 | 有 | 沒有 | 有 | 唯讀（metadata-only） | 沒有 | **沒有** |
| `AUDITOR` + `SYSTEM_ADMIN` | 所有案件 | 所有案件 | 不篩選 | 有 | 沒有 | 有 | 唯讀（metadata-only） | 沒有 | 沒有 |
| `REVIEWER` + `SYSTEM_ADMIN` | 我的佇列／所有案件 | 所有案件 | 不篩選 | 有 | 沒有 | 有 | 唯讀（metadata-only） | 沒有 | 沒有 |
| 沒有解析 | 所有案件 | **沒有** | **等我處理** | 沒有 | 有 | 沒有 | 審查佇列 | 有 | 沒有 |

七個狀態按鈕對每一種登入脈絡都一樣。到期日的篩選每個人都有。

### 2.3 實測結果（網址帶參數）

| 情境 | 結果 |
|---|---|
| `HOSPITAL_MANAGER`、`AUDITOR`、`SYSTEM_ADMIN` 開 `?tab=MY_QUEUE` | **照樣生效**：查詢帶「等我處理」（結果一定是空的）；畫面上沒有「我的佇列」頁籤，沒有任何頁籤是選中的 |
| `REVIEWER` 開 `?tab=BOGUS` | 當成不篩選；沒有頁籤選中 |
| `REVIEWER`、`AUDITOR` 開 `?tab=MY_MANAGED_PROJECTS`（前者再帶 `status=CLOSED`） | 改用預設頁籤，網址的狀態不沿用（§4.2.1 第 6 點，已有測試） |
| `REVIEWER` 開 `?status=BOGUS` | 把 `BOGUS` 送給後端（後端會拒絕，RC-LST-02） |
| `SYSTEM_ADMIN`，這一頁沒有案件 | **沒有 metadata 提示，標示是「審查佇列」** |
| `REVIEWER` 開 `?projectId=P1&batchId=B9` | `projectId` 不送（D-117）；`batchId` 照送，顯示「批次：B9」 |
| `SYSTEM_ADMIN` 開 `?createdFrom=…&createdTo=…&projectId=P1` | 建立日期不送（D-140）；`projectId` 照送 |

## 三、對照權威文件（D-128）

### 3.1 權限與可見性

| 編號 | 發現 | 權威文件怎麼說 | 程式現況 |
|---|---|---|---|
| F-1 | `SYSTEM_ADMIN` 的頁面沒有案件時，不顯示 metadata 提示，標示變成「審查佇列」 | 頁面規格 §3.5、§7.1：`SYSTEM_ADMIN` 僅 metadata 視角 | metadata 視角只從第一筆回應判斷，沒有資料就判斷不出來。沒有外洩（沒有列），但標示是錯的 |
| F-2 | 網址指定登入者沒有的「我的佇列」照樣生效 | §4.2.1 第 3 點：管理者、稽核、`SYSTEM_ADMIN` 不顯示「我的佇列」；第 6 點只規定「我管理的專案」看不到時改用預設頁籤 | 只檢查「我管理的專案」。沒有越權（後端回空的），但畫面是空的列表、沒有頁籤選中。不認得的值也一樣沒有頁籤選中 |
| F-3 | 稽核的標示是「審查佇列」 | §4.1：稽核是「授權範圍案件查詢」；§5.2：稽核只有查看 | 不是管理者、不是 metadata 的人一律「審查佇列」。稽核不審查 |
| F-4 | 同時持有 `HOSPITAL_MANAGER` 與 `SYSTEM_ADMIN` 的人：沒有「我管理的專案」、沒有「指派」 | 後端 RC-LST-03：持有 `SYSTEM_ADMIN` 就是 metadata。`specs-ui/case-list/` UI009-ROW-05：metadata 只有「查看」。D-168 第 7 點：這種人進得了 UI-011 案件分派頁 | 前端跟著後端的回應，一致。結果是這種人**從列表走不到分派頁**，只能自己打網址。與 UI-007 不同：UI-007 取聯集（D-170 第 4 點），這裡後端不是聯集 |
| F-5 | 同時持有管理者與醫師的人預設進「我管理的專案」 | §4.2.1 最後一句：「沒有做的」，照主要角色 | 一致 |
| F-6 | 頁籤、專案篩選、建立日期篩選、表格欄位 | §4.2.1 第 3、6 點、D-117、D-140、§4.4 的補充（D-100） | 一致 |
| F-7 | `SYSTEM_ADMIN` 的表格只有案件編號、狀態、截止日 | `permission-matrix.md` §5.1 的白名單還允許 `batchId`、`hospitalId`、兩位醫師的代號 | 顯示得比白名單少，沒有外洩。所有角色的表格都沒有這幾欄（見 F-10） |

`permission-matrix.md` §4 的 UI-009 一列（`SYSTEM_ADMIN` R (metadata)，其餘四個角色 Y）是路由的事，已在 D-168 立法。

### 3.2 不屬於權限與可見性的缺陷

| 編號 | 發現 | 依據 |
|---|---|---|
| F-8 | **沒有分頁**：頁次只能從網址改，畫面上沒有換頁的控制，也不顯示總筆數；超過 20 筆的案件看不到 | 頁面規格 §4.5；後端 RC-LST-09 支援 |
| F-9 | **查詢失敗沒有處理**：後端拒絕（例如網址帶了不認得的 `status`）或連線失敗時，畫面停在上一次的結果或空白，沒有訊息；也沒有載入中的狀態 | 頁面規格 §8.1、§8.3 |
| F-10 | 頁面規格 §4.3、§4.4 的其他篩選與欄位沒有做（關鍵字、院區、批次選單、病歷類型、醫師；表格的專案、批次、院區、醫師、分數、更新時間）；沒有「重置」；標題是「案件佇列」，頁面規格寫「案件列表」；`case-work-queue-filter-bar` 收了 `role` 卻沒有用 | 頁面規格用的是「建議」 |

## 四、要裁決的事

### P-1　立法的檔案範圍

- **A（建議）**：兩個有判斷的檔案：`case-list-page.component.ts`、`case-work-queue-table.component.ts`（依 metadata 決定欄位）。建構之後列進 `law/coverage.txt`（`legislated`，指向 `specs-ui/case-list-page/`）。`case-work-queue-filter-bar` 沒有判斷，不列。
- B：只列頁面元件。

### P-2　要不要先抽函式（D-141 第 3 點）

- **A（建議）**：不抽，與 D-170 第 2 點相同。執行器畫整頁：真的登入脈絡服務、頁面元件與子元件，只有 `CasesService`、`ReviewProjectsService`、`Router` 是假的。假的回應由範例的欄位決定（完整、metadata、沒有案件）。
- B：先抽函式，多一張建構 PR。

### P-3　metadata 視角怎麼判定（F-1）

- **A（建議）**：兩個條件任何一個成立就是：回應是 `METADATA_ONLY`，或登入者持有 `SYSTEM_ADMIN`（與後端 RC-LST-03 的條件相同）。沒有案件時 `SYSTEM_ADMIN` 也看得到提示與正確的標示；回應那一邊留著，是後端說了算的保險。要改程式。
- B：只看回應（現況）。沒有案件時標示是錯的。
- C：只看角色。後端的規則改了前端不會跟著變。

### P-4　多角色（F-4）

- **A（建議）**：照後端，把現況立法：持有 `SYSTEM_ADMIN` 就是 metadata 視角，不管還有什麼角色。「我管理的專案」給持有 `HOSPITAL_MANAGER` 而且沒有 `SYSTEM_ADMIN` 的人；「我的佇列」給持有醫師角色的人（含同時持有 `SYSTEM_ADMIN` 的）。同時是管理者與 `SYSTEM_ADMIN` 的人從列表走不到分派頁，這一點寫進裁決，當成已知的結果。不改程式。
- B：這種人也顯示「指派」。回應是 metadata 形狀，「指派」的條件要另外想；還要改已立法的 UI009-ROW-05。不建議在這一份做。

### P-5　預設頁籤（F-5）

- **A（建議）**：照現況立法（2.1 的表）。同時是管理者與醫師的人預設「我管理的專案」。
- B：同時是管理者與醫師的人預設「我的佇列」。要改程式，也要改頁面規格 §4.2.1 最後一句。

### P-6　網址的 `tab`（F-2）

- **A（建議）**：登入者看不到的頁籤、不認得的值，都改用預設頁籤，網址的狀態不沿用。這是把 §4.2.1 第 6 點從「我管理的專案」擴大到三個頁籤，做法與 D-170 第 6 點一致。要改程式。
- B：照現況立法。
- C：這一項不立法。

### P-7　稽核的標示（F-3）

- **A（建議）**：三種標示之外加一種：沒有管理者、沒有醫師角色、也不是 metadata 的人（就是稽核）顯示「查詢視角」。同時是稽核與醫師的人仍是「審查佇列」。範例斷言標示的字。頁面規格 §4.1 的五種次標題留作之後的方向。要改程式。
- B：照現況立法，稽核是「審查佇列」。
- C：範例不斷言標示的字，只斷言 metadata 提示在不在。

### P-8　走不到的登入脈絡

- **A（建議）**：沒有解析的登入脈絡不列，與 D-170 第 9 點相同（進不了這條路由，ROUTE 的規則已經守著）。
- B：列進去，照現況（沒有頁籤選中、查詢帶「等我處理」）。

### P-9　不屬於權限與可見性的缺陷（F-8～F-10）

- **A（建議）**：不放進這份規格。F-8、F-9 各列進題目清單「還沒有立題的事項」；F-7、F-10 合成一項「UI-009 的整理」。F-8 建議排前面：案件超過 20 筆是正常情況，現在看不到第二頁。
- B：F-8 這次一起做。範圍會變大，而且不屬於 D-141 的問題側。

### P-10　規格的格式與 PR 的順序

- **A（建議）**：`specs-ui/case-list-page/rules.yaml`，欄位 `[roles, response, url_tab, tabs, active_tab, query, project_filter, created_filter, notice, mode, content_columns]`。
  - `response`：`FULL`、`METADATA_ONLY`、`EMPTY`。
  - `query`：`awaiting`（等我處理）、`status:<狀態>`、`all`（不篩選）。
  - 約 18 列：2.2 的 10 種登入脈絡不帶參數；`SYSTEM_ADMIN` 沒有案件；`HOSPITAL_MANAGER`、`AUDITOR`、`SYSTEM_ADMIN` 開 `MY_QUEUE`；`REVIEWER` 開 `MY_MANAGED_PROJECTS`、開不認得的值；`HOSPITAL_MANAGER`、`REVIEWER` 開「所有案件」。
  - PR 三張，與 D-170 相同：①修法（裁決、規格、重新產生的檔案、頁面規格 §4.2.1 的補充、題目清單）→ ②建構（執行器、P-3、P-6、P-7 的程式修改、改現有測試、弄壞實驗）→ ③修法（兩個檔案列為 `legislated`、執行器列為閘門）。
- B：併進 `specs-ui/case-list/`。一個檔案只能有一張表，欄位對不上。

照建議裁決時，規格與現況不同的地方是：`SYSTEM_ADMIN` 沒有案件時的提示與標示（P-3）、四種網址的 `tab`（P-6）、稽核的標示（P-7）。

## 五、守不到的

- 執行器裡的 `CasesService` 是假的：送給後端的請求長什麼樣、後端回什麼，不在這裡。假的回應「持有 `SYSTEM_ADMIN` 就給 metadata」是照 RC-LST-03 寫的，後端那一邊由 `specs/review-case/` 的範例守。
- 專案選單的內容（`ReviewProjectsService` 是假的）。
- 頁面開著時身分改變的行為：現有的單元測試用替身守著，不在這份規格。
- 按了狀態按鈕之後的查詢（「我的案件裡這個狀態的」）、到期日與建立日期怎麼換算：現有的單元測試守著，不是依登入者決定的，不放進範例。
- F-8～F-10 在立題之前沒有範例守著。
