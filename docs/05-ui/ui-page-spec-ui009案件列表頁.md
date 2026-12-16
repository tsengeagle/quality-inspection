# UI Page Spec v1

## UI-009 案件列表頁

---

## 1. 頁面基本資訊

### Page ID
`UI-009`

### 頁面名稱
案件列表頁

### 頁面目的
提供各角色查看其可存取範圍內的案件清單，並作為以下任務的主要入口：

- 查看案件目前狀態
- 追蹤案件進度
- 進入案件詳情
- 進入案件分派
- 進入初審作業
- 進入複審作業

### 頁面型態
`List / Work Queue`

### 對應 IA 模組
`案件作業`

### 對應主要角色
- `HOSPITAL_MANAGER`
- `REVIEWER`
- `REREVIEWER`
- `AUDITOR`
- `SYSTEM_ADMIN` [metadata only]

### 對應 domain objects
- `ReviewCase`
- `ReviewSubmission` [摘要層級]
- `SamplingBatch` [摘要參照]
- `ReviewProject` [摘要參照]

### 對應主要 API
- `GET /review-cases`

---

## 2. 頁面責任範圍

本頁負責：

1. 呈現案件清單
2. 提供角色導向的預設工作視角
3. 提供查詢、篩選、排序與分頁
4. 顯示案件目前狀態與關鍵摘要
5. 提供進入下游頁面的入口

本頁不負責：

- 顯示完整 submission 作答內容
- 執行初審 / 複審填答
- 顯示完整 revision 差異
- 直接修改案件內容
- 直接執行 revision

---

## 3. 角色視角與預設入口

---

## 3.1 HOSPITAL_MANAGER 視角

### 預設目的
- 追蹤案件整體進度
- 找待分派案件
- 找待複審案件
- 找已結案案件
- 進入案件分派與詳情

### 建議預設 tab
- `待分派`
- `待複審`
- `全部案件`

---

## 3.2 REVIEWER 視角

### 預設目的
- 找到自己待處理的初審案件
- 繼續初審中案件
- 查看自己已提交的案件摘要

### 建議預設 tab
- `待初審`
- `初審中`
- `我的案件`

---

## 3.3 REREVIEWER 視角

### 預設目的
- 找到自己待處理的複審案件
- 繼續複審中案件
- 查看自己已完成的複審案件摘要

### 建議預設 tab
- `待複審`
- `複審中`
- `我的案件`

---

## 3.4 AUDITOR 視角

### 預設目的
- 查詢授權院區內案件
- 依狀態、專案、批次、日期篩選
- 進入詳情與 lifecycle / revision 檢視

### 建議預設 tab
- `全部案件`

---

## 3.5 SYSTEM_ADMIN 視角

### 預設目的
- 查看平台層 metadata
- 追蹤異常與狀態分布
- 進入 metadata 視角的案件詳情

### 建議預設 tab
- `全部案件`

### 限制
- 僅 metadata 視角
- 不可看到完整作答內容
- 不顯示業務操作按鈕

---

## 4. 頁面主要區塊

案件列表頁建議分成 5 個區塊：

1. 頁面標題與摘要列
2. 狀態 / 工作 tab 區
3. 篩選器區
4. 案件列表表格區
5. 分頁與批次操作區

---

## 4.1 頁面標題與摘要列

### 目的
- 告知目前頁面用途
- 顯示目前角色視角
- 顯示目前查詢範圍摘要

### 建議內容
- 頁面標題：`案件列表`
- 次標題：
  - manager：本院案件總覽
  - reviewer：我的初審工作清單
  - rereviewer：我的複審工作清單
  - auditor：授權範圍案件查詢
  - sysadmin：案件 metadata 監控

### 可選摘要資訊
- 當前查詢條件摘要
- 目前結果總數
- 使用中的資料範圍標記

---

## 4.2 狀態 / 工作 tab 區

### 目的
讓使用者快速切到常用工作視角，而不是每次重新手動篩選。

### tab 設計原則
- tab 本質是預設 filter
- 不同角色可見不同 tab
- tab 不應取代進階篩選器

### 建議 tab

#### manager
- `待分派`
- `待初審`
- `待複審`
- `已結案`
- `全部案件`

#### reviewer
- `待初審`
- `初審中`
- `我的案件`

#### rereviewer
- `待複審`
- `複審中`
- `我的案件`

#### auditor
- `全部案件`
- `已結案`
- `已取消`

#### system admin
- `全部案件`

### tab 與狀態對應建議

```yaml id="x8d6yw"
tab_filters:
  待分派:
    caseStatus:
      - SELECTED_PENDING_ASSIGNMENT

  待初審:
    caseStatus:
      - PENDING_INITIAL_REVIEW

  初審中:
    caseStatus:
      - INITIAL_REVIEW_IN_PROGRESS

  待複審:
    caseStatus:
      - PENDING_REREVIEW

  複審中:
    caseStatus:
      - REREVIEW_IN_PROGRESS

  已結案:
    caseStatus:
      - CLOSED

  已取消:
    caseStatus:
      - CANCELLED
```

---

## 4.2.1 「我的佇列」是等我處理的案件（D-108、D-109）

目前實作的頁籤是「我的佇列」「所有案件」「我管理的專案」三個；上面「建議 tab」的細分是之後的方向。

1. **「我的佇列」沒有按狀態時，列的是等登入者本人處理的案件。** 查詢帶 `awaitingMyAction=true`（`GET /review-cases`，RC-LST-07），由後端依登入者判斷：他是初審醫師而案件是待初審、初審中、或初審完成但還沒固定；或他是複審醫師而案件是待複審、複審中。前端不送自己的 id，也不帶預設的狀態。單一角色與雙角色的醫師都一樣。
2. **按了狀態的按鈕時，列的是「我的案件裡這個狀態的」。** 查詢改帶 `assignedToMe=true`（RC-LST-06）加那個狀態；用來找回自己已經做完的案件（例如按「已結案」）。再按一次同一個狀態就取消，回到第 1 點。
3. **只給會被指派案件的角色。** 持有 `REVIEWER` 或 `REREVIEWER` 的人才看得到「我的佇列」；管理者、稽核、`SYSTEM_ADMIN` 不顯示（他們的佇列一定是空的）。稽核預設進「所有案件」。
4. **改派走的案件不在佇列裡**（只看目前的指派）。
5. **「所有案件」不變**：列出本院的案件，可以用狀態篩選；兩個參數都不帶。
6. **「我管理的專案」只給管理者**（負責人 2026-12-05 決定；實測的 Y-08）。只有 `HOSPITAL_MANAGER` 看得到這個頁籤；`SYSTEM_ADMIN`、稽核、醫師不顯示。網址指定了這個頁籤而登入者看不到時，改用他的預設頁籤。

沒有做的：同時是管理者與醫師的人的預設頁籤照主要角色，沒有另外處理。

**D-171 的補充**（規則與範例在 `specs-ui/case-list-page/`）：

- 第 6 點擴大到三個頁籤：網址指定了登入者看不到的頁籤（例如管理者開「我的佇列」）或不認得的值時，改用他的預設頁籤，網址的狀態不沿用。
- 預設頁籤：持有 `SYSTEM_ADMIN` 是「所有案件」；否則持有 `HOSPITAL_MANAGER` 是「我管理的專案」；否則持有醫師角色是「我的佇列」；其他是「所有案件」。
- metadata 視角：回應是 `METADATA_ONLY`，或登入者持有 `SYSTEM_ADMIN`，任何一個成立就是；不管還持有什麼角色。這種人沒有「我管理的專案」。
- 視角的標示：metadata 視角「唯讀（metadata-only）」；否則持有 `HOSPITAL_MANAGER`「管理者視角」；否則持有醫師角色「審查佇列」；其他（稽核）「查詢視角」。§4.1 的次標題是之後的方向。

## 4.2.2 每一列的按鈕（D-109 第 7、8 點）

按鈕的字說出按下去做什麼，而且只在輪到登入者的時候才顯示。三個頁籤用同一套規則。

| 案件與登入者的關係 | 顯示 |
|---|---|
| 我是初審醫師，待初審 | 按鈕「開始初審」，進初審作業頁 |
| 我是初審醫師，初審中 | 按鈕「繼續初審」 |
| 我是初審醫師，初審完成還沒固定 | 按鈕「繼續初審」（判斷方式見下） |
| 我是複審醫師，待複審 | 按鈕「開始複審」，進複審作業頁 |
| 我是複審醫師，複審中 | 按鈕「繼續複審」 |
| 其他（不是輪到我） | 沒有動作按鈕；進行到哪裡看狀態欄 |
| 所有情形 | 「查看」 |

- **「指派」只對管理者顯示**（持有 `HOSPITAL_MANAGER`），案件是待分派或待初審時。
- **metadata 模式**（`SYSTEM_ADMIN`）只有「查看」。
- **初審完成怎麼判斷**（D-135）：列表每一筆有 `awaitingMyAction`，是後端對登入者算出的「這一筆等不等他處理」（RC-LST-10）。初審完成的案件，`awaitingMyAction` 是 `true` 才顯示「繼續初審」，每一份列表都一樣。列表不回「初審是否已固定」本身，免得同院的人推出分數落在品質線哪一邊。

---

## 4.3 篩選器區

> 列表的狀態欄顯示狀態的中文名稱，與狀態按鈕的字相同（D-109 第 9 點）；不認得的值照原樣顯示。

### 目的

提供精準查詢。

### 建議篩選欄位

| 篩選欄位   | 類型                    | 備註                                 |
| ------ | --------------------- | ---------------------------------- |
| 關鍵字    | text                  | caseId / 病歷 key / project 名稱       |
| 院區     | select                | 依角色 scope 控制                       |
| 專案     | select                | D-117：見下面「專案的篩選」。可搜尋是之後的方向 |
| 批次     | select / autocomplete | 可選                                 |
| 案件狀態   | multi-select          | 支援多選                               |
| 病歷類型   | multi-select          | OUTPATIENT / INPATIENT / EMERGENCY |
| 初審醫師   | select                | manager / auditor 可用               |
| 複審醫師   | select                | manager / auditor 可用               |
| 到期日區間  | date range            | dueAt。D-138：比對列表的截止日（目前階段的期限）；選的是台北的日期，兩端都含（送 `dueFrom` 當天 00:00、`dueTo` 結束日隔天 00:00）；開始晚於結束時不套用並提示 |
| 建立時間區間 | date range            | createdAt。D-140：寫法同到期日區間（台北的日期，兩端都含；送 `createdFrom` 當天 00:00、`createdTo` 結束日隔天 00:00）；持有 `SYSTEM_ADMIN` 的帳號不顯示（RC-LST-15） |

### 專案的篩選（D-117）

本版實作的篩選。用名稱選專案，送出的是 `projectId`（`ListReviewCases` 的選填參數）；選「全部專案」時不送。三個頁籤都適用，換頁籤時保留所選的專案。

| 項目 | 規則 |
|---|---|
| 選項的來源 | 進入頁面時呼叫一次 `GET /review-projects`（`ListReviewProjects`），不帶參數；一次回全部，沒有分頁 |
| 選項 | 第一項是「全部專案」（預設），接著是回應的每一個專案，順序照回應 |
| 顯示的字 | 專案的 `name`。清單裡有兩個以上同名時，那幾項後面加代碼：`名稱（projectId）`。`status` 是 `DEACTIVATED` 的後面加「（已停用）」，照樣可以選 |
| 送出的值 | 選了專案時送它的 `projectId`；選「全部專案」時不送 |
| 清單還沒回來 | 選單只有「全部專案」，頁面其他功能照常 |
| 清單載入失敗 | 選單只有「全部專案」，旁邊顯示「專案清單載入失敗」；頁面其他功能照常。不退回文字框，不自動重試 |
| 誰看得到 | 持有 `SYSTEM_ADMIN`、`HOSPITAL_MANAGER`、`AUDITOR` 任何一個角色的帳號（看所有角色的聯集）。實際能不能列出由後端決定（D-107）；被拒絕時照「清單載入失敗」處理 |

**醫師看不到這個篩選**：只持有 `REVIEWER`、`REREVIEWER` 的帳號不能列出專案（RP-G-01，D-051），列表不顯示專案的篩選，也不呼叫 `GET /review-projects`。不從目前這一頁的案件湊出專案清單（那只是這一頁出現的專案，會讓人以為是全部）。

### 角色差異

* reviewer / rereviewer 不一定需要全部篩選欄位；專案的篩選不顯示（見上）
* system admin 不應顯示內容導向篩選，只保留 metadata 導向欄位即可。病歷類型是內容導向的：後端對 `SYSTEM_ADMIN` 不採用這個條件（D-100，RC-LST-05），畫面不顯示它

### 篩選區操作

* 查詢
* 重置
* 保留目前 tab 條件
* 顯示目前套用中的 filter chips

---

## 4.4 案件列表表格區

### 目的

以高密度但可讀的方式呈現案件關鍵資訊。

### 表格欄位建議

| 欄位     | 說明                | 顯示角色                                      |
| ------ | ----------------- | ----------------------------------------- |
| 案件編號   | caseId            | 全角色                                       |
| 專案名稱   | project           | 全角色                                       |
| 批次編號   | batchId           | 全角色                                       |
| 病歷類型   | medicalRecordType | 全角色                                       |
| 院區     | hospital          | manager / auditor / sysadmin              |
| 初審醫師   | reviewer          | manager / auditor / sysadmin / rereviewer |
| 複審醫師   | rereviewer        | manager / auditor / sysadmin              |
| 狀態     | caseStatus        | 全角色                                       |
| 截止日    | dueAt（目前階段的期限，D-110：待複審、複審中是複審期限，還沒有指派複審醫師時空白；其他狀態是初審期限） | 全角色                                       |
| 最終分數摘要 | finalScore        | 非 sysadmin，且依資料可見性策略                      |
| 更新時間   | updatedAt         | 全角色                                       |
| 操作     | action buttons    | 依角色與狀態                                    |

### 顯示規則補充

* `SYSTEM_ADMIN` 不顯示完整內容相關欄位。回應裡只有 §11.2 的欄位（D-100），所以表格在 metadata 模式沒有來源案件、病歷類型、專案、建立時間、指派時間等欄
* `REVIEWER` / `REREVIEWER` 只需看到與自己任務相關欄位
* `AUDITOR` 可依授權範圍看完整清單資訊，但不顯示修改按鈕

### 狀態欄呈現建議

用明確 badge：

* 已抽中待分派
* 待初審
* 初審中
* 初審完成
* 待複審
* 複審中
* 已結案
* 已退回
* 已取消

---

## 4.5 分頁與批次操作區

### 目的

支援列表型頁面的基本控制。

### 建議內容

* 總筆數
* 每頁筆數選擇
* 頁碼切換
* 排序欄位選擇
* 匯出目前清單 [僅有權限角色]

> 補充（D-183）：現行做的是清單下方的換頁列：「共 n 筆」「上一頁」「第 x / y 頁」「下一頁」；每頁固定 20 筆，網址的 `size` 不採用；頁碼放在網址的 `page`（從 0 起算）。換頁籤、狀態、專案、日期、清除批次、身分改變時回到第一頁；網址的頁碼超過最後一頁時改到最後一頁，不顯示成「目前沒有案件」。規則與範例在 `specs-ui/list-paging/`。每頁筆數的選擇、排序、匯出還沒有做（題目清單）。

---

## 5. 操作按鈕規格

本頁的核心不是直接改資料，而是提供進入下游任務頁的正確入口。

### 5.1 每列操作按鈕建議

| 按鈕          | 用途              | 角色                       |
| ----------- | --------------- | ------------------------ |
| 查看詳情        | 進入案件詳情頁         | 全角色                      |
| 指派 / 改派     | 進入案件分派頁         | manager                  |
| 開始初審        | 進入初審作業頁         | assigned reviewer        |
| 繼續初審        | 進入初審作業頁         | assigned reviewer        |
| 開始複審        | 進入複審作業頁         | assigned rereviewer      |
| 繼續複審        | 進入複審作業頁         | assigned rereviewer      |
| 查看 revision | 進入 revision 歷程頁 | manager / auditor / 合法角色 |

---

## 5.2 操作按鈕顯示原則

### manager

* 永遠可見：查看詳情
* 狀態符合時可見：指派 / 改派
* 不顯示初審 / 複審作業按鈕

### reviewer

* 只有自己被指派案件可見：開始初審 / 繼續初審
* 非自己案件不顯示作業按鈕

### rereviewer

* 只有自己被指派複審案件可見：開始複審 / 繼續複審

### auditor

* 只顯示查看型按鈕
* 不顯示 command 按鈕

### system admin

* 只顯示 metadata 查看入口
* 不顯示任何業務 command 按鈕

---

## 6. 狀態與操作對應

### 6.1 manager 視角

| 狀態                          | 可用操作       |
| --------------------------- | ---------- |
| SELECTED_PENDING_ASSIGNMENT | 查看詳情, 指派   |
| PENDING_INITIAL_REVIEW      | 查看詳情, 改派   |
| INITIAL_REVIEW_IN_PROGRESS  | 查看詳情       |
| INITIAL_REVIEW_COMPLETED    | 查看詳情       |
| PENDING_REREVIEW            | 查看詳情, 指派複審 |
| REREVIEW_IN_PROGRESS        | 查看詳情       |
| CLOSED                      | 查看詳情       |
| RETURNED                    | 查看詳情, 改派   |
| CANCELLED                   | 查看詳情       |

---

### 6.2 reviewer 視角

| 狀態                         | 可用操作             |
| -------------------------- | ---------------- |
| PENDING_INITIAL_REVIEW     | 查看詳情, 開始初審       |
| INITIAL_REVIEW_IN_PROGRESS | 查看詳情, 繼續初審       |
| INITIAL_REVIEW_COMPLETED   | 查看詳情             |
| CLOSED                     | 查看詳情             |
| RETURNED                   | 查看詳情             |
| 其他                         | 查看詳情或不可見，依 scope |

---

### 6.3 rereviewer 視角

| 狀態                   | 可用操作             |
| -------------------- | ---------------- |
| PENDING_REREVIEW     | 查看詳情, 開始複審       |
| REREVIEW_IN_PROGRESS | 查看詳情, 繼續複審       |
| CLOSED               | 查看詳情             |
| 其他                   | 查看詳情或不可見，依 scope |

---

## 7. 資料可見性規則

本頁雖是列表頁，仍需反映 metadata only 與 full scope 的差異。

### 7.1 SYSTEM_ADMIN

* 只看 metadata
* 不顯示完整內容導向欄位
* 不顯示 full detail action

### 7.2 HOSPITAL_MANAGER

* 可看本院完整列表摘要
* 可看 reviewer / rereviewer / 狀態 / 最終分數摘要

### 7.3 REVIEWER / REREVIEWER

* 只看自己合法範圍內案件
* 不應看到不屬於自己工作的敏感內容清單

### 7.4 AUDITOR

* 只看授權院區 / 範圍
* 可看完整清單摘要
* 不顯示修改類按鈕

---

## 8. 頁面狀態設計

### 8.1 Loading

顯示 skeleton table 或 loading spinner。

### 8.2 Empty State

當沒有符合條件案件時，顯示：

* 無資料提示
* 目前篩選條件摘要
* 重置篩選按鈕

### 8.3 Error State

顯示：

* 查詢失敗訊息

> 補充（D-181 第 3 點）：訊息取代清單。400 顯示後端回的訊息（例如網址帶了不認得的 `status`）；其他「查詢失敗，請稍後再試」。不另外做重試按鈕：改篩選條件或重新整理就是重試。查詢中顯示「查詢中」。查詢失敗與查詢中都不顯示「目前沒有案件」（UI009-PAGE-10、11）。規則與範例在 `specs-ui/case-list-page/`。

### 8.4 Forbidden State

若超出資料範圍：

* 顯示無權限提示（D-181：「無權限查看案件列表」，UI009-PAGE-10）
* 不顯示敏感內容

---

## 9. 頁面互動流程

### 9.1 manager 常見流程

```text
案件列表頁
  -> 篩選待分派
  -> 點選案件
  -> 進入案件分派頁
```

### 9.2 reviewer 常見流程

```text
案件列表頁
  -> 查看待初審 tab
  -> 點選開始初審
  -> 進入初審作業頁
```

### 9.3 rereviewer 常見流程

```text
案件列表頁
  -> 查看待複審 tab
  -> 點選開始複審
  -> 進入複審作業頁
```

### 9.4 auditor 常見流程

```text
案件列表頁
  -> 篩選特定專案 / 狀態
  -> 查看詳情
  -> 進入 revision 歷程 / lifecycle
```

---

## 10. 查詢參數建議

對應 `GET /review-cases`，本頁建議使用：

```yaml id="vbnll2"
query_params:
  keyword: string
  hospitalId: string
  projectId: string
  batchId: string
  statuses: string[]
  medicalRecordTypes: string[]
  reviewerId: string
  rereviewerId: string
  dueFrom: datetime
  dueTo: datetime
  createdFrom: datetime
  createdTo: datetime
  page: int
  size: int
  sortBy: string
  sortDirection: asc|desc
```

---

## 11. Response View 建議

### 11.1 List Row DTO

```json id="p0cs3r"
{
  "caseId": "RC-001",
  "projectId": "RP-001",
  "projectName": "2026 門診病歷品質審查",
  "batchId": "BATCH-001",
  "medicalRecordType": "OUTPATIENT",
  "hospitalId": "H-01",
  "reviewerId": "DOC-1001",
  "rereviewerId": "DOC-2001",
  "caseStatus": "PENDING_REREVIEW",
  "dueAt": "2026-04-10T15:59:59Z",
  "finalScore": null,
  "updatedAt": "2026-04-02T06:10:00Z",
  "viewMode": "FULL"
}
```

### 11.2 Metadata-only Row DTO

`SYSTEM_ADMIN` 的每一筆（D-100；以 `specs/review-case/http.yaml` 的 `metadata` 形狀為準）：

```json id="7xvghr"
{
  "caseId": "RC-001",
  "batchId": "BATCH-001",
  "hospitalId": "H-01",
  "status": "PENDING_REREVIEW",
  "reviewerId": "DOC-1001",
  "rereviewerId": "DOC-2001",
  "dueAt": "2026-04-10T15:59:59Z",
  "projectionType": "METADATA_ONLY"
}
```

沒有 `projectId`、`projectName`、`updatedAt`：白名單（權限矩陣 §5.1）允許 `projectName`、`updatedAt`，這個端點目前不輸出。

---

## 12. 與其他頁面的關係

### 上游頁

* Dashboard 頁
* 抽選批次詳情頁
* 導航入口

### 下游頁

* 案件詳情頁
* 案件分派頁
* 初審作業頁
* 複審作業頁
* Revision 歷程頁

---

## 13. 不屬於本頁處理的事項

* submission 完整內容呈現
* revision 差異比對細節
* 初審 / 複審表單填寫
* attachment 操作
* lifecycle 詳細時間軸

這些應由：

* 案件詳情頁
* 初審作業頁
* 複審作業頁
* Revision 歷程頁

負責。

---

## 14. 測試重點

本頁至少應驗證：

1. 不同角色預設 tab 是否正確
2. scope 過濾是否正確
3. metadata only 與 full view 是否正確
4. 不同狀態的操作按鈕是否正確顯示
5. reviewer / rereviewer 是否只看到自己合法案件
6. manager 是否可看到本院完整清單摘要
7. auditor 是否受授權院區限制

## D-031～D-033 生命週期與資料可見性對齊

以下為 Decision Log D-031～D-033 在本頁的行為映射；領域與權限 authority 仍為 state-machine／permission-matrix。

列表的 action hints 必須依 D-031／032 區分已提交、已固定及已正式結案；不得把複審提交顯示為 CLOSED。依 D-033 套用角色 projection，列表不能洩漏初審內容或可反推的加權值。

驗證映射：EX-041～052／TS-DA-001～012。其他角色已接受的資料政策不變；不以規格更新宣稱程式已落地。
