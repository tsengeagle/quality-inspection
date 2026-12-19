# 草稿 133：把 harness 移植到 CMDB 的試做（P0 盤點與計畫）

狀態：**P1、P2 完成；P3 第 2 步（D-003 的建構）完成、CI 分類 D-004 合併（2026-12-18）；P3 第 3 步的第 1 步（前端的律法機制）完成（2026-12-19）。之後的工作在 CMDB 根目錄的 session 進行，交接與試做紀錄在 CMDB 的 `docs/harness-接手說明.md`；本草稿從 P3-11 起整理那邊的紀錄**。

負責人 2026-12-17：「C-1 照建議」「可以先做 1，根 repo 可以推上 GitLab」（做法 1 見第五節 C-1 的補充）。

來源：負責人 2026-12-17：

- 「harness 現在適合移植到另一個既有專案嗎？」
- 既有專案是 CMDB，放在內部 GitLab，後端 Python（Flask）＋前端 Angular；規格缺漏嚴重，沒有照 DDD 設計。
- 想用它檢視兩件事：
  1. harness 的可移植性與可能的缺口；
  2. 移植之後，能不能改善既有專案的架構與設計，讓專案進入有規範的開發循環。
- 「等 P0 盤點完一起寫」。

編號用 133：草稿 131、132 在還沒合併的分支上（報告 129 第三節第 1 項：起草前查開著的分支）。

## 一、P0 做了什麼

- 2026-12-17，只讀。讀了 CMDB 根目錄、`backend/`、`frontend/`。
- 由三個平行的唯讀代理盤點，關鍵事實我自己抽查過：
  - 根目錄沒有 remote；
  - 兩邊的 GitLab CI 都沒有跑測試；
  - 後端有一個檔案寫死了 token。
- 沒有打開 `.env*`、憑證、金鑰；沒有連網路；沒有改任何檔案。
- 沒有跑 CMDB 的測試。後端的 `client` fixture 會連本機的 MongoDB，並觸發啟動時的副作用（見 F-5）。

## 二、CMDB 的現況

### F-1 repo 的結構：根目錄沒有 remote

- `backend/`（GitLab 專案 `cmdb-service`）與 `frontend/`（`event-dashboard-web`）是**各自獨立的 git repo**。
- 根目錄把它們記成 gitlink，但沒有 `.gitmodules`，所以 `git submodule` 不能用。
- **根目錄本身沒有 remote**，只在這台電腦上。根目錄的 `specs/`、`AGENTS.md`、`docs/` 沒有分享出去，也沒有 CI 看得到。
- CI 是兩個子 repo 各自的 `.gitlab-ci.yml`。

### F-2 後端

- **框架**：Flask 1.x。`create_app()` 註冊 26 個 blueprint；`app/` 約 2.86 萬行，其中 `services` 約 2.06 萬行，有 30 個左右的 `fortify_filter_*`。
- **儲存**：MongoDB，用 Flask-PyMongo 直接存取 dict，**沒有 ORM 或 ODM**。另外有 GridFS、Oracle、Redis。
- **HTTP**：約 250 個手寫的路由。
  - 沒有 OpenAPI，只有 `spec/deployment.yaml` 一份。
  - 輸入檢查是手寫的。
  - 回應大多是 `{"status": "OK"|"ERROR", "data", "message"}`。
- **規則放在哪裡**：
  - 較新的 Fortify 程式有「route → service → model」的分層，但沒有 repository 層，service 直接用 `mongo.db`。
  - 較舊的模組（scan_result、project、inventory）把邏輯寫在 route 裡。
- **有明確狀態轉移的範圍**（最適合先立法）：
  - **Follow-up 案件**（`app/models/fortify_followup.py`、`app/services/fortify_followup_service.py`）：
    - 七個狀態：OPEN → … → CLOSED；驗證失敗或核准被退回時回到 IMPLEMENTING。
    - 用 `version` 做樂觀鎖。
    - 職責分離：只有 `super_admin` 能核准，而且不能是建立者、負責人或實作者。
    - 驗證要有證據；SLA 天數依嚴重度。
  - **過濾申請**（`fortify_filter_policy_service.py`）：
    - DRAFT、RETURNED、WITHDRAWN → SUBMITTED → APPROVING → 發布。
    - 申請人不能核准自己的申請；理由代碼有限定的值。
- **角色**：`user`、`admin`、`super_admin`，另有 CI 主體 `FORTIFY_FILTER_CI`。
  - 用 GitLab OAuth 登入後發自己的 JWT。
  - **沒有全域的授權**：舊的路由大多不驗證，檢查散在各個 route。
- **外部整合**：
  - GitLab、Jira 的 client 是模組層級的全域物件，**`import app` 就會連 GitLab**。
  - 還有 Teams、Oracle、SonarQube、JFrog/Nexus、SSH。
- **測試**：
  - 99 個 `test_*.py`，約 754 個測試函式。
  - 大多是 service 的單元測試，加上「只註冊一個 blueprint＋mongomock＋stub 掉 JWT」的 API 測試。
  - `tests/e2e/fpr_lifecycle` 是打真的後端的黑箱測試。
  - **CI 沒有跑 pytest。**
- **根目錄的腳本**（`backfill_*`、`diag_*` 等）是操作用的 CLI，不屬於執行中的程式。

### F-3 前端

- **技術**：Angular 14.1、NgModule、npm。NgRx 有裝但沒有用，狀態放在 service 的 `BehaviorSubject`。
- **頁面**：約 30 頁、65 個元件。
- **API 型別全部手寫**，舊的 service 大量用 `any`；有 11 個元件直接注入 `HttpClient`。
- **角色**：
  - `AuthGuard` 只看有沒有 JWT，不看角色；**非 production 環境全部放行**。
  - 角色判斷散在各元件的 getter，例如過濾主控台的 `canEdit`、`canSubmit`、`canApprove`，以及 inventory 的 `canCollect`。後者的註解寫著「要和後端一致」。
- **測試**：
  - Karma＋Jasmine，40 個 spec。約一半只有 `should create`。
  - 約 15 個真的測行為，都在新功能，例如 `service-list.component.spec.ts` 逐角色測按鈕、測送出的條件、測錯誤訊息。這已經接近 `ui-rules` 的表格形式。
- **沒有 e2e**；**CI 沒有跑 `ng test`**。

### F-4 文件與流程

- **規則文件**：
  - `AGENTS.md` 有檢查順序、何時要停下來問、backfill 的安全規則。
  - `.github/copilot-instructions.md` 有「全域硬規則」。
- **spec-kit**：`.specify/` 只用過一次（`specs/001-gitlab-users-fetch`，仍是 Draft，功能已停用）。
  - `constitution.md` v1.3.0，從 2025-10-20 之後沒有修改過。
  - 它寫的回應格式（`ok`/`fail`）和現行規則（`OK`/`ERROR`）**互相矛盾**。
- **實際在用的需求**：`specs/` 下 6 份中文規格，Fortify 五份與 config-server 一份。
  - 每份有狀態、日期、「使用者已核准」，還有驗收矩陣，ID 例如 FE-09。
  - **都不能執行。**
  - 較舊的功能在 `backend/docs/` 的規格與 API 文件。
- **沒有裁決紀錄**：決定散在 31 個檔案裡，共 72 處「使用者已核准／明確指定」。
- **CI**：兩個子 repo 都只有 build（Docker 映像）與 check（Fortify、SBOM）兩個階段。

### F-5 安全上的發現（不屬於 harness，但要先告訴負責人）

1. **`backend/test_gitlab.py` 寫死了一個 GitLab token，而且這個檔案在後端 repo 裡有版本紀錄。** 要撤銷那個 token，再把檔案移除。git 歷史裡仍然有它，所以撤銷才是真正的處理。
2. `backend/app/__init__.py` 第 279 行左右，啟動時把 JFrog 與 Nexus 的設定（含金鑰與密碼）寫進 log。
3. JWT 的簽章金鑰沒有設定時，用寫死的預設值（`app/routes/gitlab_oauth.py`）。

本草稿不記任何值。

### F-6 根 repo 有版本紀錄的憑證（推上 GitLab 之前的檢查，2026-12-17）

負責人同意把根 repo 推上 GitLab 之後，推送之前先掃了根 repo 的檔案與歷史，只看種類與長度，不看值：

| 檔案 | 看起來是什麼 |
|---|---|
| `compose-resolved.yml` | 約 18 個密碼、一個 GitLab token、一個 JFrog API key、一個 Atlassian（Jira）API token |
| `docs/.env.example` | 檔名是範例，值是真的：GitLab OAuth 應用程式的 secret、GitLab token、Atlassian token、多個密碼 |
| `notebooks/gitlab-users-experiment/` 三份文件 | GitLab token |

歷史裡也有，所以只刪檔再推仍然會帶出去。**根 repo 暫停推送**，等負責人決定（第五節 C-6）。`.gitmodules` 只在本機加上並提交（`08ea028`），沒有推送。

**處理（2026-12-17，負責人選 C-6 A，並說明不擔心外洩、不撤銷，「git 上看不出來即可」）**：
- `compose-resolved.yml` 加進 `.gitignore`，從整段歷史移除；`.env.example` 的值換成佔位值。
- 用 `git filter-repo` 把 13 個值在 9 個分支、123 個提交裡換成 `***REMOVED***`，推上 `tsengeagle/cmdb`。
- 過程中出過一個錯：JWT 金鑰的值剛好是專案名稱本身，整段替換把 65 處一般文字也換掉了（包括 `.gitmodules` 的網址），而且已經推上去（推上去的版本沒有憑證）。改成「像單字的值只在憑證欄位後面才換」，重做、驗證之後強制推送蓋掉（負責人暫時打開 “Allowed to force push”）。
- **教訓**：整段文字替換之前，要先查每個值在一般文字裡出現幾次；短的、像單字的值要用欄位做錨點。
- 本機根 repo 的 `master` 已對齊；另外 8 個本機分支（其中 5 個在別的工作目錄）還是舊歷史。

## 三、對可移植性的判斷（目標一）

| harness 的部分 | 在 CMDB 遇到的狀況 | 缺口 | 大小 |
|---|---|---|---|
| 律法機制（`law_check`、`law_sign`、`law_approve`） | `law_sign.py` 已支援 GitLab MR 的 ref；`law_check.py` 只有 GitHub Actions 的輸出 | G-1 沒有 GitLab CI 範本；G-2 要確認 GitLab 的保護分支、必過 pipeline、核准規則能不能做到「沒有人能略過」 | 小 |
| 律法放在哪裡 | 根目錄沒有 remote（F-1），CI 在兩個子 repo | G-3 harness 假設律法、程式、CI 在同一個 repo。CMDB 的前後端是兩個 repo，前端型別要跟後端契約，跨 repo 的律法要怎麼守，harness 沒有答案 | **中** |
| 規格格式（`spec_lint`） | 沒有 aggregate、沒有領域事件；但有兩個有狀態轉移的範圍（F-2） | G-4 格式要求每個目錄是一個 aggregate、範例可以斷言事件。CMDB 可以把「Follow-up 案件」當作 aggregate，但很多資源只是 CRUD，需要「沒有 model.yaml」或「只有 HTTP」的寫法 | **中**：這是要驗證的核心 |
| 後端執行器 | 本專案的執行器是 Java＋Spring（約 7,400 行） | G-5 要用 pytest 重寫。CMDB 已經有「只註冊一個 blueprint＋mongomock」的測試模式，HTTP 層的執行器可以接在這上面 | **大** |
| 時間、外部服務的替身 | 本專案的範例有 `clock`、`port` 的替身 | G-6 CMDB 的外部 client 是 import 時建立的全域物件，要先能在測試中替換 | 中 |
| HTTP 契約閘門 | 沒有任何契約；約 250 個路由 | G-7 要先從程式反推契約，只能一個範圍一個範圍做 | 中 |
| 前端 `ui-rules` | 角色與狀態的判斷都在元件的 getter；已有表格式的測試 | G-8 產生程式可以搬；各頁的執行器要重寫；沒有後端契約，前端型別無法產生 | 小到中 |
| 流程知識 | 本專案的 AGENTS.md §5.0.x、草稿、保留範例 | G-9 沒有可以帶走的移植指南；CMDB 已有自己的 AGENTS.md 與 copilot 規則，要決定怎麼合併 | 中 |
| 對照權威文件（D-128） | 有 6 份已核准的中文規格，但不能執行 | 不是缺口：照現況立法時，有東西可以對照。這比本專案當初好 | — |
| CI 的基線 | 兩邊都沒有跑測試 | G-10 harness 假設 CI 會跑測試。要先補測試的 job，才談得上閘門 | 小，但是前提 |

## 四、對架構與開發循環的判斷（目標二）

- **開發循環**：「先裁決、再立法、後建構，律法要簽章」與架構無關，可以直接用。CMDB 已經有「使用者已核准」的習慣（F-4），只是寫在散文裡。換成裁決紀錄加簽章，等於把現有的做法正式化，阻力應該不大。
- **架構不會自己變好**，但可以變得安全：
  1. 先在 HTTP 層照現況立法，不管裡面怎麼寫，把對外行為寫成範例並守住。
  2. 再在範例的保護下重構：把規則從 route 搬到 service、加 repository 層、把外部 client 改成可以注入。範例不變而且全綠，就是沒有改到行為。
- **要觀察的地方**：
  - 本專案的涵蓋清單（`@problem-side`）假設問題側的程式有明確的位置。CMDB 的 Fortify 部分有，舊模組沒有。涵蓋清單在哪個範圍能用、哪個範圍要等重構，是試做要回答的。
  - 前端的角色判斷散在元件裡（F-3）。`ui-rules` 的表格會逼出「誰在什麼狀態下能做什麼」的單一來源，這可能是前端架構改善最直接的切入點。
- **風險**：
  - **把 bug 立成法**：照現況立法時可能把錯誤的行為寫成律法。對照已核准的規格可以降低，但沒有規格的舊模組要由負責人逐條確認。
  - **前期成本**：250 個路由不可能一次立法。只做選定的範圍，其他照 D-060 的 `grandfathered`。

## 五、要請負責人決定的事

### C-1 律法放在哪裡（G-3）

| 選項 | 內容 |
|---|---|
| **A（建議）各子 repo 自己有律法** | 後端 repo 放 `specs/`、`law/`、`harness-core`（或固定版本的副本）；前端 repo 放 `specs-ui/`、`law/`。跨 repo 的契約：後端的 `http.yaml` 是律法，前端用固定的版本產生型別。根目錄的文件維持只在本機 |
| B 根目錄建一個 GitLab 專案 | 律法集中在根目錄，子 repo 的 CI 去讀它。要處理沒有 `.gitmodules` 的問題，CI 要跨專案取檔 |

**負責人 2026-12-17：照建議（A）。**

#### C-1 的補充：多 repo 的四種做法

CMDB 的前後端是先各自開發，後來才收進根目錄成為 submodule。這種情況常見的做法：

| 做法 | 怎麼做 | 對 harness 的意義 | 代價 |
|---|---|---|---|
| 1 修好傘狀 repo | 補 `.gitmodules`，根目錄推上 GitLab；推進子 repo 指標的 MR 就是前後端的整合點 | 跨 repo 的律法可以放在傘狀 repo，在推進指標時檢查 | 小；submodule 的指標容易默默落後（CMDB 的 `backend` 現在就是） |
| 2 合併成單一 repo | `git subtree add` 或 `git filter-repo` 搬到子目錄，保留歷史；CI 用 `rules: changes:` 依路徑分別建映像 | harness 原樣可用（本專案就是單一 repo），契約與前端落後清單的規則直接適用 | 大：搬遷、封存兩個 GitLab 專案、改 CI 與部署、重設權限 |
| 3 維持兩個 repo，契約是共用的產物 | 後端發布有版本的契約，前端固定一個版本產生型別；可加消費者驅動的契約測試；跨專案 pipeline 讓後端 MR 觸發前端的相容性檢查 | 律法各 repo 一份；前端落後清單變成前端固定的契約版本 | 中：要建契約的發布與版本流程 |
| 4 清單工具 | Google `repo`、`west` 等，以一份清單管理多個 repo | 與 1 類似 | 中；CMDB 的規模用不到 |

不管哪一種，harness 的 CI 範本都可以放在共用的 GitLab 專案，用 `include: project:` 或 CI/CD component 引用（CMDB 已經這樣引用 `shared-ci-scripts`）。

判斷：
- 前後端現在在同一個功能分支上，代表一個功能常要同時改兩邊，兩個 repo 的對齊成本高。
- 試做期間**不重整 repo**：重整是大決定，和 harness 綁在一起就分不出問題來自 harness 還是搬遷。
- 先做 1 的最小部分（`.gitmodules`、根目錄推上 GitLab），試做照 C-1 A（等於 3 的簡化版）。
- 試做時記錄跨 repo 的成本：一個需求開幾個 MR、契約對不上幾次。P2 之後依紀錄決定要不要走 2。這也回答目標一：G-3 是 harness 要補的真缺口，還是只是 CMDB 結構的問題。

### C-2 第一個立法的範圍

| 選項 | 內容 |
|---|---|
| **A（建議）Follow-up 案件** | 七個狀態、職責分離、證據、SLA、樂觀鎖；有已核准的規格（`Fortify_followup_management_spec_v0.1.md`）可以對照；有 route 層的測試與前端面板 |
| B 過濾申請 | 狀態與核准規則類似，但 service 很大（30 個左右的檔案），範圍不好切 |
| C 一個舊的 CRUD 模組（例如 inventory） | 最能測「非 DDD 的格式」與「規則寫在 route 裡」，但沒有規格可以對照 |

建議 A 先做，C 當第二個範圍，專門測 G-4。

**負責人 2026-12-17：照建議（A）。** 負責人問「是不是等新需求才開始立法」，回答：不是。P2 先把 Follow-up 案件**現有的行為**照程式立法並對照已核准的規格，P3 才在同一個範圍做一個新需求、做一次重構。只替新需求立法的話，新需求周邊的舊行為沒有範例保護，目標二的「在範例保護下重構」也測不到。其他範圍照 D-060 標 `grandfathered`。

**與進行中的工作**：負責人正在做 GitLab 稽核，後端在分支 `feat/gitlab-change-audit`（另一個工作目錄）。試做不碰那個分支與它的檔案；P1 在後端從 `origin/dev` 另開分支，只動 `.gitlab-ci.yml` 與新增的 `law/` 等檔案。要注意的一點：P1 讓 CI 開始跑 pytest 之後，稽核分支合併時也會跑，原本沒人看的失敗會浮現。所以 pytest 的 job 先從 `allow_failure` 開始，基線乾淨了再改成必過。

### C-3 執行器的層級（G-5）

| 選項 | 內容 |
|---|---|
| **A（建議）HTTP 層** | 範例打 blueprint 的 HTTP 端點，資料庫用 mongomock，外部服務用替身。不需要先重構，任何架構都能用 |
| B use case 層 | 範例直接呼叫 service 的函式。CMDB 的 service 介面不一致，要先整理 |

**負責人 2026-12-17：照建議（A）。**

### C-4 試做的順序

| 階段 | 內容 | 結束的條件 |
|---|---|---|
| **P1 基線與律法機制** | 後端 CI 加 pytest 的 job（G-10）；後端 repo 放清冊、修法紀錄、GitLab 的 `law-check`（G-1、G-2） | 一張修法 MR 在 GitLab 被擋、簽章後通過 |
| **P2 立法** | Follow-up 案件在 HTTP 層照現況立法，對照已核准的規格；寫最小的 pytest 執行器 | 範例全綠；寫下格式改了什麼 |
| **P3 完整循環** | 在這個範圍做一個新需求（便利貼 → 規格 → 全新的建構者 → 保留範例）；做一次有範例保護的重構 | 像報告 129 的試走報告 |

每個階段把「harness 哪裡要改」記下來，最後整理成 `harness-core` 的修改清單與移植指南（G-9）。

**負責人 2026-12-17：照建議。**

### C-5 安全的發現（F-5）

不屬於試做的範圍。建議負責人先撤銷 `test_gitlab.py` 裡的 token；其他兩項另外排。要不要由我開修正的 MR，請負責人決定。

**負責人 2026-12-17：關掉**（不擔心外洩，不處理）。

### C-6 根 repo 的憑證（F-6）

| 選項 | 內容 |
|---|---|
| **A（建議）先撤銷，再清歷史後推送** | 撤銷或更換 F-6 列出的憑證（它們已經以明文存在，不推也該換）；用 `git filter-repo` 從歷史移除那些檔案或值，範例檔改成佔位值；確認乾淨後再推 |
| B 不保留歷史 | 撤銷憑證；以目前內容（移除憑證之後）建一個新的初始提交推上去，舊歷史只留在本機 |
| C 根 repo 先不推 | 只在本機用 `.gitmodules`；律法照 C-1 A 放在子 repo，本來就不依賴根 repo |

## 六、P1 要用到的權限

- GitLab 的 Project Access Token：只給 `cmdb-service` 一個專案，scope `api`，到期日短。
- 負責人在**另一個終端機**執行 `glab auth login` 存起來，不貼進對話。
- 試做結束後撤銷。

實際設定時的兩個教訓：
- 第一次的 token 建在根 repo（`tsengeagle/cmdb`），看不到後端；第二次角色是 Guest，開不了 MR。要建在 **`cmdb-service`**、角色 **Developer**。不給 Maintainer：保護分支與合併規則就是律法閘門，token 能改它們，等於建構方能自己拆閘門。
- glab 一個主機只存一個 token；做到前端時要換。glab 剛安裝時，已經開著的工作階段的 PATH 找不到它，用完整路徑 `%LOCALAPPDATA%\Programs\glab\glab.exe`。

## 七、P1 的進度

### P1-1 單元測試的 job（MR !4，2026-12-17）

- 本機基線（Windows，`backend/venv`，排除共用 `client`）：1461 通過、172 失敗。失敗全部來自環境：169 個 Fortify filter 測試要用工作目錄旁的 `shared-ci-scripts` repo 與 PowerShell，3 個連真實的 Jira/GitLab。旁邊的 repo 找得到時，168 個通過。
- `requirements.txt` 釘的 `pytest 6.2.2`、`py 1.10.0` 在 Python 3.11 連 import 都失敗；照 `requirements.txt` 裝的環境跑不了測試。CI 另外升級，不動正式映像的相依。
- CI 的 job：`ci/pytest_ci_scope.py` 排除用共用 `client` 的 12 個測試，`ci/unit-excluded.txt` 列 13 個不收集的檔案（各寫原因），被排除的清單存成 artifact。
- 分支 pipeline #309734：1443 通過、0 失敗、64 略過，與本機 Linux 容器的模擬一致。

### P1-2 律法機制：GitLab 沒有 `pull_request_target`（G-2 的答案）

GitHub 版靠 `pull_request_target`：執行的是 **base** 的 workflow，PR 改不了自己的檢查。GitLab 17.7 **社群版**（`enterprise: false`）沒有對應的東西：

- MR 的 pipeline 跑的是 **來源分支**的 `.gitlab-ci.yml`。MR 只要刪掉 `law-check` 的 job，或加 `allow_failure: true`，檢查就消失或不擋。
- 付費版的 compliance pipeline、pipeline execution policy、必要核准都不能用。

社群版可用的做法：專案設定的 **CI/CD configuration file** 可以指向**另一個專案**的檔案（`<檔名>@<群組>/<專案>`）。這樣 MR 改不了 pipeline 的定義：

1. 新建一個只有負責人能推的專案（例如 `tsengeagle/cmdb-law-ci`），放 pipeline 的主檔與 `harness-core` 的判決程式。
2. 主檔定義 `law-check`，再用 `include: project: $CI_PROJECT_PATH` 把 `cmdb-service` 自己的 `.gitlab-ci.yml` 帶進來，原本的 job 照跑。
3. `cmdb-service` 的設定改成指向這個主檔，並打開「Pipelines must succeed」，`dev` 設為不能直接推送。

要注意的漏洞：被帶進來的檔案（MR 可以改）與主檔裡同名的 job 會**合併**，主檔寫了的鍵以主檔為準，**沒寫的鍵會被補上**。所以主檔的 `law-check` 要把 `allow_failure`、`when`、`rules`、`script`、`before_script`、`after_script`、`image`、`timeout`、`retry`、`variables`、`needs` 全部寫明，主檔也要自己定義 `workflow` 與 `stages`。這張清單要在試做時用一張故意破壞的 MR 驗證。

這是可移植性的一個真實結論：harness 的「建構方改不了檢查」在 GitHub 靠平台功能，在 GitLab 社群版要靠專案結構，而且要多守一張清單。

### C-7 律法檢查要放在哪裡

| 選項 | 內容 |
|---|---|
| **A（建議）另建 CI 設定專案** | 照上面的做法。MR 改不了檢查；代價是多一個專案、pipeline 的定義分在兩處 |
| B 放在 `cmdb-service` 自己的 `.gitlab-ci.yml` | 最簡單，但 MR 可以刪掉檢查；只能靠負責人審 MR 時注意 `.gitlab-ci.yml` 有沒有被改。等於回到人工把關 |
| C 合併後檢查 | `dev` 有推送時再跑 `law-check`，失敗就通知。只能事後發現，不能事前擋 |

A 要請負責人做的：
1. 建立 `tsengeagle/cmdb-law-ci`（私有，只有負責人有寫入權）。給 token 讀取權即可。
2. 在 `cmdb-service` 的 Settings → CI/CD → General pipelines，把 CI/CD configuration file 改成指向那個專案的主檔（等主檔準備好、驗證過再改）。
3. Settings → Merge requests 打開 “Pipelines must succeed”；Settings → Repository 把 `dev` 設成 Allowed to push: No one，Allowed to merge: Maintainers。

**負責人 2026-12-17：照建議（A）**，並改用自己的 token 讓我建立專案與調整設定。

### P1-3 實作（2026-12-17）

- `cmdb-service` MR !5：`law/manifest.txt`（律法只有 `law/`、`harness-core/`、`.gitlab-ci.yml`、`ci/`、`.gitignore`）、`law/decision-log.md`（D-001）、`law/allowed_signers`（與 quality-inspection 相同的四把）、修法紀錄、`harness-core/` 0.12.0 的判決與核准程式。本機驗證：改律法沒附紀錄 → 未通過；只改程式 → 通過。
- 新專案 `tsengeagle/cmdb-law-ci`（私有）：`cmdb-service.yml` 主檔。`workflow` 只跑分支 pipeline；`stages` 由主檔定義；`include: project: $CI_PROJECT_PATH, ref: $CI_COMMIT_SHA` 引入原本的 `.gitlab-ci.yml`；`law-check` 從 `dev` 取判決程式與清冊。
- 用 CI lint（dry run）在一個故意破壞的分支上驗證合併結果：`workflow`、`stages`、`default`、全域變數、`allow_failure`、`script`、`when` 都守住了；**`parallel:matrix` 沒有守住**：被引入的檔案替 `law-check` 補上矩陣，矩陣變數蓋掉了主檔的 `GIT_STRATEGY: clone`（改成 `none` 就可能用到 runner 上留下的舊工作目錄）。主檔改成自己定義一組只有一個值的矩陣，把它整個取代，重驗後守住。
- 剩下的風險：被引入的檔案仍可替 `law-check` 補上主檔沒寫的**變數名稱**（例如 runner 的其他 `GIT_*`、`FF_*`）。第二道防線是 `.gitlab-ci.yml` 本身是律法：要動手腳就得改它，而改它就被判為修法、需要簽章。

**G-2 的結論（可移植性）**：GitLab 社群版做得到「建構方改不了檢查」，但要另建專案放主檔，並逐鍵守住合併規則；這張清單是 harness 移植到 GitLab 時要附的文件（G-9）。

### P1-4 套用設定與驗證（2026-12-17）

!4、!5 在綠燈的提交上合併後，用負責人的 token 套用：

- `cmdb-service`：CI/CD configuration file → `cmdb-service.yml@tsengeagle/cmdb-law-ci`；Pipelines must succeed，略過的 pipeline 不算成功；`dev` 原本**完全沒有保護**，改成 Allowed to push = No one、Allowed to merge = Maintainers、不能強制推送。
- `cmdb-law-ci`：私有，只有負責人是成員，`main` 受保護。

在 GitLab 上實際驗證（!7、!8 驗證後關閉，分支刪除）：

| 情況 | MR | 結果 |
|---|---|---|
| 只改程式 | !7 | 建構，通過；全綠、可以合併 |
| 改律法（`law/README.md`）沒附紀錄 | !9 第一版 | 修法，缺紀錄、缺簽章，擋下 |
| 在 MR 的 `.gitlab-ci.yml` 讓 `law-check` 允許失敗、手動、換指令、用矩陣改 clone 方式 | !8 | `law-check` 照主檔的指令執行；`.gitlab-ci.yml` 是律法，缺紀錄，擋下 |
| 附了紀錄、沒簽章 | !9 第二版 | 只缺簽章，擋下 |
| 負責人簽章 | !9、!10 | 通過，合併 |

### P1-5 移植時發現的缺口與處理

| # | 缺口 | 處理 | 屬於 |
|---|---|---|---|
| 1 | GitLab 社群版沒有 `pull_request_target`，MR 跑自己分支上的 CI 設定，可以拿掉檢查 | 主檔放在 MR 改不到的 `cmdb-law-ci`，用 CI/CD configuration file 指過去 | harness（G-2） |
| 2 | 引入的檔案與主檔的同名 job 會合併，主檔沒寫的鍵會被補上；`parallel:matrix` 的變數能蓋掉 `GIT_STRATEGY` | 主檔逐鍵寫明；自己定義只有一組值的矩陣；`inherit` 擋掉 default 與全域變數。剩下的風險（補上主檔沒寫的變數名稱）由「`.gitlab-ci.yml` 本身是律法」補位 | harness（G-2、G-9 要寫進移植指南） |
| 3 | `needs: []` 讓 job 不等前面的階段，`.post` 失效 | 拿掉 `needs` | 我寫錯的設定 |
| 4 | 核准工具寫死 `main`；錯誤訊息叫人用不存在的 `--head` | quality-inspection #499：合併目標依序取 `--base-branch`、`git config law.baseBranch`、遠端的預設分支、`main`；`cmdb-service` 由 !10 帶入 0.13.0 | harness |
| 5 | 律法只能在 `dev` 上有清冊之後才生效 | 第一張律法 MR（!5）與動到 CI 的 !4 都要在套用設定**之前**合併；之後再動它們就要修法 | 導入順序（寫進移植指南） |

### P1-6 環境的問題（不屬於 harness，但會擋住流程）

- **docker runner 讓同時進行的 job 共用 `/builds/<專案>`**（原因後來查明，見 P1-7），不論是不是同一條 pipeline。`law-check` 重新 clone 會清掉別的 job 跑到一半的檔案；同時觸發三條 pipeline 時，clone、`pip install`、Fortify 都互相弄壞。runner 沒開 `custom_build_dir`，不能指定 clone 路徑。處理：`law-check` 放在 `.post`；跨 pipeline 的干擾仍在，負責人決定**一次只跑一條 pipeline**，根本的解法是 runner 設定（開 `custom_build_dir`，或不把 `/builds` 掛成共用目錄）。
- **Fortify 的 Windows runner 常常清不掉舊目錄**（`The directory is not empty`，`.git\objects`、`.git\logs`），job 在拿原始碼之前就失敗。今天 6 條 pipeline 有 4 條遇到，換一台 runner 重試通常會過。早於律法機制（!4 就有）。
- **project access token 的 bot 屬於外部使用者**：讀不到內部的 CI component，它開 MR 時觸發的 pipeline 建立失敗（!4 的紅燈）。之後也讀不到 `cmdb-law-ci`。
- **`requirements.txt` 釘的 `pytest 6.2.2`、`py 1.10.0` 在 Python 3.11 無法 import**；CI 另外升級。
- **token 的角色**：第一次建在根 repo、第二次是 Guest，第三次 Developer 才能開 MR。套用設定時負責人改用自己的 token（Owner）。**建議換回 `cmdb-service` 的 Developer project token**：閘門設定只有負責人能改。

### P1-7 runner 互相干擾的真正原因與處理（2026-12-17）

P1-6 第一點原本推測是 `/builds` 掛到主機的共用目錄，**推測錯了**。job 紀錄顯示同一個 runner 在同一秒啟動兩個 job、兩個都在 `concurrent-0`（例如 236 的 2213319 與 2213320，12:42:39）；Docker executor 的 `/builds` volume 依「runner、專案、並行位置」命名，名字相同就是同一個目錄。

主機 10.2.145.71 上的實際結構：

| 容器 | 設定檔 | runner | 問題 |
|---|---|---|---|
| `gitlab-runner` | `/root/gitlab-runner/config` | 236 | — |
| `gitlab-runner-1` | **同上，同一份** | 236 | 236 有兩個程式在領 job |
| `gitlab-runner-2` | `/root/gitlab-runner-2/config` | 236（舊式 token，又一份重複）、237、238、262 | 236 的第三份；四段都沒開 `custom_build_dir` |

處理（負責人在主機執行我寫的腳本，先備份）：停掉 `gitlab-runner-1` 並取消自動啟動；`gitlab-runner-2` 刪掉與 236 重複的那段；每段都開 `custom_build_dir`。之後每個 runner 只由一個程式執行。

驗證：兩條 pipeline 同時跑，兩個 `unit tests` 在 15:40:33、15:40:34 分別於 262、236 開始，都通過，`law-check` 也都通過。Fortify 的 Windows runner 仍有一條失敗（清不掉 `.git\logs`），是另一個問題（P1-6 第二點），單獨跑時也會發生。

決定（負責人 2026-12-17）：
- **解除「一次只跑一條 pipeline」**。
- **`law-check` 維持在 `.post`**：runner 都開了 `custom_build_dir`，本可讓它用自己的目錄提早判決；留在 `.post` 是多一層保護，萬一日後 runner 又被設成共用目錄，`law-check` 也不會清掉別的 job 的檔案。

其他：
- 237、238 在 GitLab 上還在（`docker`、`lab`；238 暫停）。237 近期接的都是只要求 `docker` 的 job（`cmdb-service`、`pf`、`event-dashboard-web`），刪掉後由 236、262 接手；建議先暫停觀察有沒有要求 `lab` 的 job，再刪，並在主機 `verify --delete` 清掉失效的設定。
- 每個 runner 只有一個程式之後，`concurrent` 可以安全地調高（不同的並行位置用不同的目錄）。
- project access token 的 bot 觸發 pipeline 會建立失敗（讀不到 `cmdb-law-ci`），實際遇到了；驗證改用 git 推送觸發。
- 兩台 Docker runner 是 13.12 版，已不再維護。

### P1 對兩個目標的回答

- **目標一（可移植性）**：判決程式（`law_check.py`）不改一行就能用；要改的是「怎麼讓檢查一定跑、一定擋」，這在 GitHub 靠平台、在 GitLab 社群版要靠專案結構與一張逐鍵的清單。核准工具有一處 GitHub 專案的慣例（`main`）寫死，已修正。
- **目標二（開發循環）**：P1 只建立了閘門，還沒有業務規則的律法。CMDB 從「沒有測試的 CI、`dev` 沒有保護」變成「每次合併都要通過單元測試與律法檢查、律法的修改要負責人簽章」。業務規則的保護從 P2 開始。

## 八、下一步：P2

照 C-2：把 Follow-up 案件**現有的行為**照程式寫成規格與範例，對照已核准的規格 `Fortify_followup_management_spec_v0.1.md`，對不上的請負責人逐條裁決（D-128 的做法）。開始前要決定的事會先列出來。

### 範圍的現況（`cmdb-service` 的 `dev`，2026-12-17）

- 程式：`app/routes/fortify_followup.py`（192 行，12 個端點）、`app/services/fortify_followup_service.py`（975 行）、`app/models/fortify_followup.py`（49 行）。
- 既有測試 38 個（service 11、merge 16、backfill 5、routes 3、extraction 2、model 1）。
- 權限：`require_followup_roles` 驗 JWT（`verify_jwt`），角色取自使用者資料或 token；職責分離另在 service 裡檢查（`super_admin` 例外）。
- 已核准的規格在**根 repo** 的 `specs/Fortify_followup_management_spec_v0.1.md`（710 行：狀態機、轉移條件、證據、職責分離、SLA、樂觀鎖）。根 repo 不是律法所在（C-1），立法之後 `cmdb-service` 的範例才是權威，v0.1 文件留作對照。

### 開始前要決定的事

| # | 題目 | 選項（第一個是建議） |
|---|---|---|
| P2-1 | 第一批的範圍 | A 核心生命週期 7 個端點：列表、明細、更新、轉移、加證據、撤銷證據、事件；摘要、匯出、合併、拆分、重新同步、可處置清單放第二批 / B 12 個端點一次做 |
| P2-2 | 規格格式 | A 沿用 quality-inspection 的 v2 格式（`usecases.yaml`、`examples.yaml`）並帶入 `spec_lint`，格式哪裡不合 CMDB 就記下來（這就是 G-4 的答案）/ B 只寫 `examples.yaml` 的精簡格式 |
| P2-3 | 執行器怎麼處理登入 | A 範例用測試金鑰簽的真 JWT，角色寫在範例的操作者上，權限檢查一起驗 / B 繞過登入，直接塞入操作者（較快，但角色權限驗不到） |
| P2-4 | 涵蓋清單（D-060 的做法） | A 這次一起加 `law/coverage.txt`：`app/` 是問題側，Follow-up 的檔案標已立法，其他標暫准（新檔案照常通過、報告列提醒）/ B 先不加，P3 再說 |

**負責人 2026-12-17：四題都照建議（A）。**

### P2 的進行順序

1. **讀程式與規格**：核心 7 個端點的路由、service、model，與 v0.1 規格的第 6、8、10、11 節（角色、狀態機、證據、驗證與核准）。
2. **起草規格（照程式現況）**：`cmdb-service/specs/followup/` 的 `usecases.yaml`、`examples.yaml`；帶入 `spec_lint` 與一份 CMDB 的 `spec-profile.yaml`。格式不合 CMDB 的地方逐條記下（G-4）。
3. **寫 pytest 執行器**：只註冊 Follow-up 的 blueprint、mongomock、測試金鑰簽的 JWT、可替換的時鐘；把 `examples.yaml` 當成驗收測試執行，對現在的程式要全綠。
4. **對照 v0.1 規格**：列出程式與規格不同的地方，請負責人逐條裁決。
5. **修法 MR**：規格、執行器、`spec_lint`、`law/coverage.txt`、`law/manifest.txt`（`specs/` 為 spec、執行器為 gate）、裁決 D-002。CI 加上規格檢查與驗收測試的 job。負責人簽章後合併。

對不上已核准規格時的做法照 D-128，不另外問：先照程式現況寫成範例（綠），再列出與 v0.1 不同的地方請負責人逐條裁決；裁決「規格對」的，範例改成規格的寫法、登記為已知失敗，留給 P3 的建構者修。

### P2-5 第一批的結果（2026-12-17）

兩張修法 MR（判決程式讀 `dev` 上的清冊，所以拆開；P1-5 的「啟用順序」缺口又出現一次）：

| MR | 內容 | 狀態 |
|---|---|---|
| `cmdb-service` !11 | 裁決 D-002、清冊登記 `specs/`（spec）與 `tests/acceptance/`（gate）、涵蓋清單 `law/coverage.txt` | 已簽章、合併（`f7bc576f`） |
| `cmdb-service` !12 | `specs/followup/` 的規格與契約、範例執行器、`spec_lint`、CI 的 `spec-check` 與 `acceptance`、與 v0.1 的差異清單 | rebase 到 !11 之後簽章、合併（`0d356dd9`）；簽章後的 pipeline 309843 全綠（Fortify 重試一次，見下） |

- Fortify：!12 兩條 pipeline 各失敗一次，都在 runner 刪除上一次留下的專案目錄時卡在 `.git\logs`（「The directory is not empty」），重試後通過。這是 Fortify 主機的老問題（2025-07 起，6 個 runner 都有，約三成七），跟 harness 無關；原因與處理另外追（共用腳本 `HIS5/shared-ci-scripts` 的 build id 修正已起草，主機上待查是誰持有檔案）。
- 規格：8 條轉移、8 個 use case（同步是內部的，其他 7 個對到 API）、61 條規則。`spec_lint` 0 個問題。
- 範例：103 個（含矩陣展開），在現在的程式上全部通過。故意改壞程式 6 處，5 處被抓到；沒抓到的是事件裡欄位名稱的順序，規格本來就沒有規定。
- 執行器約 650 行 Python（pytest）。quality-inspection 的 Java 執行器約 7,400 行，但功能多很多（涵蓋檢查、影子執行、埠）。

#### G-4 的答案：格式搬到 CMDB 要改什麼

格式本身（`spec_lint`）**一行都沒改**，屬於專案的部分都放進 `spec-profile.yaml` 與 `http.yaml`。要改的是**執行器的假設**，列在 `cmdb-service` 的 `specs/README.md`：

| 假設 | quality-inspection | CMDB 的做法 |
|---|---|---|
| 有 use case 層 | 執行器直接呼叫 use case 類別 | 經過 API；沒有 API 的 use case 由執行器登記怎麼呼叫 |
| 錯誤有代碼 | `error.code` | 只有訊息：`http.yaml` 加 `error_messages`（代碼 → 訊息的正規表示式）。`spec_lint` 不認得這個鍵，但不擋 |
| 有領域事件 | `emits` | 事件是案件上的清單，用查詢觀察；被拒絕時改成確認資料庫沒變 |
| 時鐘可注入 | `Clock` | 執行器替換 service 模組的 `datetime` |
| 錯誤分類五類 | 含 422 | 四類（CMDB 沒有 422）：寫在 `spec-profile.yaml`，格式本來就允許 |

**結論**：v2 格式可以搬，不需要「沒有 model.yaml」或「只有 HTTP」的寫法（草稿第三節原本的擔心）。真正的成本在執行器，而且每個專案都要重寫一份；可以考慮把 Python 版的執行器收進 `harness-core`，給同樣是 Flask／FastAPI 的專案用。

#### 新發現的缺口

- **G-9 啟用順序（又一次）**：新增律法類別的路徑，一定要先開一張只改清冊的 MR。可以考慮讓判決程式接受「同一張 MR 的清冊新增、且只新增」的類別，或在 `APPROVING.md` 寫明兩段式的做法。
- **G-10 契約的涵蓋**：CMDB 的執行器只比對形狀，沒有「每個端點、每個可為 null 的欄位都要觀察到」的檢查；`output_values` 也先設成 `list`。
- **G-11 `鍵?` 的意思不同**：CMDB 的稽核事件依種類帶不同的欄位，只好讓 `鍵?` 表示「可以沒有」。兩個專案的契約寫法因此不相容。

#### 待負責人裁決：程式與已核准規格 v0.1 的差異

16 項，列在 `cmdb-service` 的 `docs/followup/v0.1-differences.md`。最要緊的兩項：

- **F-01**：一位不是負責人、也不是執行者的 SUPER_ADMIN 可以送驗之後自己核准（已用範例實測）。v0.1 §2 第 2 點不允許。
- **F-11**：輸入的期限帶時區時，程式去掉時區、不換算，台灣時間的期限晚 8 小時。

這兩項如果裁決「v0.1 對」，就是 P3 的第一個建構工作：先改規則與範例（登記為已知失敗），再由全新的建構者修程式。


## 九、P3：v0.1 差異的裁決與建構

### P3-1 第一批裁決（2026-12-17，負責人）

| # | 裁決 | 要建構 |
|---|---|---|
| F-11 | 帶時區的期限換算成 UTC；沒帶時區的輸入當成 UTC | 是 |
| F-01 | 送驗時記下送驗人；送驗人不得核准 | 是 |
| F-02 | 維持現況：ADMIN 與執行者都能驗證，職責分離由「核准人不得是執行者」把關；v0.1 改 | 否 |
| F-09 | 送驗之後（待驗證、待核准）不能改策略與行動方案，要改先退回 | 是 |
| F-06 | 補償控制的複審日必須晚於核准時間 | 是 |
| F-07 | 風險接受的聲明加必填的到期日（晚於核准時間），`statement` 當理由；到期後怎麼處理另議 | 是 |
| F-10 | 結案後不能新增、也不能撤銷證據 | 是 |
| F-04 | 維持現況：不提供重新開啟，弱點再出現時開新案件；v0.1 改 | 否 |
| F-13 | 事件類型維持動作名稱；狀態轉移的事件補上前後狀態（from、to）；v0.1 的類型清單改成動作名稱 | 是 |

第二批（F-03、F-05、F-08、F-12、F-14、F-15、F-16，影響都低）待裁決，建議整批「程式對」、改 v0.1 文件。

下一步：在 `cmdb-service` 開修法 MR，寫入裁決（D-003）、改 `specs/followup/` 的規則與範例、把新範例登記到 `known-failures.txt`；簽章合併後，再由全新的建構者開建構 MR 修程式。

修法 MR 是 `cmdb-service` !14（D-003；第二批照負責人「影響小的就照程式」，一起寫進 D-003）。新範例 19 個登記為已知失敗，在現在的程式上 100 個通過、19 個預期失敗。

### P3 的進行順序

| 步 | 內容 | 結束的條件 | 狀態 |
|---|---|---|---|
| 1 | 修法 MR !14：裁決 D-003、規則與範例、已知失敗 | 負責人簽章、CI 全綠、負責人指名合併 | 已簽章、合併（`0e595b4`，2026-12-18） |
| 2 | 建構 MR：全新的建構者改 `app/`，讓 19 個範例通過並從 `known-failures.txt` 刪掉；補「沒帶時區的輸入當成 UTC」的單元測試（規格寫不出來，見 not_covered） | 範例全綠、已知失敗清單沒有 D-003 的行、律法路徑沒有改動 | 完成（`cmdb-service` !16、`event-dashboard-web` !9，2026-12-18 合併；見 P3-5） |
| 3 | 新需求：便利貼 → 裁決 → 規格（修法 MR）→ 全新的建構者 → 範例保留 | 同報告 129 的一輪 | 題目未定（P3-3） |
| 4 | 有範例保護的重構 | 範例一行不改而且全綠 | 題目未定（P3-3） |
| 5 | 試走報告（像報告 129） | 報告合併 | — |
| 6 | 收尾：`harness-core` 的修改清單與移植指南（G-9） | 兩份文件合併 | — |

### P3-2 建構者在 CMDB 怎麼交接

quality-inspection 的做法是 `docs/handoffs/` 的交接文件，建構者只拿律法（規格、模式語言、閘門），不拿草稿與對話（報告 129、D-187 的交接）。CMDB 沒有對應的地方。建議：

- 交接文件放在 **quality-inspection** 的 `docs/handoffs/`，因為它是試做的紀錄，不是 CMDB 的律法；內容只寫「讀哪些律法、做到什麼程度算完、不能碰什麼」，不帶裁決的理由。
- 建構者的工作目錄只開 `cmdb-service`，從 `origin/dev` 開分支。
- 第 2 步不給模式語言（CMDB 還沒有，見 P3-4），但在報告裡記下建構者照了哪些既有慣例、自己發明了哪些（報告 129 第 128 行的缺口：當時沒有記）。

### P3-3 待負責人決定的題目

| # | 題目 | 選項（第一個是建議） |
|---|---|---|
| P3-3a | 新需求 | A 從 F-07 的「到期後怎麼處理」挑（D-003 已經說另議，範圍小、規則清楚）/ B 負責人手上真的要做的 Follow-up 需求 / C 第二批端點的其中一個（摘要、匯出等），但那是照現況立法，不算新需求 |
| P3-3b | 重構 | A Follow-up 的 service 直接用 `mongo.db`，抽出 repository 層（範例走 HTTP，不受影響）/ B 把外部 client 改成可以注入（G-6）/ C 把 route 裡的檢查搬到 service |
| P3-3c | 新需求與重構的順序 | A 先重構再做新需求：新需求的建構者照重構後的結構寫，順便看模式語言有沒有幫助 / B 先新需求 |

### P3-4 模式語言要在哪裡談

模式語言是律法的三樣產物之一（規格、模式語言、不適配清單；`patterns/README.md`）。它的內容是「依在地傳統怎麼建」，所以**不能從 quality-inspection 搬過去**，要從 CMDB 自己的傳統寫：`AGENTS.md`、`.github/copilot-instructions.md`（F-4）、較新的 Fortify 程式的 route → service → model 分層（F-2）。

分成兩個地方：

| 談什麼 | 在哪裡 | 理由 |
|---|---|---|
| 要不要、什麼時候、四形式怎麼搬 | 本草稿（試做的紀錄） | 這是目標一的問題：哪些部分可以搬、哪些每個專案要重寫 |
| 模式本身（準則、範本、禁則、閘門） | `cmdb-service` 的 `patterns/`，照 quality-inspection 的做法先**試行、不列入清冊**，用過一輪建構再以修法列為律法 | 律法跟程式在同一個 repo（C-1 A） |

時機：建議**放在重構（第 4 步）之前**。重構要有目標結構，目標結構就是模式；寫好準則與禁則，重構後的成品抽成範本（quality-inspection 的 M-5），閘門用 import 規則的檢查（例如 route 不得直接用 `mongo.db`）。這樣第 4 步同時測「模式語言在 CMDB 能不能有四種形式」。

第一批候選：

- **route → service 的分層**：route 只做輸入檢查與回應格式，規則在 service。
- **回應格式**：`{"status": "OK"|"ERROR", "data", "message"}`，同時解掉 `constitution.md` 與現行規則的矛盾（F-4）。
- **錯誤訊息**：CMDB 沒有錯誤代碼，`http.yaml` 的 `error_messages` 是唯一的對照（G-4）。

### P3-5 D-003 的建構（2026-12-18）

- 建構者在根 repo 的工作區執行，前後端各開一張 MR：`cmdb-service` !16（7 個提交，一個裁決點一個；19 個已知失敗全部移除；單元測試 12 個）、`event-dashboard-web` !9（面板加到期日、審查中的說明、期限帶 `Z`、事件的 from/to）。兩張 CI 全綠。2026-12-18 負責人照「先前端、後後端」合併（前端先上線不會壞：舊後端忽略多送的欄位；反過來舊前端送風險接受會被拒）：`event-dashboard-web` `df362340`、`cmdb-service` `56289de3`。合併後的 pipeline 309992、309996 全綠，規格範例 119 個全部通過、沒有預期失敗——P3 第 2 步完成。
- 建構紀錄（MR 說明）收到的觀察：照了既有慣例的部分（service 丟例外、route 轉狀態碼、訊息照 `error_messages`）、自己決定的部分（F-09 的「給了」解讀成帶了這個鍵、只有日期的輸入當 UTC 00:00）、規格讀不懂的（FC-TRN-05 與 FC-TRN-12 的先後，從範例推出來）。
- 待負責人裁決：D-003 之前的風險接受聲明沒有到期日，待核准的舊案件核准不了；到期日在台灣是當天 08:00。
- 交接文件的 docker 指令有三個錯（pytest 版本衝突、缺 PyYAML、掛載路徑太淺），建構者自己照 CI 改對。**交接文件的指令要先在本機照抄跑過一次。**
- 工作區的教訓：負責人只在根 repo `source/cmdb` 操作，子 repo 用 `git -C` 控制；不另開工作區給負責人用。簽章可以在根目錄做：從 `origin/dev` 取出 `harness-core` 放到 repo 外，`law_sign.py --repo backend <MR>`（工具在 repo 外就不檢查 HEAD，用暫存 index 推核准檔）。操作說明放在 CMDB 根目錄 `docs/harness-日常操作說明.md`。
- 代理帳號：原本的專案 bot token 讀不到前端與 `cmdb-law-ci`。改成專用帳號 `cmdb-agent`：兩個專案 Developer（平台擋合併）、`cmdb-law-ci` Reporter。**移植指南要寫：代理的身分在開始前就要能讀到 CI 引用的每個專案，而且不能合併。**

### P3-6 CI 的分類（D-004，`cmdb-service` !18、`event-dashboard-web` !11，2026-12-18 合併）

- 階段依類別分：build、quality（單元測試、規格範例、Fortify）、supply-chain（sbom）、law（spec-check）；law-check 在 `.post` 永遠跑。路徑集合在 `.gitlab-ci.yml` 只定義一次，功能分支和預設分支比、預設分支和推送前比。D-004 取代 D-002 第 3 點的「規格範例每次 MR 都跑」。
- 負責人的三個答案：功能分支的映像照程式碼有變才建；路徑漏列由排程兜住；Fortify 不分分支，只看程式碼有沒有變。
- 合併後 `dev` 的 pipeline 309975 全綠，6 個 job 落在新的階段。
- 第一次看到跳過（D-003 的建構合併，2026-12-18）：後端 309996 沒有跑 sbom（相依沒變）與 spec-check（規格沒變），前端 309992 沒有跑 sbom；只改文件的 MR 還沒有出現。
- 待負責人設定：兩個專案的 Auto-cancel redundant pipelines、每晚排程。
- 對 harness 的意義（目標一）：quality-inspection 沒有這個問題，因為 GitHub Actions 的 Fortify 不在那裡。但「規格範例每次都跑」是 D-002 寫進律法的，改 CI 的觸發條件就是修法——這是對的：縮小路徑集合會讓範例少跑，要經過簽章。

### P3-7 Fortify 偶發失敗的根本原因（2026-12-18）

- 症狀：拿原始碼時 `Remove-Item -Force -Recurse` 失敗（「The directory is not empty」，卡在 `.git\logs`、`.github` 等），約三成七，6 個 runner 都有。
- 查的過程：在 runner 加 `pre_get_sources_script` 記錄（handle64：刪除前沒有任何程序開著檔案）→ 先刪 `.git`（一次就成功，但 runner 接著卡在 `.github`）→ 讀 GitLab Runner 18.0.3 的原始碼：`fetch` 策略完全不刪目錄；只有 `clone` 每次先刪整個專案目錄（「always ensure the old clone is gone」）。
- 根本原因：`cmdb-service` 的 Git strategy 設成 **clone**，每個 job 都在 Windows 上刪掉幾千個檔案；刪除時只要有程序（防毒的即時掃描）碰到其中一個，它就停在「等待刪除」，上層目錄刪不掉。`event-dashboard-web` 是 fetch，從來沒有在這一步失敗，是對照組。
- 另一個獨立的原因：同一專案的 Fortify job 共用 build session（ID 是專案名稱），同時跑時互相清掉（`event-dashboard-web` 2213257：「Unable to load build session」）。修正是 `shared-ci-scripts` !4（每個 job 自己的 build id）。
- 修正：`cmdb-service` 改成 fetch（負責人在專案設定改），runner 的診斷腳本整段拿掉；合併 !4 並更新範本的 `FORTIFY_FILTER_SCRIPTS_REF`。
- 教訓：前兩版診斷腳本都在追「誰鎖住檔案」，沒有先問「為什麼每次都要刪」。**先讀執行器的原始碼確認它在什麼條件下做這個動作，再追症狀。**

### P3-8 操作手冊在建構之前（負責人 2026-12-18 提出）

起因：最近的開發都是建構完、負責人提到，代理才補操作手冊，有時和實作有落差。根源是手冊**照實作寫**，而畫面行為**從來沒有進律法**——D-003 的前端（到期日用日期欄位、審查中只顯示說明而不鎖欄位）就是建構者自己決定的。

做法（建議，待 D-006 試走）：

```
裁決 → 規格（後端規則＋前端畫面規則）→ 操作手冊 → 建構 → 照手冊實測 → 合併
```

1. **畫面規則進律法**：用 ui-rules 的表格寫「什麼狀態、什麼角色、哪個欄位或按鈕、什麼行為」（G-8）。CMDB 前端已有逐角色測按鈕的 spec（F-3），格式接近。
2. **手冊從規格推出來**：每一步標規則編號或範例名稱；錯誤訊息引用 `http.yaml` 的 `error_messages`；只寫律法定下的行為。
3. **建構者拿手冊當驗收條件**：手冊和規格衝突或做不到時停下來問，不能改手冊。
4. **手冊要能被執行或檢查**，否則遲早落後。

三種介面：

| 介面 | 律法 | 手冊 | 怎麼防止落差 |
|---|---|---|---|
| 畫面 | ui-rules＋後端規格 | 人寫，引用規則編號 | Playwright 照手冊操作、截圖當插圖 |
| API | `http.yaml`＋範例 | 請求與回應由範例產生（可輸出成 `.rest`），情境說明人寫、只引用範例名稱 | 範例由 acceptance 在 CI 執行；引用的範例要存在 |
| CLI | 參數、結束碼、訊息、會不會改資料的規則＋範例 | 「指令＋預期輸出」的 markdown | CI 執行每段指令並比對輸出（transcript test）；外部服務用替身 |

共同原則：手冊只寫律法定下的行為、每一步標出處、手冊本身在 CI 被執行或檢查。

待負責人決定：前端 repo 也照後端加 `law/`，ui-rules 與手冊列為 `spec` 類（修改要簽章）。第一次試走建議用 P3-3 的新需求「風險接受到期後怎麼處理」（D-003 說另議），同時裁決「到期日是當天幾點」：同一張修法 MR 放後端規格與範例、前端 ui-rules、手冊草稿，再交給全新的建構者。

對 harness 的意義：quality-inspection 的規格與 `ui-rules` 已經是律法，但**手冊**還不是律法的產物；這是 CMDB 試做帶回去的新要求。

### P3-9 可執行規格：和論文、ezddd-java 對照後的缺口（2026-12-18）

依據 `06-paper-digest.md`（論文 3.2、3.5，五 的第三個提醒）與 `02-ezddd-java-lessons.md`（二、四）；沒有重讀原文，論文的參考實作未公開。

| | 論文 | ezddd 課程版 | 我們（quality-inspection、CMDB） |
|---|---|---|---|
| 驗收的格式 | Given–When–Then | `run`／`input`／`then`／`observe` | 同 ezddd，YAML |
| 誰把範例變成檢查 | 建構者寫測試，18 道結構閘門檢查測試是否忠於規格 | Gate GA 執行（不強制）＋LLM 寫的測試、涵蓋由 LLM 自查 | 執行器直接讀範例（律法，建構者改不了） |
| 範例沒做到 | 閘門擋 | 跳過或「not a failure」 | 已知失敗清單，加行要簽章 |
| 規則有沒有範例 | 39 條規則的 linter | 沒看到 linter | `spec_lint`（`basis`、`not_covered`） |
| 欄位在每一層都在 | 欄位閘門 | 無 | 只比對最後的回應形狀 |
| 真的資料庫 | 記憶體與完整資料庫兩種設定都要過 | — | CMDB 只用 mongomock |
| 不給建構者的獨立測試 | 185 個端對端測試、1,323 筆 HTTP 請求比對 | — | 沒有 |

我們的取捨：讓範例本身就是測試，論文要用 18 道閘門處理的「建構者寫的測試是否忠於規格」就不存在。代價是下面三個缺口，列入試做收尾的 `harness-core` 修改清單評估：

1. **獨立的端對端測試**：範例建構者看得到，範例比規則窄時（論文的「見證比規則窄」），閘門全過、行為仍可能錯。CMDB 已有一例：事件欄位的順序規格沒規定，故意改壞沒被抓到（P2-5）。做法候選：一組由負責人或另一個代理依規則（不依範例）寫、不給建構者看的測試，在合併前跑。
2. **真的資料庫**：CMDB 的執行器只用 mongomock，MongoDB 本身的行為（索引、交易、時間精度、查詢運算子的差異）測不到。做法候選：CI 另跑一次範例，資料庫換成 MongoDB 服務容器（論文的雙設定）。
3. **欄位閘門**：只看最終回應時，欄位在 service 層被丟掉、而回應剛好沒斷言到，就測不到。做法候選：執行器在範例執行後比對資料庫裡的文件，或要求成功回應的每個欄位都被某個範例觀察到（G-10 的契約涵蓋）。

### P3-10 第 3 步的裁決（2026-12-18，負責人）

| 題目 | 裁決 |
|---|---|
| P3-3a 新需求 | 風險接受到期處理（D-003 第 5 點的「另議」；裁決編號 D-006），也是第一次試走 P3-8「操作手冊在建構之前」 |
| P3-3c 順序 | 先新需求，後重構；重構之前寫模式語言（P3-4） |
| 前端律法 | `event-dashboard-web` 照後端的做法加 `law/`；ui-rules 與操作手冊列為 `spec` 類，修改要簽章 |
| D-003 之前的風險接受案件 | 不處理：遇到時由負責人退回、補到期日再送驗 |
| 到期後 | 維持結案；摘要多一個「風險接受已到期」的計數，列表可以篩出來（比照補償控制的「複審逾期」，不自動改狀態、不需要排程） |
| 到期前 | 摘要列出「即將到期」，天數沿用期限的設定（`FORTIFY_FOLLOWUP_DUE_SOON_DAYS`，現在 7 天）；不主動通知 |
| 到期日的時點 | 台灣時間當天整天有效，與摘要現有的期限慣例一致（`get_summary`：「deadlines remain valid for the whole Taiwan day」）。到期日選今天也能核准；「已到期」從隔天台灣時間 0 點算起。D-003 的核准檢查跟著改 |

進行順序：

1. **前端的律法機制**（等於前端的 P1）：`cmdb-law-ci` 加 `event-dashboard-web.yml`（負責人推、在專案設定指向它）；前端加清冊、裁決紀錄、核准者清單、`harness-core`、`law-check`。新增律法類別要先開只改清冊的 MR（G-9 的啟用順序）。
2. **D-006 的修法**（原本寫 D-005；後端的 D-005 已用於「dev 建出映像後由人按部署」）：後端（規則、範例、契約：摘要的兩個計數、列表的篩選、核准檢查改成台灣日期）與前端（ui-rules、操作手冊草稿）各一張修法 MR，負責人審手冊、簽章。
3. **建構**：全新的建構者照規格、ui-rules、手冊做前後端；合併前用 Playwright 照手冊實測、截圖。

### P3-11 交接到 CMDB 的 session，與第 1 步的結果（2026-12-19）

- 2026-12-18 起，剩下的工作交給在 CMDB 根目錄 `source/cmdb` 開的 session：交接文件是 CMDB 根目錄的 `docs/harness-接手說明.md`（進度、裁決、三步、規矩），日常指令在 `docs/harness-日常操作說明.md`，`AGENTS.md` 加了入口。那邊每做完一步，在接手說明第七節追加「harness 哪裡要改」，這邊整理進本草稿。
- 簽章設定不用每個 repo 設：`law.signer`、`law.key` 在負責人的全域 git 設定；`allowed_signers` 的四把公鑰在 quality-inspection 與 CMDB 前後端相同。**撤銷或新增一把，每個 repo 都要各自修法，沒有機制提醒。**
- 裁決編號：後端的 D-005 已用於「dev 建出映像後由人按部署」（`ci-deploy`，2026-12-18～19），風險接受到期處理改為 D-006。

第 1 步（前端的律法機制）完成：`cmdb-law-ci` 加 `event-dashboard-web.yml`；`event-dashboard-web` !15（bootstrap、`harness-core` 0.13.0、D-001）→ !16（清冊登記 `specs-ui/`、`manual/` 為 spec；D-002）→ !17（ui-rules 的格式與產生程式、`ui-rules` job）→ !18（D-003，補正前端律法）。!16 先被 law-check 擋下、負責人簽章後通過。前端的「Pipelines must succeed」與 `master` 的 push = No one 是這一步才設的。

那邊回報的移植缺口（接續 G-11 編號）：

| # | 缺口 | 處理 | 歸屬 |
|---|---|---|---|
| G-12 | GitLab 上**只有 `.post` job 的 pipeline 不會建立**。只改 `law/` 的前端 MR 碰不到被引入檔案的任何 job，pipeline 不建立，MR 等不到 pipeline（擋下但卡死） | 主檔放一個一般階段、永遠出現的 job（前端的 `law-pipeline`）。後端靠 `spec-check` 看 `law/**` 避開；只改 `docs/` 的後端 MR 應該也會沒有 pipeline，**還沒處理** | harness（GitLab 範本） |
| G-13 | 主檔的 `workflow` 會蓋過被引入檔案的；子專案有 tag pipeline（前端發布）時要跟著放行 | 主檔的 workflow 照子專案的觸發條件寫 | harness（移植指南） |
| G-14 | 清冊「最後一行為準」的陷阱：`law/` 排在 `law/decision-log.md` 後面，裁決紀錄實際被判成 gate 而不是 ruling（後端也是）；`law/README.md` 在 `law/` 底下，修法紀錄的 `paths` 要列它 | 前端 D-003 第 5 點改正（`law/decision-log.md` 排到 `law/` 之後）；後端待修 | harness（`law_check` 可考慮對「較具體的路徑被較寬的路徑蓋掉」報錯） |
| G-15 | 新增律法類別時要連**產生的檔案**一起登記（quality-inspection 把 `ui-rules.generated.ts` 列為 spec）；漏列時之後改 `rules.yaml` 的修法 MR 會因為夾帶程式而不過 | !17 補登，多一張 MR | harness（移植指南：類別清單要附產生物） |
| G-16 | `harness-core` 前後端各複製一份：判決程式要在每個子專案的保護分支上，不能集中在根 repo。兩份目前 tree 相同，之後會漂移 | 沒有機制提醒；和 `harness-core` 拆成獨立 repo（用版本號引用）一起考慮 | harness |
| G-17 | 執行範例的測試（`*.ui-rules.spec.ts`）是 gate，建構者又不碰律法路徑，所以只能在修法 MR 裡寫；誰寫、何時寫，交接文件沒有說 | **已裁決**：`event-dashboard-web` 的 D-003 第 1 點照 quality-inspection（D-151、D-178 第 11 點）——修法（規則、範例、產生檔、手冊，並記下暫時執行器的紅燈）→ 建構寫執行器與程式（紅燈與修法記的相同、改完全綠、做弄壞實驗）→ 修法逐檔列為 `gate`。負責人 2026-12-19 確認 | 流程 |

教訓：移植 ui-rules 時沒有先讀 quality-inspection 的清冊與裁決，把執行器用萬用字元列為閘門（!16），!18 才改成 quality-inspection 的時序。**移植律法要讀來源的清冊與裁決的歷史，不只看現況的檔案**；現況看不出「何時列入」這種時序規則。移植指南要附「來源的哪些裁決決定了清冊的形狀」。

合併閘門的觀察（未結案）：負責人在 !18 看到 law-check 執行中、MR 的藍色按鈕可以按。實驗（!21）三種狀態下畫面都是「Merge blocked: Pipeline must succeed」、只有「Set to auto-merge」，API 是 `ci_still_running`／`ci_must_pass`；負責人暫時接受，再看到時當場截圖記時間。實驗過程中 !20（空提交）被合併進 `master`，沒有改檔案。**實驗要先設計好觀察時間與對照組，不要在受保護分支上做會被合併的實驗。**
