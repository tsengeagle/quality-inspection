# 需求書、契約文件對問題側規格的逐條對照（2026-12-10）

> 唯讀查證，沒有改任何律法、程式或文件。`main` = `80cb82a`（#368 之後）。
> 本文件不是律法，也不是裁決；列出的每一項都還沒有人決定要不要處理。
> 接在 `ddd-spec-reconciliation-2026-12-07.md` 之後：那份對照的是 `docs/02-ddd/`，`docs/03-contracts/` 與需求書不在它的範圍。

## 一、結論

- 規格的 313 條規則，沒有一條直接引用需求書 `0_品質審查系統規格草案.md`；146 個裁決也沒有以章節引用需求書。規格能追到裁決與設計文件，追不到需求書。這次是第一次反過來從需求書逐條找規格。
- **需求書：沒有找到「規格與需求書相反、又沒有裁決」的硬矛盾。** 需求書約 255 條規範性陳述，約 220 條已涵蓋或延後登記；落差集中在「沒有規格、也沒有延後登記」的 9 項（第三節 3.1）。
- **`api-spec.md` 過時的地方很多**，大部分有裁決可以解釋。沒有裁決解釋、會誤導讀者的有 3 處授權與可見性的寫法（第三節 3.2）。
- **`persistence-model.md` 大部分停在 D-045（導入 Flyway）之前**。對照實際的 migration V1～V8，找到 2 處會影響資料的落差（第三節 3.3）。
- 規格本身有 6 處內部不一致或與程式不一致，其中 1 處是 HTTP 契約與程式不合、目前沒有測試打到（第三節 3.4）。
- 裁決之間有 1 處互相矛盾：D-094 第 1 點與 D-050 第 2 點（第三節 3.5）。

## 二、做法與限制

五個唯讀的查證工作平行進行，各讀一部分文件，逐條到 `specs/`、`decision-log.md`、後端程式找對應，分成：已涵蓋、延後登記、裁決改變（文件過時）、不一致（沒有裁決解釋）、規格沒有、不屬於問題側。回報之後，第三節標「已核對」的項目由主 session 對照原文與程式再查一次。

| 範圍 | 條數（約） | 已涵蓋 | 延後登記 | 裁決改變 | 不一致 | 規格沒有 | 不屬於問題側 |
|---|---|---|---|---|---|---|---|
| 需求書 §1～§7、§10、§11、§13、生命週期基線、glossary 的規則 | 123 | 84 | 25 | 6 | 0 | 3 | 5 |
| 需求書 §8 功能需求 | 68 | 39 | 21 | 2 | 0 | 5 | 1 |
| 需求書 §9 資料需求 | 64 | 39 | 15 | 3 | 3 | 4 | 0 |
| `api-spec.md` §1～§9 | 29 節 | 一致 11 節 | — | 13 項 | 11 項（含規格內部 2 項） | — | — |
| `api-spec.md` §10～檔尾 | 34 節 | 一致 19 節 | — | 12 項 | 7 項 | — | — |
| `persistence-model.md` | — | 89 | 19 | 22 | 2 | 10 | 24 |

需求書 §8 與 §12 有重疊（§12.3 就是 §8.2），表中不重複計。§12 驗收條件 33 條的逐條結果在第五節。

限制：

- 「件數」是各查證工作自己切分的約數，只供比例參考。
- 「已涵蓋」只確認有規則說同一件事，沒有逐條確認那條規則有範例；`examples.yaml` 只核對了 `not_covered`。
- `decision-log.md` 用關鍵字搜尋加上讀命中的裁決，沒有通讀；「沒有裁決」是搜尋的結果，可能有漏。
- 沒有執行任何測試。程式只讀了與落差有關的檔案。
- 需求書 §8、§12 有幾條（每次抽選數量、審查週期）的歸類，查證工作自己標為中等把握。

## 三、要負責人看的

### 3.1 需求書有、規格沒有，也沒有延後登記

| # | 需求書 | 原文 | 規格 | 程式 | 核對 |
|---|---|---|---|---|---|
| 1 | §8.2（155～156 行）、§12.3（374～375 行）、§6 第 11 點 | 病歷來源要同時支援「由既有系統同步查詢」與「批次匯入」 | 只有埠 `CandidateSource.queryCandidates`（`sampling-batch/model.yaml` 46～50 行），沒有兩種模式，延後清單沒有。題目清單第 1 題「母體來源的介接」只列失敗、重跑、比例與排除 | 只有 `CandidateSourcePort` 與替身 `StubCandidateSourceAdapter`；匯入搜尋不到 | 已核對（搜尋） |
| 2 | §8.1（140 行）、§9.3（254 行）、§12.1（356 行） | 審查週期，保留配置彈性 | 沒有屬性、沒有規則，不在 `deferred_attributes`（8 項 policy 裡沒有週期） | 搜尋不到 | 已核對 |
| 3 | §7.3 第 1 點（111 行）、§7.4 第 2 點（119 行） | 「**系統**或院方管理者將抽中案件分派給審查醫師」「**系統**將案件指派給複審醫師」 | 只有 `HOSPITAL_MANAGER` 手動分派、改派（RC-ASG、RC-ARR、RC-RAS、RC-RRR）。沒有自動分派的規則或延後登記；`reviewerPoolPolicy` 延後的是醫師群設定 | 搜尋不到 | 已核對：`docs/`、`specs/`、程式都搜尋不到「自動分派」 |
| 4 | §8.3（161 行） | 抽選條件包含病歷類型 | 專案有 `medicalRecordTypes`，但沒有規則說母體依它篩選 | `ExecuteSamplingUseCase.java` 85～86 行把類型傳給埠；替身只拿來標記，沒有篩選 | 沒有核對 |
| 5 | §9.2（243～245 行） | 科別主檔：代碼、名稱、啟用狀態 | 沒有；用到科別的地方（`excludedDepartments`、案件的 `departmentId`）都延後，主檔本身沒有登記 | 搜尋不到 | 沒有核對 |
| 6 | §9.1（238～240 行） | 院區主檔：代碼、名稱、啟用狀態 | `hospitalId` 標為 `external: true`，依據只有 `review-project/model.yaml` 30 行的註解與 domain-model §5.1，沒有裁決 | 沒有院區資料表 | 沒有核對。業務上多半是刻意的，但需求書的權威高於 DDD，缺一個裁決 |
| 7 | §5.1（46～47 行） | 系統管理員維護共用參數與主檔；管理院區、帳號、角色與權限 | 沒有對應的 use case | 沒有對應的 controller | 沒有核對。可能應判為外部系統負責、不屬於問題側，要負責人確認 |
| 8 | §6 第 2 點（74 行） | 同一院區可建立多個審查專案 | 沒有規則允許也沒有規則禁止；範例沒有同院區兩個專案 | 允許（`CreateReviewProjectUseCase.java` 49 行不檢查重複） | 沒有核對。補一個範例即可 |
| 9 | §5.4（65 行）、§9.5 | 複審醫師輸入「結論」；案件有「最終結論」 | D-084 第 9 點移除 `finalConclusion`（RC-INV-06） | 已移除（V7） | 已核對：D-084 的理由是「沒有被寫入的欄位」，沒有處理需求書要不要結論。要負責人確認是有意不做 |

### 3.2 `api-spec.md`：沒有裁決解釋的授權與可見性寫法

| # | 位置 | 原文 | 規格與程式 | 核對 |
|---|---|---|---|---|
| 1 | §13.2 修訂歷程，1773 行 | 「同時持有 `HOSPITAL_MANAGER` 或 `AUDITOR` 的人不受這條限制」 | RC-RVH-01：多角色一律 `ACCESS_DENIED`，只有剛好是 `REVIEWER` 加 `REREVIEWER` 例外（D-094 第 7 點）。`ReviewReadAccessPolicy.java` 59～64 行同規格。文件的寫法看起來是從 §14.1（D-142）照抄 | 已核對 |
| 2 | §13.2，1773 行 | 同一句後面接著「。。每一筆只有 `submissionId`…」 | 這是 `SYSTEM_ADMIN` 的白名單（RC-VIS-05），黏在醫師的規則底下，讀起來像醫師也只拿到這些欄位 | 已核對 |
| 3 | §16.2，2023～2051 行 | 「完整明細」適用於「合法範圍內的 `REVIEWER` / `REREVIEWER`」 | 複審醫師拿到的是盲審投影（D-033、D-084，RC-DTV-03） | 沒有核對 |

E-13 就是這一類：照文件或程式立法時，文件的授權寫法與規格不同。第 1 項目前規格與程式都是對的，風險在之後有人照文件改。

### 3.3 `persistence-model.md` 與 migration：會影響資料的落差

| # | 事項 | 規格 | migration | 核對 |
|---|---|---|---|---|
| 1 | 評分題目的 `weight` 精度 | `decimal(4)`（`score-sheet/model.yaml` 98 行，依據就是 persistence-model §5.7 的四位小數） | `V1` 161 行 `number(19,2)`。四位小數的權重寫入時會被捨到兩位 | **已實測**：存 `0.1234`、讀回 `0.12`。記為漏網 E-14 |
| 2 | 評語與原因的長度 | 規格沒有長度限制；persistence-model §5.14 寫 `text` | `V1` 89 行 `comment_text varchar2(255 char)`；`cancel_reason`、`return_reason`（57、73 行）同樣 255。超過會寫入失敗 | 已核對欄位定義，沒有實測 |
| 3 | 章節的業務鍵唯一 | SS-INV-05（domain 檢查） | `V1` 142～150 行沒有唯一約束；persistence-model §5.6 與 D-016 都說要保留 | 已核對 |

另外有三件規格沒有規則、程式有做的（只靠建構者的測試守）：案件 `created_at` 建立後不得修改（D-057）、複審指派歷史只能新增與「歷史完整」旗標不得事後改成完整（D-055）、案件的 `cancel_reason`、`return_reason` 會寫進案件但規格不是屬性。

### 3.4 規格內部，或規格與程式不一致

| # | 事項 | 落差 | 核對 |
|---|---|---|---|
| 1 | `GET /sampling-batches/{batchId}` 以 `SYSTEM_ADMIN` 讀取 | `sampling-batch/http.yaml` 114 行把 `selectedCases` 寫成必填清單，沒有 `SYSTEM_ADMIN` 的形狀；程式依 SB-DET-02 回 `selectedCases: null`（`SamplingBatchDetailView.withoutSelectedCases()`）。`SamplingControllerApiTest` 沒有以 `SYSTEM_ADMIN` 打這支端點，所以觀察式比對器沒有看到 | **已實測**：契約比對報告記為「[擋] … `$.data.selectedCases`：不可為 null」。記為漏網 E-15 |
| 2 | `GetReviewProject` 的輸出 | `review-project/usecases.yaml` 294～306 行（依 D-043）有 `medicalRecordTypes`、`qualityThreshold`、`initialReviewWeight`、`rereviewWeight`；`http.yaml` 與程式都沒有 | 沒有核對 |
| 3 | `GetSamplingExecuteContext` 的 `scoreSheetId` | 規格沒寫值是什麼；程式放的是評分表**版本** id（`GetSamplingExecuteContextUseCase.java` 51 行）；api-spec 範例像評分表 id | 沒有核對 |
| 4 | `StartRereview` 的輸出 | `usecases.yaml` 676～678 行有 `submissionId`；`http.yaml` 與程式是 `data: null` | 沒有核對 |
| 5 | `GetRevisionHistory` 的輸出欄位名 | `usecases.yaml` 叫 `entries`；`http.yaml` 與程式叫 `submissions` | 沒有核對 |
| 6 | `ListCaseAssignmentCandidates` 的輸出 | `usecases.yaml` 是 `candidates`；`http.yaml` 是直接的陣列 | 沒有核對 |

第 2、4、5、6 項是 use case 層與 HTTP 層各寫一份輸出、沒有機制要求兩者一致。

### 3.5 裁決之間的矛盾

D-094 第 1 點在說明「行為已由既有規則涵蓋」時寫「一個專案只有一份評分表，只有 `DRAFT` 的專案能建立評分表」。D-050 第 2 點寫「不檢查專案狀態；同一專案可以有多份評分表」。規格（SS-CRT-01、02）與程式（`CreateScoreSheetDraftUseCase` 只檢查角色與院區）都照 D-050。已核對兩段原文。

## 四、文件過時、有裁決可以解釋的（清理候選）

### 4.1 `api-spec.md`

| 位置 | 過時內容 | 依據 |
|---|---|---|
| §1，14～21 行 | 權威順序把需求書排第一，沒有提 `specs/` | CLAUDE.md 的權威順序；D-061 |
| §3.5，88～104 行 | 成功外殼 `meta: {}`、失敗外殼帶 `details` | `http-common.yaml` 15～27 行；`ApiResponse.java` |
| §4.1，147～150 行；§5.2，228～231 行 | `FORBIDDEN`、`NOT_FOUND`、`UNPROCESSABLE_ENTITY` 是通用錯誤碼 | 規格用 `ROLE_DENIED`、`HOSPITAL_SCOPE_MISMATCH`、`ACCESS_DENIED` 與各資源的 `*_NOT_FOUND`。沒有明文廢止的裁決 |
| §4.2，180～181 行 | `CASE_ALREADY_CLOSED`、`CASE_ALREADY_CANCELLED` 是錯誤碼 | D-053、D-054（`CASE_TERMINAL`）；D-118（現在是 `blockedReason` 的值） |
| 各端點錯誤表 | 沒有 `ROLE_DENIED`、`HOSPITAL_SCOPE_MISMATCH`、`BAD_REQUEST` | D-023、D-024、D-042、D-088、D-089 |
| §5.1、§5.2 | `SYSTEM_ADMIN` 僅 metadata；院區檢查只寫兩種資源；`AUDITOR` 授權院區 | D-042、D-047、D-050 第 7 點、D-137、D-143 第 5 點 |
| §6.1，241 行 | 資源 `project-versions` | D-094 第 1 點 |
| §7.1 | 請求帶 `hospitalId`、6 個 policy、`qualityThreshold: 80`；缺權重 | D-040、D-046、D-047；policy 是 `deferred_attributes` |
| §7.2、§7.8、§8.4、§11.1、§12.1、§12.2 | 沒寫請求、回應或錯誤 | 規格與 `http.yaml` 已有 |
| §9.3 錯誤表 | 少 `DUPLICATE_SELECTED_CASE_IN_BATCH` | D-086 第 5 點 |
| §10.2、§13.1 | 沒寫草稿只有作者讀得到、別人草稿的分數是 null | D-122 |
| §10.9、§10.10 | 初審沒有固定時的錯誤碼 | RC-CWR-02、RC-SND-02 |
| §10.2.1、§12.3、§19、DD-03、D-036、D-037 各節 | 「還沒有建構」「unknown」「尚未實作」 | D-054、D-088、D-101、D-144 |
| §11.2、§11.4 | 請求有 `attachments` | D-085 第 12 點延後；DTO 收了但不往下傳 |
| §13.2，1779～1803 行 | 回應 `data` 是陣列 | `http.yaml` 325～341 行 `{caseId, submissions}` |
| §16.1 | metadata 範本有 `projectId`、`submittedAt` | D-094 第 9 點、D-100 |
| §18，2085～2097 行 | 殘留的對話文字（「如果你要，我下一則直接幫你做 Persistence Model v1」） | 編輯殘留 |

### 4.2 `persistence-model.md`

| 位置 | 過時內容 | 依據 |
|---|---|---|
| §5.1、§5.2、§7、§8 | 專案與版本分兩張表、`current_version_id`、版本唯一約束 | D-094 第 1 點；DB 是單表（V1 33～46 行） |
| §5.2 | `quality_threshold decimal(10,2)`；缺權重 | D-020、D-046、D-136 |
| §5.5、§8.4 | `score_sheet_version` 表 | D-050 第 1 點、D-094 |
| §5.12 | `rereview_required`、`final_conclusion`、`rule_snapshot_checksum`、案件存 `project_version_id` | D-084 第 9 點（V7）、D-094 第 3 點 |
| §5.14、§5.16、§8.5 | 提交保存評分表 snapshot | D-094 第 2 點。與 D-011「保存快照」的字面有張力，D-011 沒有正式修訂 |
| §6.1 | 稽核表的欄位 | D-092、D-098、D-134、D-144 |
| §16、DD-03、D-034、D-037、IMP-02A 各節 | 「尚未實作」「UNKNOWN」、悲觀鎖 | D-045、D-053、D-054；V2、V4 |
| 全文 | 沒有 `source_case_key`、`version`、`initial_fixed_*`、`rereviewer_history_complete`、`rereviewer_assignment_history`、`initial_review_reader`、`his_staff_directory` | V1～V5 |

文件有、DB 沒有的表 15 張（hospital、department、system_user、各種 snapshot、answer、attachment、outbox 等）。作答與附件在 DB 是 JSON CLOB，不是獨立的表；這一點沒有找到明確的裁決。

### 4.3 需求書

| 位置 | 過時內容 | 依據 |
|---|---|---|
| §11.4 第 3 點 | 避免重複抽選 | D-007：只在同一批次內排重 |
| 生命週期驗收基線（427 行） | 「不新增結案條件、aggregate、API、DB 設計」 | D-053、D-054 後來新增了固定與結案的 API 與欄位 |
| 生命週期驗收基線（425 行）、DD-03（431 行） | 初審固定的技術表示是 UNKNOWN | D-054 |
| §8.6、§9.3 | 評分與專案的版本控管 | D-094 第 1、2 點：發布後不再改版 |
| §14 | 建議的下一步（資料表設計、權限矩陣、API 規格…） | 都已經做了 |

需求書的檔名仍是「規格草案」，但 CLAUDE.md 把它列為權威順序第 2。

## 五、需求書 §12 驗收條件逐條

33 條：已涵蓋 18、延後 12、規格沒有 3。

| 條目 | 結果 | 對應 |
|---|---|---|
| 12.1 建立審查專案主檔 | 已涵蓋 | RP-CRT-01～04、S1～S5 |
| 12.1 適用病歷類型 | 已涵蓋 | `medicalRecordTypes`、RP-CRT-02、04 |
| 12.1 審查對象 | 延後 | `reviewTargetPolicy` |
| 12.1 日期條件 | 延後 | `dateCriteriaPolicy` |
| 12.1 審查週期 | **規格沒有** | 3.1 第 2 項 |
| 12.1 每次抽選數量 | 延後（把握中） | 只能歸到 `samplingPolicy` 與 D-086 第 6 點的「比例」 |
| 12.1 抽樣方式 | 延後 | `samplingPolicy`；D-086 第 6 點 |
| 12.1 分層依據 | 延後 | `stratificationPolicy` |
| 12.1 排除科別（多選） | 延後 | `excludedDepartments`；科別主檔見 3.1 第 5 項 |
| 12.1 評分項目與分數，不同專案不同 | 已涵蓋 | SS-CRT、SS-UPD、SS-PUB、RP-BND、RP-PUB-02 |
| 12.1 審查醫師群 | 延後 | `reviewerPoolPolicy` |
| 12.1 複審規則 | 延後 | `rereviewPolicy`；品質線與權重已涵蓋（RP-PUB-03、04，RP-INV-02） |
| 12.2 手動抽選 | 已涵蓋 | SB-EXE-S1、S9 |
| 12.2 排程抽選 | 延後 | D-086 第 7 點 |
| 12.2 比例與分層抽選 | 延後 | D-086 第 6 點；現況母體每一筆都選中（SB-EXE-S8） |
| 12.2 分層依科別、病歷類型、醫師 | 延後 | 同上 |
| 12.2 記錄母體、符合、排除、抽中數量 | 已涵蓋 | SB-EXE-S4、S5、S8，SB-INV-01；排除數固定是 0 |
| 12.2 回查抽選依據 | 部分涵蓋 | SB-DET-03、SB-INV-04 只有版本號；完整快照延後（D-011、D-086 第 8 點） |
| 12.3 同步查詢病歷 | **規格沒有** | 3.1 第 1 項 |
| 12.3 批次匯入病歷 | **規格沒有** | 3.1 第 1 項 |
| 12.4 查看待審案件 | 已涵蓋 | RC-LST-06、07、10 |
| 12.4 保存評分草稿 | 已涵蓋 | RC-DRF、RC-RDR |
| 12.4 送出評分結果 | 已涵蓋 | RC-SUB、RC-SRR |
| 12.4 依專案規則計算 | 已涵蓋 | RC-INV-07、08，RS-INV-06 |
| 12.4 不同專案不同評分設定 | 已涵蓋 | 同 12.1 |
| 12.5 固定後超過品質線進複審 | 已涵蓋 | RC-T-04、05，RC-FIX-S1、S2，RC-SND-02 |
| 12.5 指派複審醫師 | 已涵蓋 | RC-ARR、RC-RRR |
| 12.5 加權最終分數；提交不等於結案 | 已涵蓋 | RC-INV-03、RP-INV-02、RC-T-08、09，RC-CLR |
| 12.5 初審與複審紀錄可追溯 | 已涵蓋 | RS-INV-02、04，RC-RVH、RC-LCY、RC-AUD |
| 12.6 查詢批次、待審、已完成、複審案件 | 已涵蓋 | SB-LST、RC-LST |
| 12.6 完成率、逾期率、複審率 | 已涵蓋 | RC-DSH-07～09（D-095） |
| 12.6 評分分布 | 延後 | D-143 第 2 點 |
| 12.6 匯出統計報表 | 已涵蓋 | RC-RPT-01～15；只有一種報表 |

延後的 12 條幾乎都等母體來源的介接（題目清單第 1 題）與專案的 8 個 policy 屬性。

## 六、對 harness 的意思

- 規格的 `source` 只檢查引用的裁決存在（`spec_lint`），不要求追到需求書。需求書的條目沒有編號，也沒有辦法機械地追。
- 延後登記（`deferred_attributes`、`deferred_behaviors`）是讓「沒做」可見的唯一機制；3.1 的 9 項是連這一層都沒有的。
- use case 層與 HTTP 層的輸出各寫一份，沒有一致性檢查（3.4 第 2、4、5、6 項）。
- 觀察式的 HTTP 契約只看得到測試打過的角色與情境；`SYSTEM_ADMIN` 的白名單（D-137）在 use case 層有範例，HTTP 層沒有逐支打到（3.4 第 1 項）。
- migration 不在律法清冊，與規格的型別與約束沒有比對（3.3）。
