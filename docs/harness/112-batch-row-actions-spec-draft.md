# 草稿 112：UI-007 每一列按鈕的頁面行為規格（題目清單第 22 題的第二個範圍）

狀態：**已裁決**（負責人 2026-12-14：P-1～P-9 都照建議，條文是 D-169）。

來源：題目清單第 22 題；負責人 2026-12-14：「從 UI-007 每一列的按鈕開始，先寫草稿」。

## 一、範圍與做法

- 範圍是抽選批次列表（UI-007）每一列的三個按鈕：「查看詳情」「查看案件」「重跑」。元件是 `features/sampling/batch-list/components/batch-row-actions/batch-row-actions.component.ts`（68 行）。這個檔案現在**不在** `law/coverage.txt`。
- 不在這一份的：頁面其餘部分（頁籤、篩選列、表格欄位、摘要卡、重跑的確認視窗）；按下「重跑」之後的流程。
- 這次做的（2026-12-14，`main` = `71d44874`）：
  - 讀了元件、它的單元測試、`batch-table.component.ts`、頁面元件、`sampling.service.ts` 的轉換、`has-permission.directive.ts`、`access-control.service.ts`、`access-control.model.ts`。
  - **實測**：暫時寫一支 Karma 測試，用真的 `ActorContextService`、真的權限指令與真的元件，對 12 種登入脈絡 × 7 種批次狀態（共 84 格）畫出元件，印出看得到的按鈕（ChromeHeadless，1 個測試通過）。測試檔已刪除，沒有留在 repo。
  - 對照頁面規格 `docs/05-ui/ui-page-spec-ui007抽選批次列表頁.md`、`docs/02-ddd/permission-matrix.md`、後端規格 `specs/sampling-batch/`、`specs/review-case/usecases.yaml`（案件列表）、後端程式 `RetrySamplingBatchUseCase.java`。
- 沒有做的：沒有在瀏覽器裡點按鈕；沒有對執行中的後端驗證；沒有跑 E2E。

## 二、現況

### 2.1 元件怎麼判斷

| 按鈕 | 顯示條件（程式） | 字 |
|---|---|---|
| 查看詳情 | 永遠顯示，永遠 `disabled`；不看角色、不看狀態 | `查看詳情（Deferred）` |
| 查看案件 | 登入者有 `VIEW_SAMPLING_BATCH_CASES` 權限；不看批次狀態 | `查看案件` |
| 重跑 | 登入脈絡已解析，有 `RETRY_SAMPLING_BATCH` 權限，而且 `batch.status === 'FAILED' && batch.canRetry` | `重跑` |

權限來自 `ROLE_PERMISSION_MAP`（`access-control.model.ts`，暫准）：

| 角色 | `VIEW_SAMPLING_BATCH_CASES` | `RETRY_SAMPLING_BATCH` |
|---|---|---|
| `HOSPITAL_MANAGER` | 有 | 有 |
| `AUDITOR` | 有 | 沒有 |
| `SYSTEM_ADMIN`、`REVIEWER`、`REREVIEWER` | 沒有 | 沒有 |

多角色的人取聯集。三個按鈕都沒有 `data-testid`。「查看案件」按下去導到 `/cases?batchId=<批次>`；案件列表頁會讀這個參數並顯示「批次：…」的篩選標籤。

### 2.2 實測結果

院區有沒有值不影響結果（`HOSPITAL_MANAGER`、`AUDITOR` 各測了有院區與沒有院區，結果相同），下表不列院區。`canRetry` 測了 `COMPLETED` 配 `true`、`FAILED` 配 `false` 兩種前端自己不會產生的組合。

| 登入脈絡 | 查看詳情 | 查看案件 | 重跑 |
|---|---|---|---|
| 沒有解析 | 停用 | 沒有 | 沒有 |
| `HOSPITAL_MANAGER` | 停用 | 每個狀態都有 | 只有 `FAILED` 且 `canRetry = true` |
| `AUDITOR` | 停用 | 每個狀態都有 | 沒有 |
| `SYSTEM_ADMIN` | 停用 | **沒有** | 沒有 |
| `REVIEWER`、`REREVIEWER` | 停用 | 沒有 | 沒有 |
| `HOSPITAL_MANAGER` + `SYSTEM_ADMIN` | 停用 | 每個狀態都有 | 同 `HOSPITAL_MANAGER` |
| `AUDITOR` + `SYSTEM_ADMIN` | 停用 | **每個狀態都有** | 沒有 |
| `HOSPITAL_MANAGER` + `AUDITOR` | 停用 | 每個狀態都有 | 同 `HOSPITAL_MANAGER` |
| `REVIEWER` + `HOSPITAL_MANAGER` | 停用 | 每個狀態都有 | 同 `HOSPITAL_MANAGER` |

「每個狀態」是 `COMPLETED`、`FAILED`、`STARTED`、`COLLECTING_CANDIDATES`、`SAMPLING`。`FAILED` 配 `canRetry = false` 時 `HOSPITAL_MANAGER` 沒有「重跑」；`COMPLETED` 配 `canRetry = true` 也沒有。

## 三、對照權威文件（D-128）

| 編號 | 發現 | 權威文件怎麼說 | 程式現況 |
|---|---|---|---|
| F-1 | `SYSTEM_ADMIN` 看不到「查看案件」 | 頁面規格 §5.5 的按鈕表：查看案件的角色是 manager / auditor / sysadmin；§6.2：auditor / sysadmin「僅可查看列表 metadata 與查看案件入口」。`permission-matrix.md` §4：UI-009 案件列表對 `SYSTEM_ADMIN` 是 R (metadata)。後端 `ListWorklist`（RC-LST-03、RC-LST-04）：`SYSTEM_ADMIN` 可以列案件，`batchId` 在白名單裡，可以用來篩選。路由 `/cases` 不檢查角色（D-168 第 4 點） | 只持有 `SYSTEM_ADMIN` 時沒有按鈕；現有單元測試 `hides business actions for metadata-only actors` 斷言它沒有。同時持有 `AUDITOR` 時又有（聯集）。**程式與頁面規格不一致** |
| F-2 | `canRetry` 是前端自己算的 | 後端的批次列表回應沒有 `canRetry`（`specs/sampling-batch/usecases.yaml` 的輸出欄位表）。頁面規格 §7.1 的條件是角色、`FAILED`、本院 | `sampling.service.ts` 第 197 行：`canRetry: dto.status === 'FAILED'`。元件再判斷一次 `status === 'FAILED' && canRetry`，兩個條件永遠相同 |
| F-3 | 「重跑」不看院區 | 頁面規格 §7.1：batch 屬於本院 scope。後端：列表只回本院的批次（SB-LST-01）；重跑時院區不同會拒絕（SB-G-05） | 前端沒有比對院區；沒有院區的 `HOSPITAL_MANAGER` 也看得到「重跑」。因為列表本來就只有本院的批次，前端不比對不會多出按鈕 |
| F-4 | 「重跑」現在對真的後端永遠不會出現 | D-086 第 1 點：沒有任何行為會產生 `FAILED` 的批次；重跑只立法了走得到的拒絕（SB-RTY-01） | 只有測試的假資料看得到「重跑」 |
| F-5 | 「查看案件」不看批次狀態 | 頁面規格 §6.1：`COMPLETED` 可用。§6.2：`FAILED` 時「實作上可決定是否開放；本版預設不強調」。§6.3 進行中：「可用操作：無 detail drill-down；維持列表追蹤」，沒有明說有沒有查看案件 | 五種狀態都顯示。進行中或失敗的批次按下去會到一個沒有案件的列表 |
| F-6 | 「查看詳情」永遠顯示、永遠停用，字裡有英文 `Deferred` | 頁面規格 §5.5、「detail 目前狀態」：保留 disabled 的按鈕、用「未開放」的文案。後端其實有批次詳情的查詢（SB-DET-01、SB-DET-02），前端沒有接 | 與頁面規格一致；字是 `查看詳情（Deferred）`，`title` 是「Batch detail 已正式 deferred，等待 UI spec 定案。」 |
| F-7 | `REVIEWER`、`REREVIEWER`、沒有解析的登入脈絡 | 路由 `/sampling` 擋下這些人（`specs-ui/route-access/` ROUTE-02） | 元件本身也不給他們「查看案件」「重跑」，只有停用的「查看詳情」。正常操作走不到這裡 |
| F-8 | 多角色取聯集 | D-168 第 7 點：同時持有 `HOSPITAL_MANAGER` 與 `SYSTEM_ADMIN` 的人照後端放行。後端 `RetrySamplingBatchUseCase` 只檢查有沒有 `HOSPITAL_MANAGER`（第 65 行）。`permission-matrix.md` §6：retrySamplingBatch 只有 `HOSPITAL_MANAGER` 是 Y | `HOSPITAL_MANAGER` + `SYSTEM_ADMIN` 看得到「重跑」，與後端一致 |

`permission-matrix.md` 與這個範圍有關的只有 §4 的 UI-007、UI-009 兩列與 §6 的 retrySamplingBatch 一列，都已列在上表；沒有其他條文談每一列的按鈕。

## 四、要裁決的事

### P-1　立法的檔案範圍

- **A（建議）**：只立法 `batch-row-actions.component.ts`，建構之後在 `law/coverage.txt` 新增一行 `@problem-side` 與一行 `legislated`，指向 `specs-ui/batch-list/`。權限指令與 `access-control.model.ts` 維持暫准（D-168 第 1 點）；執行器用真的指令與真的 `ROLE_PERMISSION_MAP`，所以改了它們，範例一樣會變紅。
- B：連 `has-permission.directive.ts`、`can-access.directive.ts` 一起改 `legislated`。它們被其他頁面共用，這一份的範例守不到全部用法。

### P-2　規格的格式

- **A（建議）**：`specs-ui/batch-list/rules.yaml`，沿用 `kind: ui-rules`。欄位 `[roles, status, detail, view_cases, retry]`：`roles` 與路由權限那一份相同（`+` 連接，`none` 是沒有解析）；`detail` 是 `disabled`；`view_cases`、`retry` 是 `true` / `false`。不列院區（實測不影響，規則寫明「不看院區」）。
- 列數：9 種登入脈絡 × 3 種狀態（`COMPLETED`、`FAILED`、`STARTED`）＝ 27 列，再加 `HOSPITAL_MANAGER` 配 `COLLECTING_CANDIDATES`、`SAMPLING` 兩列，共 29 列。
- B：只列單一角色（5 種），多角色不列。列數少，但守不到聯集。

### P-3　`SYSTEM_ADMIN` 的「查看案件」（F-1）

- **A（建議）**：顯示，照頁面規格。後端允許 `SYSTEM_ADMIN` 用 `batchId` 篩選案件列表，進去之後是 metadata 視角；現在同時持有 `AUDITOR` 的人看得到、只持有 `SYSTEM_ADMIN` 的人看不到，並不一致。做法是在 `ROLE_PERMISSION_MAP` 給 `SYSTEM_ADMIN` 加上 `VIEW_SAMPLING_BATCH_CASES`，並改現有的那一條單元測試。頁面元件第 112 行也用這個權限決定頁面摘要的字；`SYSTEM_ADMIN` 會先走到前一個判斷（metadata），預期不受影響，建構時要確認。
- B：不顯示，照程式。要改頁面規格 §5.5、§6.2 的角色。`SYSTEM_ADMIN` 仍可以自己打網址進 `/cases?batchId=…`。

### P-4　「重跑」的條件（F-2、F-3、F-4）

- **A（建議）**：規則是「持有 `HOSPITAL_MANAGER`，而且批次是 `FAILED`」。不看院區（後端 SB-LST-01、SB-G-05 負責）。元件只看 `status`，不再看 `canRetry`；`canRetry` 欄位留在 `sampling.service.ts`（頁面的摘要卡還在用），這一份不處理。雖然真的後端現在做不出 `FAILED`（D-086），規則在頁面規格與 `permission-matrix.md` 都有，照樣立法，範例用假資料執行。
- B：維持 `status === 'FAILED' && canRetry`，規格多一欄 `canRetry`。多出兩種現實中不存在的組合。
- C：「重跑」先不立法，等母體來源的介接（題目清單第 1 題）做得出 `FAILED` 再說。

### P-5　「查看案件」要不要看批次狀態（F-5）

- **A（建議）**：不看，五種狀態都顯示，照程式。進行中或失敗的批次按下去是空的列表，沒有害處；頁面規格 §6.2、§6.3 在修法 PR 補一句「查看案件照常顯示」。
- B：只有 `COMPLETED` 顯示。要改程式，而且失敗前已經建立案件的情況（頁面規格 §6.2 提到）現在還沒有裁決。

### P-6　「查看詳情」（F-6）

- **A（建議）**：立法「永遠顯示、永遠停用」，範例只斷言存在與停用，不斷言字。字裡的 `Deferred` 要不要改成「未開放」另外決定，不在這一份。
- B：拿掉這個按鈕。要改頁面規格。
- C：這個按鈕不立法。

### P-7　走不到的登入脈絡（F-7）

- **A（建議）**：`none`、`REVIEWER`、`REREVIEWER` 照 P-2 的列數列進去（各 3 列），當成元件自己的防線：路由設定將來改了，這裡還擋得住。
- B：不列，理由是路由已經擋下。

### P-8　多角色（F-8）

- **A（建議）**：照 D-168 第 7 點取聯集，照後端。`HOSPITAL_MANAGER` + `SYSTEM_ADMIN` 有「查看案件」與「重跑」。
- B：只要有 `SYSTEM_ADMIN` 就沒有「重跑」。與 D-168 第 7 點、後端都不一致。

### P-9　PR 的順序

`ui-rules.generated.ts` 已經在清冊裡（D-168），所以比路由權限少一張。

- **A（建議）**：三張。
  1. 修法：裁決（新的 D 編號）、`specs-ui/batch-list/rules.yaml`、重新產生的 `ui-rules.generated.ts`、頁面規格的補充（P-5，與 P-3 選 B 時的修改）。這時規格還沒有被執行。
  2. 建構：執行器 `batch-row-actions.ui-rules.spec.ts`；三個按鈕加 `data-testid`；P-3、P-4 的程式修改；改現有的單元測試；弄壞實驗。
  3. 修法：`law/coverage.txt` 新增這個元件（`legislated`）；執行器列進 `law/manifest.txt`（`gate`）。
- B：第 1、3 張合併成一張，放在建構之後。少一張，但建構 PR 執行的規格還不是律法。

## 五、守不到的

- 範例畫的是元件，不是整頁：`batch-table.component.ts` 有沒有把每一列交給這個元件、頁面有沒有接「查看案件」「重跑」的事件，不在這裡。
- 按下「查看案件」之後導到哪裡、帶什麼參數，寫在頁面元件，不在這個元件；要守就要另外寫範例（頁面規格 §13 第 8 點），建議留給 UI-007 頁面那一個範圍。
- 按下「重跑」之後的確認視窗與後端呼叫不在這裡。
- `ROLE_PERMISSION_MAP` 仍是暫准；它對其他頁面的影響這一份守不到。
- 真的後端做不出 `FAILED`，「重跑」那幾列只對假資料成立（D-086）。
