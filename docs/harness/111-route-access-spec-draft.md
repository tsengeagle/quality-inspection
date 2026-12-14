# 草稿 111：路由權限的頁面行為規格（題目清單第 22 題的第一個範圍）

狀態：**已裁決**（負責人 2026-12-14：P-1～P-8 都照建議，條文是 D-168）。P-7 照裁決查了後端，前後端不一致；負責人同日裁決**放行，照後端**（D-168 第 7 點）。本文件不是律法。

來源：題目清單第 22 題（D-141 第 7 點：試寫之後要不要擴大）；負責人 2026-12-14：「第 22 題從路由權限開始，先寫草稿」。

## 一、範圍與做法

- 範圍是「哪個角色進得了哪條路由」：路由設定 4 個、守衛 3 個。這 7 個檔案在 `law/coverage.txt` 都是 `grandfathered`（D-141）。
- 頁面裡面的可見性（按鈕、頁籤、欄位）不在這一份，是第 22 題後面的範圍。
- 這次做的（2026-12-14，`main` = `144420f`）：
  - 讀了 4 個路由設定、3 個守衛、`access-control.service.ts`、`access-control.model.ts`、`actor-role.resolver.ts`、`actor-context.service.ts`。
  - **實測**：暫時寫一支 Karma 測試，拿真的路由設定與真的守衛，對 12 種登入脈絡 × 10 條路由逐一執行，印出結果（ChromeHeadless，1 個測試通過）。測試檔與暫時的 karma 設定做完已刪除。
  - 對照 `docs/05-ui/ui-page-inventory.md`、各頁的頁面規格、`docs/06-frontend/ui-route-module-map.md`。
- 沒有做的：沒有在瀏覽器裡實際導航（實測是直接呼叫守衛，沒有經過 Angular Router）；沒有查頁面進去之後後端拒絕時畫面怎麼顯示；沒有跑 E2E；沒有查後端對多角色的行為。

## 二、現況

### 2.1 守衛怎麼判斷

三個守衛掛在 `sampling`、`cases`、`reports` 三個上層路由的 `canActivate` 與 `canActivateChild`，判斷讀子路由的 `data`：

| 守衛 | 讀什麼 | 判斷 |
|---|---|---|
| `RoleGuard` | `accessPage`、`roles` | 兩個都沒有就放行（**不檢查登入脈絡**）。有 `accessPage` 時照 `ACCESS_PAGE_POLICIES` 判斷，**不看 `roles`**；只有 `roles` 時看登入者的角色有沒有其中一個 |
| `ScopeGuard` | `accessPage`、`requiresHospitalScope` | 兩個都沒有就放行。有 `accessPage` 時照頁面政策判斷，**不看 `requiresHospitalScope`**；只有 `requiresHospitalScope` 時看 `hospitalId` 不是 null |
| `ProjectionGuard` | `metadataOnlyRoleRequired` | 沒有就放行。**四個路由設定沒有任何一條設這個值**，所以它現在對每一條路由都放行 |

擋下時三個守衛都導到 `/forbidden`。多角色的人取所有角色的聯集；只要其中一個是 `SYSTEM_ADMIN`，投影就是 `METADATA_ONLY`。

### 2.2 實測結果

○ 放行，✕ 導到 `/forbidden`。「未解析」是登入脈絡全空；「無角色」是有帳號與院區、沒有任何角色。

| 路由（頁面） | 路由的 `data` | 未解析 | 無角色 | HM | HM 沒有院區 | REV | REREV | AUD | SA | HM+SA | HM+REV | REV+REREV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `/sampling/batches`（UI-007） | `accessPage`、`roles` | ✕ | ✕ | ○ | ○ | ✕ | ✕ | ○ | ○ | ○ | ○ | ✕ |
| `/sampling/:projectId`（UI-006） | `accessPage`、`roles`、`requiresHospitalScope` | ✕ | ✕ | ○ | **○** | ✕ | ✕ | ✕ | ✕ | **✕** | ○ | ✕ |
| `/cases`（UI-009） | 沒有 | **○** | **○** | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ○ |
| `/cases/:caseId`（UI-010） | 沒有 | **○** | **○** | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ○ |
| `/cases/:caseId/assign`（UI-011） | `accessPage`、`roles`、`requiresHospitalScope` | ✕ | ✕ | ○ | **○** | ✕ | ✕ | ✕ | ✕ | **✕** | ○ | ✕ |
| `/cases/:caseId/initial-review`（UI-012） | 沒有 | **○** | **○** | **○** | **○** | ○ | **○** | **○** | **○** | **○** | ○ | ○ |
| `/cases/:caseId/rereview`（UI-013） | 沒有 | **○** | **○** | **○** | **○** | **○** | ○ | **○** | **○** | **○** | **○** | ○ |
| `/cases/:caseId/revisions`（UI-014） | 沒有 | **○** | **○** | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ○ |
| `/reports/dashboard`（UI-015） | `roles` | ✕ | ✕ | ○ | ○ | ✕ | ✕ | ○ | ○ | ○ | ○ | ✕ |
| `/reports/export`（UI-017） | `roles` | ✕ | ✕ | ○ | ○ | ✕ | ✕ | ○ | ○ | ○ | ○ | ✕ |

角色的別名（`manager` → `HOSPITAL_MANAGER`）實測結果與 HM 相同。`/demo`、`/forbidden` 沒有守衛。粗體是下一節列為不一致的格子。

## 三、對照權威文件（D-128）

各頁可進入的角色，取自 `ui-page-inventory.md` 與各頁的頁面規格。這 7 個檔案是暫准（還沒有立法），下面的不一致**不算漏網**，不記 `12-escaped-defects.md`。

| # | 事項 | 文件 | 程式（實測） |
|---|---|---|---|
| F-1 | UI-012 初審作業頁誰可以進 | UI-012 §6.1「僅 `REVIEWER`」；§6.2 列出四個不可進入的角色；`ui-route-module-map.md` 寫 role+ownership+status guard | 路由沒有任何條件，所有人放行，包含未解析 |
| F-2 | UI-013 複審作業頁誰可以進 | UI-013 §6.1「僅 `REREVIEWER`」；§6.2 列出四個不可進入的角色 | 同上 |
| F-3 | UI-014 修訂歷程頁 | §4.1 五個角色（`SYSTEM_ADMIN` 是 metadata、非主情境）；`ui-page-inventory.md` 只列四個，沒有 `SYSTEM_ADMIN`（文件之間不一致；後端 `GetRevisionHistory` 有 `SYSTEM_ADMIN`） | 路由沒有任何條件 |
| F-4 | UI-009、UI-010 | 五個角色都可以進 | 路由沒有任何條件：未解析、沒有角色的帳號也放行 |
| F-5 | `requiresHospitalScope: true`（UI-006、UI-011） | `ui-route-module-map.md`：UI-011 是 role hard guard + scope | **這個設定沒有作用**：路由同時有 `accessPage`，`ScopeGuard` 就不看它。HM 沒有院區時照樣放行。`scope.guard.spec.ts` 測的「沒有院區就擋下」只在沒有 `accessPage` 的路由成立，而現在沒有這樣的路由 |
| F-6 | 有 `accessPage` 的路由上的 `roles` | — | `RoleGuard` 不看它。同一件事寫了兩份（路由的 `roles`、`ROLE_PERMISSION_MAP`），現在兩份的結果一致，但改其中一份不會有反應 |
| F-7 | 同時持有 `HOSPITAL_MANAGER` 與 `SYSTEM_ADMIN` 的人進 UI-006、UI-011 | 頁面規格沒有寫多角色。D-094 第 7 點定案的是「多角色讀案件內容一律拒絕」，沒有說抽選執行與分派 | 擋下（頁面政策要 `FULL` 投影，持有 `SYSTEM_ADMIN` 就是 `METADATA_ONLY`）。後端對這種人的行為這次沒有查 |
| F-8 | `ProjectionGuard` | `ui-route-module-map.md` 列了 projection guard | 沒有任何路由用到它，實際上不做事 |

### 3.1 對照 `docs/02-ddd/permission-matrix.md`（2026-12-14 補，裁決之後）

上面的表只對照了頁面規格與 `ui-route-module-map.md`，漏了 `AGENTS.md` §5.0.2 指定要逐項對照的 `permission-matrix.md`（它的權威高於 `docs/05-ui/`）。這是起草時的疏漏，由 #432 的自動審查指出。補上之後的結果：

| 頁面 | `permission-matrix.md` §4（SA / HM / REV / REREV / AUD） | 與 D-168 的關係 |
|---|---|---|
| UI-006 | N / Y / N / N / N | 單一角色與實測一致 |
| UI-007 | R / Y / N / N / Y | 一致 |
| UI-009 | R / Y / Y / Y / Y | 五個角色都可以進，一致。矩陣沒有寫「未解析」與「沒有角色的帳號」；D-168 第 4 點照程式現況放行 |
| UI-010 | R / Y / Y / Y / Y | 同上 |
| UI-011 | N / Y / N / N / N | 單一角色與實測一致 |
| UI-012 | N / N / Y / N / N | 與頁面規格相同；程式沒有擋（F-1）。D-168 第 3 點照文件改 |
| UI-013 | N / N / N / Y / N | 同上（F-2） |
| UI-014 | R / Y / Y / Y / Y | 有 `SYSTEM_ADMIN`（metadata），與頁面規格 §4.1 一致；`ui-page-inventory.md` 少列，D-168 第 4 點補上 |
| UI-015、UI-017 | R / Y / N / N / Y | 一致 |

- §7「角色不符頁面 → route guard deny」：與 D-168 第 3 點（UI-012、UI-013 加角色條件）方向一致。UI-009、UI-010、UI-014 五個角色都可以進，沒有「角色不符」的情形。
- **與第 7 點（多角色）有關、裁決時沒有呈現給負責人的**：矩陣 §4 的 UI-006、UI-011 對 `SYSTEM_ADMIN` 是 **N**，§9 第 1 項寫「`SYSTEM_ADMIN` 在 UI-006/UI-011 是否允許 metadata-readonly 落地入口（目前採 N）」。矩陣是一個角色一欄，沒有寫同時持有兩個角色時怎麼合成；D-094 第 7 點的多角色拒絕只涵蓋讀案件內容。所以矩陣沒有直接否定「同時持有 `HOSPITAL_MANAGER` 與 `SYSTEM_ADMIN` 的人放行」，但負責人裁決放行時沒有看到這一列；回報之後，負責人同日確認維持放行。只持有 `SYSTEM_ADMIN` 的人仍然進不了這兩頁（實測與矩陣一致），D-168 沒有改變這一點。
- 沒有找到其他不一致。

F-1、F-2 補充：作業頁進去之後，內容由後端的作業情境決定（`pageMode`、`blockedReason`，或 403）。所以現在的實際行為是「路由放行、頁面裡顯示不能作業」，不是資料外洩；但與頁面規格寫的「不可進入」不同。頁面裡怎麼顯示這次沒有查。

## 四、要裁決的事

### P-1　立法的檔案範圍

| 選項 | 內容 |
|---|---|
| **A（建議）** | 路由設定 4 個、`role.guard.ts`、`scope.guard.ts` 共 6 個改 `legislated`。`projection.guard.ts` 沒有任何路由用到，範例執行不到它，維持 `grandfathered`（見 P-6）。`access-control.service.ts`、`access-control.model.ts` 也會被範例執行到，但它們還管頁面裡的權限指令，等後面的範圍一起改 |
| B | 7 個全部改 `legislated`（D-141 的估計寫的是 7 個）。`projection.guard.ts` 會是「已立法但沒有範例執行到」 |
| C | 6 個加上 `access-control.service.ts`、`access-control.model.ts` 共 8 個 |

### P-2　規格的格式

| 選項 | 內容 |
|---|---|
| **A（建議）** | 沿用 `kind: ui-rules`，新的一份 `specs-ui/route-access/rules.yaml`。`page` 填 `ROUTES`、`component` 填 `route-guards`。`columns` 是 `[route, actor, hospital, result]`，一列是一種登入脈絡進一條路由，`result` 是 `allow` 或 `forbidden`。10 條路由 × 9 種登入脈絡，約 90 列。轉換腳本不用改 |
| B | 擴充格式，讓範例可以寫成「路由 × 角色」的矩陣。比較好讀，但要改 `tools/ui-rules/`（閘門，要修法）與 `specs-ui/README.md` |

登入脈絡建議 9 種：未解析、五個單一角色、HM 沒有院區、HM+SA、REV+REREV。角色別名屬於 `actor-role.resolver.ts`，不放進這一份。

### P-3　UI-012、UI-013 的路由（F-1、F-2）

| 選項 | 內容 |
|---|---|
| **A（建議）** | 照頁面規格：UI-012 的路由要持有 `REVIEWER`，UI-013 要持有 `REREVIEWER`（多角色看聯集，與其他路由一致）。是不是「本案的」醫師、案件狀態對不對，仍然由後端的作業情境決定，路由不查。建構 PR 在兩條路由加 `roles` |
| B | 照程式現況：路由不檢查，頁面規格 §6 改寫成「路由不擋，由後端的作業情境決定能不能作業」 |

選 A 會改變行為：管理者、稽核、`SYSTEM_ADMIN` 直接打網址進作業頁會被導到 `/forbidden`。有沒有畫面上的連結會把這些角色帶進作業頁，這次沒有查；建構時要查，有的話回報。

### P-4　UI-009、UI-010、UI-014 的路由（F-3、F-4）

| 選項 | 內容 |
|---|---|
| A | 三條路由都要「持有五個角色其中一個」。未解析與沒有角色的帳號導到 `/forbidden` |
| **B（建議）** | 照程式現況立法：三條路由不檢查，由後端決定（列表與詳情被拒絕時頁面自己顯示）。把「未解析也放行」寫成規則。`ui-page-inventory.md` 的 UI-014 補上 `SYSTEM_ADMIN` [metadata] |

建議 B 的理由：守衛只取登入脈絡的第一個值（`take(1)`）。登入脈絡由外殼（shell）送進來；如果第一次導航發生在外殼送來之前，選 A 會把合法的使用者從 `/cases` 導到 `/forbidden`。這個時序我**沒有驗證**，只是讀程式看到的風險；`/cases` 是所有角色的入口，出錯的代價高。要選 A 的話，建議先做一次實測（外殼晚送登入脈絡時會怎樣）再裁決。

同樣的時序風險在 P-3 選 A 時也存在，但作業頁是從列表或詳情點進去的，那時登入脈絡已經有了；直接打網址時才會遇到。

### P-5　`requiresHospitalScope`（F-5）與重複的 `roles`（F-6）

| 選項 | 內容 |
|---|---|
| **A（建議）** | 讓它有作用：UI-006、UI-011 在沒有院區（`hospitalId` 是 null）時導到 `/forbidden`。後端這兩個動作本來就要院區。路由上重複的 `roles` 留著，規格只立結果（哪個脈絡進得了哪條路由），不規定用哪一種寫法 |
| B | 照現況立法（HM 沒有院區也放行），並在建構 PR 拿掉沒有作用的 `requiresHospitalScope` |

### P-6　`ProjectionGuard`（F-8）

| 選項 | 內容 |
|---|---|
| **A（建議）** | 不動：留在路由上、維持 `grandfathered`、規格不寫它。之後有路由要用時再立法 |
| B | 建構 PR 把它從三個上層路由拿掉並刪除檔案與測試 |

### P-7　多角色（F-7）

| 選項 | 內容 |
|---|---|
| **A（建議）** | 照程式現況立法：持有 `SYSTEM_ADMIN` 的人進不了 UI-006、UI-011，即使同時持有 `HOSPITAL_MANAGER`。其他路由看角色的聯集。起草規格之前先查後端對 HM+SA 執行抽選與分派的行為；前後端不一致時回報，不直接立法 |
| B | 改成聯集：持有 `HOSPITAL_MANAGER` 就可以進 |

### P-8　PR 的順序與一個卡點

`frontend-check` 每次都執行 `contract:check`，其中 `generate.js --check` 會比對 `specs-ui/` 與 `src/app/contract/ui-rules.generated.ts`。新的 `rules.yaml` 是律法，要放在修法 PR；產生的 `.ts` **不在律法清冊**，修法 PR 帶它會被 `law-check` 的 P4 擋下，不帶則 `frontend-check` 變紅。（D-141 加第一份規格時還沒有這個比對，所以沒有遇到。）`frontend-check` 是不是必要檢查這次沒有查。

| 選項 | 內容 |
|---|---|
| **A（建議）** | 四張 PR：①修法：本裁決，並把 `ui-rules.generated.ts` 列進 `law/manifest.txt`（它完全由 `specs-ui/` 決定，本來就只該跟著規格改）。②修法：`specs-ui/route-access/rules.yaml` 與重新產生的 `.ts`。③建構：執行器（Karma，拿真的路由設定與守衛逐列執行）、P-3 與 P-5 的程式修改、弄壞實驗。④修法：6 個檔案改 `legislated`、執行器列為閘門 |
| B | 不改清冊：②的修法 PR 接受 `frontend-check` 變紅，由③的建構 PR 補上產生的檔案。`main` 會有一段時間是紅的 |

選 A 時，②合併到③合併之間，規格寫的行為（P-3、P-5）程式還沒有做到，但那時還沒有執行器，不會有檢查變紅。

## 五、守不到的

- 範例執行的是守衛與路由設定，不是瀏覽器裡的導航：路由的順序、延遲載入、外殼送登入脈絡的時序都不在裡面。
- 路由放行之後頁面裡看得到什麼，不在這一份。
- 沒有被範例列出的登入脈絡（例如三個角色的組合）沒有人守。
- 新增一條路由而沒有在規格加列：`coverage.txt` 只管檔案，不管路由。執行器可以檢查「路由設定裡的每一條路由都出現在規格」，建議在建構時加上。
