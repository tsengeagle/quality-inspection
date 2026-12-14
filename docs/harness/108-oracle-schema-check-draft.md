# 草稿 108：在真的 Oracle 上驗證 schema（題目清單第 27 題）

狀態：**已裁決**（負責人 2026-12-14：O-1～O-6 都照建議，D-165）。本文件不是律法。

來源：D-157 第 2 點（負責人傾向 E1：只把「migration 建得出資料表、entity 與資料表對得上」放到真的 Oracle 上跑）；題目清單第 27 題要先確認的三件事：CI 拉不拉得到映像、映像的授權與來源、執行時間。

## 一、現況

- 正式環境：Oracle 19c 以上（D-045，`.ai/project-context.yaml`）。Flyway 8.5.13（Spring Boot 2.7.18 的 BOM）。
- 自動測試只對 H2 的 Oracle 相容模式：`OracleSchemaMigrationTest`（8 個測試：migration 套用、Hibernate `validate`、表名與欄名不是 Oracle 保留字、CLOB／布林／集合／identity／分頁的來回寫讀）、`DecimalColumnDeclarationTest`。兩支都在 `@DataJpaTest(properties = …)` 裡**寫死** H2 的連線字串與 `H2OracleCompatibleDialect`。
- 專案沒有 Oracle 的 JDBC 驅動（`build.gradle` 只有 `h2`）。
- 對 Oracle 的人工驗證：2026-12-06 用本機容器 `gvenzl/oracle-free:23-slim-faststart` 跑 `live-run.js`，當時 V1～V8；V9、V10 沒有在 Oracle 上跑過。
- CI：`backend-check` 的 `check` 跑在 `ubuntu-latest`，`check-windows` 跑在 `windows-latest`（Windows 的 runner 不能跑 Linux 容器）。`.github/workflows/` 與 `build.gradle` 都是 `gate`。

## 二、實測（2026-12-14，`main` = `de4d286a`，Windows、Docker Desktop、JDK 17）

暫時加 `ojdbc11` 驅動、用本機已有的映像 `gvenzl/oracle-free:latest`（Oracle Database 23 Free）；做完已還原 `build.gradle`、刪掉容器。

| 項目 | 結果 |
|---|---|
| 容器啟動到可以連線 | 約 35 秒（映像已在本機；映像 2.72 GB，`slim-faststart` 較小） |
| 後端以 `ddl-auto: validate`、真的 `Oracle12cDialect` 連上空的 schema | Flyway 套用 **V1～V10 全部成功**（5.2 秒）；Hibernate 驗證通過；啟動 11.8 秒 |
| Flyway 的警告 | 「Oracle 23.0 比這版 Flyway 新、沒有測過，支援到 19.0」（不影響執行） |
| 把現有的 `OracleSchemaMigrationTest` 用環境變數指向 Oracle | 8 個都在載入時失敗：測試類別寫死的 H2 連線字串蓋過環境變數（`OracleDriver claims to not accept jdbcUrl, jdbc:h2:…`）。保留字的檢查也查 H2 的 `information_schema` 與 `PUBLIC` schema，Oracle 沒有 |

所以：**V9、V10 在 Oracle 23 Free 上建得出來，entity 與資料表對得上**（這一次）；現有的測試不能直接換資料庫，要另寫或改寫。

## 三、要裁決的事

### O-1　用哪一個 Oracle

| 選項 | 內容 |
|---|---|
| **A（建議）** | `gvenzl/oracle-free:23-slim-faststart`（Oracle Database 23 Free），固定標籤。實測過；23 是 19c 之後的長期支援版本 |
| B | `gvenzl/oracle-xe:21-slim-faststart`（21c XE）：版本號較接近 19c，但 21c 是創新版本，不是長期支援 |
| C | 19c：我知道的範圍內沒有可以自由取得、放進公開 CI 的 19c 映像（Oracle 自己的 registry 要登入並接受授權）。**沒有查證**，負責人或院內 DBA 確認 |

不論選哪一個，都不是正式環境的版本：「院內 19c 上實際執行 migration」仍然要靠部署前的人工步驟（D-045 原本的說法不變）。授權：Oracle Free／XE 映像以 Oracle 的免費使用條款散布，`gvenzl` 是社群維護的映像（Oracle 員工維護，非官方產品）。**授權是否適合本專案的 CI，請負責人確認**；我沒有讀條款全文。

### O-2　資料庫怎麼提供給測試

| 選項 | 內容 |
|---|---|
| **A（建議）** | GitHub Actions 的 `services:` 容器 + 環境變數（例如 `QI_ORACLE_URL`）。測試只在環境變數存在時執行。不用新的相依；本機要跑時自己啟動容器（README 寫一行指令） |
| B | Testcontainers：測試自己啟動容器，本機與 CI 同一套。要加 Testcontainers 的相依（Spring Boot 2.7 的 BOM 沒有管它的版本） |

A 的風險是「沒有設定環境變數就靜悄悄跳過」。對策照 `gate tests ran` 的作法：Oracle 那個工作最後檢查測試結果檔存在、而且沒有被跳過。

### O-3　跑什麼

| 選項 | 內容 |
|---|---|
| **A（建議）** | 新寫一支 `OracleDatabaseSchemaTest`：(1) Flyway 從空的 schema 套用全部 migration；(2) Hibernate 用正式的 `Oracle12cDialect` 做 `validate`（**不經過** `H2OracleCompatibleDialect` 的寬鬆比對）；(3) 表名、欄名讀 Oracle 的資料字典（`USER_TAB_COLUMNS`）與 `V$RESERVED_WORDS`；(4) 現有的 4 個來回寫讀與分頁抽成共用的抽象類別，H2 與 Oracle 各跑一次 |
| B | 只做 (1)(2)：最小，正是 E1 的字面範圍 |
| C | 把整套測試都跑在 Oracle（D-157 已經沒有選） |

建議 A 的理由：(2) 補的正是 D-157 第 1 點講的漏洞（方言的寬鬆比對改弱了，H2 上照樣通過）；(4) 的 CLOB、布林、identity 是 H2 最可能和 Oracle 不一樣的地方。抽共用類別會動 `OracleSchemaMigrationTest`，行為不變。

### O-4　什麼時候跑、擋不擋

| 選項 | 內容 |
|---|---|
| **A（建議）** | `backend-check` 加一個工作 `oracle-schema`（只在 ubuntu），每個 PR 都跑、不設路徑篩選（理由同檔頭註解）；設為必要檢查 |
| B | 同 A，但先觀察兩週不設必要，再決定 |
| C | 只在 `db/migration/` 或 entity 有改的 PR 跑 |

時間的估計：拉映像（`slim-faststart` 約 1 GB 上下，沒有實測 CI 上的時間）＋啟動約 30～60 秒＋測試十幾秒。**CI 上的實際時間要等建構 PR 才知道**；超過預期再回來改成 B 或 C。

### O-5　驅動放在哪裡

| 選項 | 內容 |
|---|---|
| **A（建議）** | `testRuntimeOnly 'com.oracle.database.jdbc:ojdbc11'`：只給測試。正式部署的驅動由誰提供（題目清單第 27 題已經寫了「沒有查」）不在這一題 |
| B | `runtimeOnly`：正式程式也帶驅動。牽涉部署，不建議在這一題決定 |

### O-6　律法清冊

| 選項 | 內容 |
|---|---|
| **A（建議）** | 新的測試類別與共用的抽象類別**列為 `gate`**：它讀資料字典，不列資料表，新增資料表不用改它（和 D-157 不列 `OracleSchemaMigrationTest` 的理由不同）。`.github/workflows/`、`build.gradle` 本來就是 `gate` |
| B | 不列：照 D-157 對 `OracleSchemaMigrationTest` 的處理 |

## 四、做法（裁決之後）

1. 修法 PR：D-165（O-1～O-6）；`backend-check.yml` 的新工作、`build.gradle` 的驅動、清冊（O-6 選 A 時）都在律法路徑，所以這三樣放在修法 PR。
2. 建構 PR：新的測試類別、抽共用類別；弄壞實驗：(a) 一支 migration 用 Oracle 的保留字當欄名、(b) entity 的欄位型別和資料表不符（H2 因為寬鬆比對通過的那種），確認 Oracle 的工作變紅、H2 的工作照樣綠。
3. `e2e-live-backend-run-2026-12-04.md` 的「守不到的」、D-045 的說明補一句：自動測試多了 Oracle 23 Free（或 O-1 選的版本）。

## 五、守不到的

- 正式的 19c（O-1）；院內的字元集、表空間、權限設定。
- 正式部署的驅動與連線設定。
- 只驗 schema 與少數寫讀，業務行為仍然只在 H2 上測。
