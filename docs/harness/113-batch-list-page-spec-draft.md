# 草稿 113：UI-007 頁面其餘部分的頁面行為規格（題目清單第 22 題的第三個範圍）

狀態：**已裁決**（負責人 2026-12-14：P-1～P-10 都照建議，條文是 D-170）。

來源：題目清單第 22 題；負責人 2026-12-14：「從 UI-007 頁面其餘部分開始，先寫草稿」。

## 一、範圍與做法

- 範圍是抽選批次列表（UI-007）整頁裡「依登入者決定看得到什麼」的部分：次標題、metadata 的提示、頁籤、「可重跑批次」摘要卡、篩選列的資料範圍說明、表格的件數欄，以及「查看案件」導到哪裡。每一列的三個按鈕已經立法（D-169），不在這一份。
- 這次做的（2026-12-14，`main` = `3142e560`）：
  - 讀了頁面元件（`.ts`、`.html`）、`batch-status-tab`、`batch-filter-bar`、`batch-table`、`sampling.service.ts` 的 `getBatches`、`actor-context.service.ts` 的 `resolvePrimaryRole`。
  - **實測**：暫時寫一支 Karma 測試，用真的 `ActorContextService`、真的權限服務、真的頁面元件與五個子元件（只有 `SamplingService` 與 `Router` 是假的），對 9 種登入脈絡畫出整頁，另外測了 4 種網址參數與 3 個操作（ChromeHeadless，1 個測試通過，0.2 秒）。測試檔已刪除。
  - 對照頁面規格 `ui-page-spec-ui007抽選批次列表頁.md`、`permission-matrix.md`、後端規格 `specs/sampling-batch/usecases.yaml`（`ListSamplingBatches`）與 `http.yaml`、後端 controller 的查詢參數。
- 沒有做的：沒有在瀏覽器裡操作；沒有對執行中的後端驗證（F-5 的「後端不認得 `batchId`」是讀 controller 與規格得到的，沒有實際送請求）；沒有跑 E2E。

## 二、現況

### 2.1 程式怎麼判斷

頁面裡有兩種「是不是 metadata 視角」的算法，結果不一定相同：

| 位置 | 算法 | 用在 |
|---|---|---|
| 頁面元件 `isMetadataOnly` | 持有的角色裡有 `SYSTEM_ADMIN` 就是 | 提示文字、「成功」頁籤、資料範圍說明、次標題 |
| `batch-table` 的 `isMetadataOnly` | 沒有 `VIEW_SAMPLING_BATCH_METRICS` 權限才是（`HOSPITAL_MANAGER`、`AUDITOR` 有這個權限） | 件數欄 |

其餘：「可重跑」頁籤與「可重跑批次」摘要卡看 `RETRY_SAMPLING_BATCH`（只有 `HOSPITAL_MANAGER` 有）。次標題的順序是：有重跑權限 →「本院抽選批次追蹤」；metadata →「抽選批次 metadata 監控」；有查看案件的權限 →「授權範圍批次查詢」；都不是 →「抽選批次列表」。

### 2.2 實測結果（網址沒有參數）

| 登入脈絡 | 次標題 | metadata 提示 | 頁籤 | 可重跑摘要卡 | 資料範圍說明 | 件數欄 |
|---|---|---|---|---|---|---|
| `HOSPITAL_MANAGER` | 本院抽選批次追蹤 | 沒有 | 全部批次／成功／失敗／可重跑 | 有 | 有 | 有 |
| `AUDITOR` | 授權範圍批次查詢 | 沒有 | 全部批次／成功／失敗 | 沒有 | 有 | 有 |
| `SYSTEM_ADMIN` | 抽選批次 metadata 監控 | 有 | 全部批次／失敗 | 沒有 | 沒有 | **沒有** |
| `HOSPITAL_MANAGER` + `SYSTEM_ADMIN` | 本院抽選批次追蹤 | **有** | 全部批次／失敗／可重跑（**沒有「成功」**） | 有 | 沒有 | 有 |
| `AUDITOR` + `SYSTEM_ADMIN` | 抽選批次 metadata 監控 | **有** | 全部批次／失敗 | 沒有 | 沒有 | 有 |
| `HOSPITAL_MANAGER` + `AUDITOR` | 本院抽選批次追蹤 | 沒有 | 全部批次／成功／失敗／可重跑 | 有 | 有 | 有 |
| 沒有解析、`REVIEWER` | 抽選批次列表 | 沒有 | 全部批次／成功／失敗 | 沒有 | 有 | 沒有 |

提示的字是「SYSTEM_ADMIN 僅顯示 metadata-only 欄位，統計數值維持遮罩。」角色的順序（`SYSTEM_ADMIN` 寫在前或後）不影響上表。

### 2.3 實測結果（網址帶參數與操作）

| 情境 | 結果 |
|---|---|
| `AUDITOR` 開 `?tab=RETRYABLE` | 照樣查詢（送給後端的是 `FAILED`）；篩選標籤顯示「狀態：RETRYABLE」；沒有任何頁籤是選中的 |
| `SYSTEM_ADMIN` 開 `?tab=COMPLETED` | 照樣查詢成功的批次；標籤「狀態：COMPLETED」；沒有頁籤選中 |
| `HOSPITAL_MANAGER` 開 `?tab=BOGUS` | 當成沒有篩選；標籤「狀態：BOGUS」；沒有頁籤選中 |
| `HOSPITAL_MANAGER` 開 `?tab=RETRYABLE&batchId=B9&projectId=P1` | 標籤「狀態：可重跑／專案：P1／批次：B9」；查詢條件帶 `projectId` 與 `batchId` |
| 按「查看案件」 | 導到 `/cases`，查詢參數 `batchId=<批次>` |
| 切換頁籤 | 網址的 `tab` 改掉，其餘參數保留 |
| 按「重置」 | 網址變成 `projectId=`、`batchId=`（空字串留在網址上） |

## 三、對照權威文件（D-128）

### 3.1 權限與可見性

| 編號 | 發現 | 權威文件怎麼說 | 程式現況 |
|---|---|---|---|
| F-1 | `SYSTEM_ADMIN` 看不到件數 | 頁面規格 §5.4：母體、符合、排除、抽中件數的顯示角色是「全角色」；§8.3：`SYSTEM_ADMIN` 可看 counts。`permission-matrix.md` §5.1 的補充（D-123）：抽選批次的筆數不是案件的內容，`SYSTEM_ADMIN` 可以看。後端 `ListSamplingBatches` 的 `visible_to`：`SYSTEM_ADMIN` 拿得到四個件數 | 件數欄換成「統計摘要：metadata-only」；提示寫「統計數值維持遮罩」。**後端給了、前端不顯示**，沒有外洩，但與三份權威文件都不一致 |
| F-2 | 兩種 metadata 算法在多角色時互相矛盾 | D-168 第 7 點、D-169 第 8 點：多角色取聯集 | `HOSPITAL_MANAGER` + `SYSTEM_ADMIN`：提示說件數遮罩，件數卻看得到；有「可重跑」頁籤卻沒有「成功」頁籤。`AUDITOR` + `SYSTEM_ADMIN`：次標題是 metadata 監控，件數卻看得到 |
| F-3 | `SYSTEM_ADMIN` 沒有「成功」頁籤 | 頁面規格 §5.2：system admin 的頁籤是「全部批次」「失敗」 | 一致 |
| F-4 | 網址的 `tab` 不檢查 | 頁面規格 §5.2 只列各角色有哪些頁籤 | 不在自己頁籤裡的值照樣生效（後端本來就允許這些查詢，沒有越權），但畫面上沒有頁籤選中、標籤顯示原始的英文值 |
| F-12 | 「查看案件」導到 `/cases?batchId=` | 頁面規格 §11.3、§13 第 8 點：導向案件列表時要帶 batch filter | 一致；案件列表頁會讀這個參數 |

`permission-matrix.md` 與這一頁有關的是 §4 的 UI-007 一列（`SYSTEM_ADMIN` R (metadata)、`HOSPITAL_MANAGER` 與 `AUDITOR` Y、兩種醫師 N）與 §5.1 的補充（D-123），都已列在上表。

### 3.2 不屬於權限與可見性的缺陷

D-141 把前端的問題側限定在權限與可見性。下面幾項是讀程式時看到的，不在那個範圍，但負責人應該知道：

| 編號 | 發現 | 依據 |
|---|---|---|
| F-5 | **「批次代碼」的篩選沒有作用**：前端把 `batchId` 送給後端，後端的 controller 與規格（`ListSamplingBatches` 的輸入）都沒有這個參數，會被忽略；畫面上卻顯示「批次：…」的篩選標籤 | 頁面規格 §5.3 列了 batchId 篩選；後端規格沒有 |
| F-6 | **沒有分頁**：頁次固定是第 1 頁、每頁 20 筆，畫面上沒有換頁的控制；超過 20 筆的批次看不到。後端支援 `page`、`size` | 頁面規格 §5.5 |
| F-7 | 「失敗批次」「可重跑批次」兩張摘要卡只算目前這一頁的列，不是全部；「可重跑批次」還在用前端自己算的 `canRetry` | 頁面規格 §5.1 只說「可 retry 批次數量」 |
| F-8 | 頁面把「第一個角色」當成 `role` 傳給查詢與表格，兩邊都沒有使用 | 沒有作用的程式 |
| F-9 | 帶著 `?projectId=` 進頁面時，篩選列的輸入框是空的；「重置」會把空字串留在網址上 | — |
| F-10 | 重跑失敗時沒有任何處理，使用者看不到訊息 | 頁面規格 §7.3 只規定確認視窗 |
| F-11 | 頁面規格 §5.3 的其他篩選（狀態多選、執行方式、時間區間、重跑來源、院區）、§9 的載入中與 forbidden 狀態都沒有做；標題是「抽選批次追蹤」，頁面規格寫「抽選批次列表」 | 頁面規格用的是「建議」 |

## 四、要裁決的事

### P-1　立法的檔案範圍

- **A（建議）**：三個有判斷的檔案：`sampling-batch-list-page.component.ts`、`batch-table.component.ts`、`batch-filter-bar.component.ts`。建構之後列進 `law/coverage.txt`（`legislated`，指向 `specs-ui/batch-list-page/`）。`batch-status-tab`、`retry-confirm-modal` 沒有判斷，不列。
- B：只列頁面元件。件數欄的判斷在 `batch-table`，會留在清單外。

### P-2　要不要先抽函式（D-141 第 3 點）

D-141 第 3 點說頁面元件的判斷「要先抽成可以單獨執行的函式」。這次實測直接畫整頁，可行而且很快。

- **A（建議）**：不抽。執行器畫整頁：真的登入脈絡服務、權限服務、頁面元件與子元件，只有 `SamplingService` 與 `Router` 是假的。省一張沒有行為改變的建構 PR，而且連「頁面有沒有把值交給子元件」也守得到。這是修訂 D-141 第 3 點在這一頁的做法；其他頁面到時再各自評估。
- B：照 D-141 第 3 點先抽函式，多一張建構 PR。守不到樣板裡的接線。

### P-3　`SYSTEM_ADMIN` 的件數（F-1）

- **A（建議）**：顯示，照頁面規格、D-123 與後端。提示的字拿掉「統計數值維持遮罩」；範例只斷言提示在不在，不斷言字。
- B：不顯示，照程式。要改頁面規格 §5.4、§8.3，並在裁決裡說明為什麼前端比 D-123 更嚴。

### P-4　多角色（F-2）

- **A（建議）**：整頁用同一個算法，取聯集：只有「持有 `SYSTEM_ADMIN`，而且沒有 `HOSPITAL_MANAGER`、`AUDITOR`」才是 metadata 視角。同時持有 `HOSPITAL_MANAGER` 的人看到的與 `HOSPITAL_MANAGER` 相同；同時持有 `AUDITOR` 的人與 `AUDITOR` 相同。與 D-168 第 7 點、D-169 第 8 點一致。
- B：只要有 `SYSTEM_ADMIN` 就是 metadata 視角（頁面元件現在的算法），件數欄也跟著改。同時持有 `HOSPITAL_MANAGER` 的人會有「重跑」卻看不到件數，與 D-169 不一致。

### P-5　`SYSTEM_ADMIN` 的頁籤（F-3）

- **A（建議）**：照頁面規格 §5.2 與程式：只有「全部批次」「失敗」。
- B：也給「成功」。件數都看得到了，沒有不給的理由；但要改頁面規格。

### P-6　網址的 `tab`（F-4）

- **A（建議）**：不在登入者頁籤裡的值當成「全部批次」：不篩選、不顯示狀態標籤、「全部批次」是選中的。要改程式。
- B：照程式現況立法（照樣生效、標籤顯示原始值）。
- C：這一項不立法。

### P-7　「查看案件」導到哪裡（F-12）

- **A（建議）**：立一條規則：導到 `/cases`，查詢參數 `batchId` 是那一列的批次。執行器按真的按鈕檢查。這是頁面規格 §13 第 8 點點名要驗證的。
- B：不立法。

### P-8　不屬於權限與可見性的缺陷（F-5～F-11）

- **A（建議）**：不放進這份規格。F-5、F-6、F-7、F-10 各列進題目清單「還沒有立題的事項」，由負責人排順序；F-8、F-9、F-11 合成一項「UI-007 的整理」。其中 F-5 建議排前面：使用者以為篩選了，其實沒有。F-5 到時有兩種做法（前端拿掉這個欄位，或後端加篩選；後者要改後端的規格）。
- B：F-5、F-6 這次一起修。範圍會變大，F-5 還牽涉後端的律法。

### P-9　走不到的登入脈絡

D-169 第 7 點把沒有解析、`REVIEWER`、`REREVIEWER` 列進每一列按鈕的範例。整頁的情況不同：要先決定這些人「應該」看到什麼次標題與頁籤，而他們進不了這條路由（ROUTE-03，路由的執行器會檢查每一條路由都在規格裡）。

- **A（建議）**：不列。
- B：列進去，照程式現況（次標題「抽選批次列表」、三個頁籤、沒有件數）。

### P-10　規格的格式與 PR 的順序

- **A（建議）**：`specs-ui/batch-list-page/rules.yaml`，欄位 `[roles, url_tab, summary, notice, tabs, active_tab, query_status, retry_card, scope_hint, counts]`。約 12 列：6 種登入脈絡不帶參數，加上 `HOSPITAL_MANAGER` 開三個頁籤、`AUDITOR` 開 `RETRYABLE`、`SYSTEM_ADMIN` 開 `COMPLETED`、`HOSPITAL_MANAGER` 開不認得的值。P-7 的導頁是一條規則，由執行器裡一個固定的測試檢查。PR 與 D-169 相同三張：①修法（裁決、規格、重新產生的檔案、頁面規格的補充）→ ②建構（執行器、P-3、P-4、P-6 的程式修改、改現有測試、弄壞實驗）→ ③修法（三個檔案列為 `legislated`、執行器列為閘門）。
- B：併進 `specs-ui/batch-list/`。一個檔案只能有一張表，欄位對不上。

照建議裁決時，規格與現況不同的地方是：`SYSTEM_ADMIN` 的件數（P-3）、兩種多角色的提示、頁籤、資料範圍說明與次標題（P-4）、三種不在頁籤裡的 `tab`（P-6）。

## 五、守不到的

- 執行器裡的 `SamplingService` 是假的：送給後端的請求長什麼樣、後端回什麼，不在這裡。
- 後端對同時持有 `HOSPITAL_MANAGER` 與 `SYSTEM_ADMIN` 的人回哪些院區的批次，這次沒有查。
- 重跑的確認視窗與後端呼叫。
- F-5～F-11 在立題之前沒有任何範例守著。
- `ROLE_PERMISSION_MAP` 仍是暫准。
