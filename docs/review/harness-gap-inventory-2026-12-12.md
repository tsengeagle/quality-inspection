# harness 缺口盤點的現況核對（2026-12-12）

來源：負責人 2026-12-12「同意把第二類逐項盤點」。對象是 `harness-gap-inventory-2026-12-07.md` 裡，2026-12-11～12 的工作（D-150～D-155、#394～#396）沒有直接處理的部分：第三節第 3、4、5 項，第四、六、七節。

本文件不是律法，也不是裁決。它只回答「12-07 列的每一項，現在還在不在」。

## 做法與限制

- 每一項都對 `main`（`575f0b86`，#395 合併後）重新查證：讀清冊、涵蓋清單、workflow、`package.json`、`build.gradle`，或搜尋原文。
- 「怎麼知道的」欄寫的是這次實際做的查證。只做搜尋、沒有讀內容的，會寫明。
- 沒有重新核對的項目集中列在最後一節，不混在表裡。
- 12-07 第三節第 1、2 項與第五節不在這次範圍：第 1 項（`spec-check`）現況沒變，見第一節；第 2 項已由 D-151、D-153、D-154、D-155 處理；第五節（執行器表達不了的）與 `not_covered` 的 `gap` 是同一題，等草稿 102 的 M-5。

## 一、總表

| 12-07 的項目 | 現況 | 筆數 |
|---|---|---|
| 已經補上 | 見第二節 | 8 |
| 還在，可以小動作補上 | 見第三節 | 6 |
| 還在，要先決定範圍 | 見第四節 | 前端、資料庫、偵測器三塊 |
| 還在，較遠 | 見第五節 | 可攜性 8 項 |

`spec-check`：負責人 2026-12-12 已列為必要檢查（讀 ruleset `14757824`：`check`、`law-check`、`law-selftest`、`frontend-check`、`spec-check`）。當天用 #398 驗證：`spec-check` 失敗時 `mergeable_state` 是 `blocked`。

## 二、已經補上的

| 12-07 寫的 | 現況 | 怎麼知道的 |
|---|---|---|
| 執行 `specs-ui` 範例的 `case-row-action-set.ui-rules.spec.ts` 不在清冊 | 在清冊（gate，D-151） | `law/manifest.txt` 第 102 列 |
| 每個讀取端點都要有權限測試，沒有偵測器 | `spec_lint` 要求每支查詢的每一條授權前置檢查都有拒絕的範例（D-152） | `12-escaped-defects.md` E-01 那一列已改寫；D-152 條文 |
| mutation testing 沒有 | 試跑過（草稿 102），腳本在 `scripts/mutation/`。不是閘門，沒有排程 | #395 |
| `law/coverage.txt` 檔頭「請求端仍列為暫准」 | 這句已經不在 | 搜尋 0 筆；檔頭現在寫請求端由走 HTTP 的範例涵蓋 |
| `spec-check.yml`「格式 v1」 | 現在寫「格式 v1 與 v2」 | 讀檔 |
| `law/README.md`「還沒有在 GitHub 上執行過」 | 這句已經不在 | 搜尋 0 筆 |
| `09-law-inventory.md`「前端沒有任何閘門」、`08-legislation-design.md` 三句、`07-github-settings.md` 的矛盾 | 三份都加了 2026-12-11 的補記，寫明已過期；`07` 並說明了 `spec-check` 不是必要檢查 | 讀檔 |
| `patterns/README.md`「D-098 尚未生效」、`12-escaped-defects.md` E-01／E-02／E-03／E-08 的狀態 | 都已改寫成已回應 | 讀檔 |

## 三、還在，可以小動作補上

| 項目 | 現況 | 怎麼知道的 | 補法 |
|---|---|---|---|
| `db/migration/` 不在清冊 | 還是不在。現在有 V1～V10（12-07 時是 V1～V8） | 清冊搜尋 `db/migration` 0 筆 | **不需要列入**（負責人 2026-12-12：migration 的角色等同於程式碼）。它是解法側的實作；寫錯要靠閘門發現（測試環境的 `ddl-auto: validate`、`DecimalColumnDeclarationTest`），不是靠簽章 |
| `application.yml`、`H2OracleCompatibleDialect` 不在清冊 | 還是不在。清冊只有 `src/test/resources/` 的四個檔 | 清冊搜尋 | `application.yml` 是程式的設定，不需要列入。`H2OracleCompatibleDialect` 在 `src/test/`，由已是閘門的 `application-test.yml` 指定，可以討論；這次沒有讀它的內容 |
| E2E 的檔案不在清冊 | 還是不在。清冊只有 `e2e/tsconfig.json`；`e2e/` 底下有 7 個 spec 檔，其中 3 個有 skip | 清冊搜尋；`find` 與搜尋 `skip`，沒有讀內容 | 要先決定 E2E 算不算律法 |
| `.github/CODEOWNERS` 第 1 行「需要負責人核准才能合併」 | 還在；第 2 行有但書（要勾選 code owner 審查才有強制力）。ruleset 的 `require_code_owner_review` 是 false | 讀檔；讀 ruleset | 修法 PR 改註解，或開啟那個設定 |
| `04-definition-of-enough.md` 第 32 行：驗收範例「還不能執行」 | 還在，沒有補記 | 讀檔 | 文件 PR |
| 前端的 `lint` 是 `echo` | 還是 | `package.json` 第 36 行 | 見第四節 |

12-07 說 E2E 有 9 個檔案，這次數到 7 個 spec 檔；差別可能是算法不同（當時含非 spec 的檔案），沒有追。

## 四、還在，要先決定範圍

### 4.1 前端

| 事實 | 怎麼知道的 |
|---|---|
| `specs-ui/` 只有 `case-list/rules.yaml` 一份，5 條規則 | `find`；數 `id:` |
| 涵蓋清單的前端列：1 列已立法、14 列暫准（守衛 3、路由 4、權限判斷 5、角色來源 2） | `law/coverage.txt` |
| 用到權限判斷、但不在涵蓋清單的檔案有 4 個：報表兩頁（`report-export-page`、`report-dashboard-page`）、抽選批次列表兩個檔（`batch-table`、`sampling-batch-list-page`） | 搜尋 `hasPermission`、`hasRole`、`canAccess`、`AccessControlService`，逐一比對清單；沒有讀內容。12-07 寫 5 個 |
| `spec_lint.py`、`law_check.py` 都不認得 `specs-ui/` | 搜尋 0 筆 |
| 前端有 12 個頁面元件、19 條路由 | `find *-page.component.ts`；搜尋路由檔的 `path:` |
| 前端閘門的弄壞實驗沒有做過 | 沒有找到紀錄 |

這是題目清單第 22 題，等負責人決定範圍與順序。

### 4.2 資料庫

| 事實 | 怎麼知道的 |
|---|---|
| `build.gradle` 沒有 Oracle 驅動或容器 | 搜尋 `oracle`、`testcontainers` 0 筆 |
| 對 Oracle 的驗證（`live-run.js`）最後一次是 2026-12-06，涵蓋到 D-122；不在任何 workflow | `git log`；workflow 搜尋 0 筆 |
| D-123 之後的裁決（到 D-155）沒有對 Oracle 重跑過 | 同上，由日期推得 |
| entity 的小數欄位與資料表一致 | 新增的：`DecimalColumnDeclarationTest`（#394）。它跑在 H2 上 |

### 4.3 沒有偵測器的事

| 事 | 現況 | 怎麼知道的 |
|---|---|---|
| 新增事件而沒有補 `detail` 的規則（D-145） | 還是沒有閘門 | `spec_lint.py` 搜尋 `action` 0 筆 |
| 在既有檔案加沒有規格的邏輯（D-127） | 沒變。草稿 102 的「只有單元測試殺得掉」是目前唯一看得到這種東西的方法，但不是閘門 | — |
| 改了行為、但沒有範例走到 | 接受的風險，沒變 | — |
| lint、格式、靜態分析、覆蓋率門檻、相依套件稽核 | 後端都沒有；前端 `lint` 是 `echo` | `build.gradle` 搜尋 `checkstyle`、`spotbugs`、`pmd`、`jacoco`、`spotless`、`dependencyCheck` 0 筆 |
| 正式環境的前端建置 | `package.json` 有 `build:production`，workflow 沒有跑 | workflow 搜尋 `production` 0 筆 |
| 照程式立法時有沒有對照權威文件（D-128） | 仍是給 AI 的指示，沒有偵測器 | — |
| 定期植入測試 | 做過一次（2026-12-05），沒有排程 | 沒有找到新的紀錄 |

## 五、還在，較遠

| 項目 | 現況 | 怎麼知道的 |
|---|---|---|
| GitLab CI | 沒有；清冊第 46 列仍預列 `.gitlab-ci.yml` | 清冊；repo 根目錄沒有這個檔 |
| `harness-core` 拆成獨立 repo | 沒有；`VERSION` 仍是 0.9.0 | 讀檔 |
| 第二位核准者、code owner 審查 | ruleset 的核准數是 0、`require_code_owner_review` 是 false | 讀 ruleset |
| `CODEOWNERS` 與清冊的一致性 | `CODEOWNERS` 19 列、清冊 59 列，沒有一致性檢查 | 數列數，沒有逐列比對 |
| 各 AI 工具的本機提醒 | 沒有 `.pre-commit-config.yaml`、沒有 `.kiro/` | `ls` |
| 模式語言列為律法 | `patterns/` 只有 `README.md` 與 `backend/` | `ls` |
| 簽章只有 SSH；第 7 期的工作流程；`reporting` 搬進 `application`（D-048） | 沒有重新核對，沿用 12-07 | — |

## 六、建議的順序

依「花的工夫少、補的洞大」：

| 順序 | 做什麼 | 要誰做 | 大小 |
|---|---|---|---|
| 1 | `spec-check` 列為必要檢查 | 負責人 2026-12-12 已設定 | 完成 |
| 2 | `H2OracleCompatibleDialect` 列進清冊 | D-157（#399，2026-12-12 合併） | 完成 |
| 2a | `CODEOWNERS` 第 1 行的註解 | 一張修法 PR | 很小 |
| 3 | `04-definition-of-enough.md` 第 32 行 | 文件 PR | 很小 |
| 4 | 對 Oracle 重跑 `live-run.js`（D-123～D-155） | 要有 Oracle 的環境，雲端容器做不到。另見題目清單第 27 題（D-157 第 2 點：只在真的 Oracle 上驗證 schema） | 中 |
| 5 | CI 加跑 `build:production` | 修法 PR（workflow 是律法路徑） | 小 |
| 6 | 前端的範圍與順序（題目清單第 22 題） | 負責人先決定 | 大 |
| 7 | 後端的靜態分析、相依套件稽核 | 立題 | 中 |

第 4 項值得注意：V9、V10 兩支 migration 與 D-147、D-149 的欄位變更都是 12-06 之後才有的，目前只在 H2 上驗證過。

`H2OracleCompatibleDialect`（2026-12-12 讀過內容）：它在 `src/test/`，由已是閘門的 `application-test.yml` 指定。它覆寫 `equivalentTypes`，決定 `ddl-auto: validate` 比對欄位型別時哪些型別算相同；目前只放寬數字家族。把它改成一律回傳相同，entity 與資料表的型別不符就不會再被擋下，而且不需要動任何律法路徑。所以它符合清冊「改弱它，紅燈就會消失」的條件。負責人 2026-12-12 裁決只列這一個檔案（D-157）；同目錄的 `OracleSchemaMigrationTest`、`DecimalColumnDeclarationTest` 不列。

另外記一個偵測器的缺口（不是立法的問題）：已經發布的 migration 被修改，測試不會發現，因為測試每次都從空的 H2 建起。正式環境有 Flyway 的 checksum 擋。還沒上線前優先度很低。

## 七、這次沒有重新核對的

- `03-harness-plan.md` 第三節的義務對照表是否仍停在 2026-11-27（只看到檔內有「歷史快照，不再更新」的標示，沒有確認是不是指那張表）。
- 12-07 第八節：規格的 `deferred_behaviors` 大約 25 項。D-150 又登記了九項，現在的總數沒有重數。
- D-135、D-136、D-138、D-139、D-140 的前端部分「只有前端單元測試守」。
- 偵測成本分級（P7）、「改了不相干的測試」的偵測（P5）。
- 簽章方案、第 7 期、D-048 的搬遷。
