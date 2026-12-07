# 草稿 91：三個讀取出口的授權（案件生命週期、稽核軌跡、修訂歷程）

狀態：**已裁決（D-142，2026-12-07）**。負責人對 Z-1～Z-9 全部照建議裁決（Z-2、Z-3 選 A）。本文件不是律法。

來源：`docs/review/ddd-spec-reconciliation-2026-12-07.md` 第三節第 1～3 項（程式有做、spec 沒有規則），加上同一支 use case 的第 15 項（非本案的醫師能不能讀案件生命週期）。負責人 2026-12-07 同意先處理前三項；題目清單第 23 題。

## 查到的事實（2026-12-07，`main` = `67f9e81`）

三支 use case 的程式在 `law/coverage.txt` 都是 `legislated`（`application/audit/` 自 D-071；`GetRevisionHistoryUseCase`、`ReviewReadAccessPolicy` 現在也是）。

實測的做法：在 `specs/review-case/examples.yaml` 暫時加 9 個範例，執行 `./gradlew test --tests "*AcceptanceExamplesTest*"`（621 個測試），讀每個範例的結果，然後還原，沒有提交。準備步驟都是 `case_in_CLOSED`（H-01 的案件，初審 u-r1、複審 u-rr1，初審總分 20）。

| # | 情境 | 程式現在的行為（實測） | spec 現在怎麼寫 | 當時是否已立法 |
|---|---|---|---|---|
| F-1 | 別院的 `HOSPITAL_MANAGER` 讀案件生命週期 | `REJECTED HOSPITAL_SCOPE_MISMATCH` | `GetCaseLifecycle` 的 guards 只有 `RC-G-01`，沒有 `RC-G-03`；沒有跨院的範例 | 已立法。程式是對的，律法漏寫，不是缺陷 |
| F-2 | 讀一個不存在的 `caseId` 的生命週期 | `SUCCESS`，空清單 | guards 沒有 `RC-G-02`；D-071 把它列為「不在本裁決」 | 已立法。沒有規則，是否算缺陷看 Z-2 |
| F-3 | **本院、與本案無關的 `REVIEWER`（u-r2）讀結案案件的生命週期** | `SUCCESS`，而且 `INITIAL_REVIEW_COMPLETED` 的 `detail` 是 `{"projectId":…,"submissionId":…,"reviewerId":"u-r1","totalScore":20,"qualityThreshold":5}` | `RC-LCY-03` 允許（`RC-LCY-01`、`02` 都不成立時 detail 照常）；沒有「本案醫師」的檢查 | 已立法。與權威文件不一致（見下），記為 E-13 |
| F-3b | 本院、與本案無關的 `REREVIEWER`（u-rr2）讀生命週期 | `SUCCESS`（`RC-LCY-01`：沒有任何 detail） | 同上 | 同 F-3 |
| F-4 | 別院的 `HOSPITAL_MANAGER` 用 `aggregateId` 查這個案件的稽核軌跡 | `SUCCESS`，`totalElements = 0` | `ListAuditTrails` 的 `RC-AUD-01`～`05` 沒有院區規則 | 已立法。程式是對的，律法漏寫 |
| F-4b | 本院的 `HOSPITAL_MANAGER` 查稽核軌跡，輸入 `hospitalId: H-02` | `SUCCESS`，`totalElements = 9`：輸入的院區不採用，也不拒絕 | 同上 | 同 F-4 |
| F-4c | `SYSTEM_ADMIN` 查稽核軌跡，輸入 `hospitalId: H-02` | `SUCCESS`，`totalElements = 0`：照輸入的院區縮小 | 同上 | 同 F-4 |
| F-5 | 本案曾經的複審醫師 u-rr1 以 `AUDITOR` 登入讀修訂歷程 | `REJECTED ACCESS_DENIED` | `GetRevisionHistory` 沒有對應的拒絕規則；`RC-VIS-01` 的 when 排除了這類人，但沒有寫排除後的結果。案件詳情有 `RC-DET-03` | 已立法。程式是對的，律法漏寫 |

沒有實測的：「複審指派歷史不完整」的案件（只透過 use case 做不出來）；多角色的操作者讀生命週期；稽核紀錄的 `hospitalId` 是 null 時非 `SYSTEM_ADMIN` 看不看得到。

前端：`frontends/quality-inspection-frontend/src/app` 的 `*.service.ts` 搜尋 `lifecycle`、`audit-trails` 沒有結果，目前沒有頁面呼叫這兩支。

### 對照權威文件（D-128）

| 事實 | 權威文件 | 是否一致 |
|---|---|---|
| F-1 | D-042 第 1 點（院區範圍擴及所有列表、查詢、匯出）；D-047（`SYSTEM_ADMIN` 的讀取例外）；`permission-matrix.md` §8「scope 不符（跨院或非本人案件）deny」 | 一致。照程式立規則 |
| F-2 | `api-spec.md` §14.1 沒有寫；其他以 `caseId` 讀取的查詢（詳情、修訂歷程、評分表）都是 `CASE_NOT_FOUND`（`RC-G-02`，D-054） | 沒有依據。與同類查詢不一致，請裁決（Z-2） |
| F-3、F-3b | `api-spec.md` §14.1 的權限：「`REVIEWER` / `REREVIEWER`：**合法範圍內**」；`permission-matrix.md` §5：醫師的範圍是 self-assigned + self-submitted；§8「非本人案件 deny」；§9 第 4 點把稽核軌跡入口的權限標為待確認，「本版先視為 UI-010/UI-014 的 read capability」（那兩頁對醫師限本人，`RC-DET-02`、`RC-RVH-02`）。D-071 只處理遮罩，Relationship 提到 detail 會交給 `HOSPITAL_MANAGER`、`AUDITOR`、`REVIEWER`，沒有談到「不是本案的醫師」 | **不一致**。同一個人讀這個案件的詳情會被 `RC-DET-02` 拒絕，卻能從生命週期拿到初審總分。請裁決（Z-3） |
| F-4、F-4b、F-4c | D-042 第 1、2 點（院區取自登入者，client 傳入的院區不得用來決定或擴大範圍）；D-047；同類的規則 `RC-LST-01`、`RC-LST-04` | 一致。照程式立規則 |
| F-5 | D-035、D-055（歷史複審身分與指派歷史不完整一律拒絕完整讀取）；`application-service.md` D-035 段「三條既有讀取 use case 共用歷史身份授權」 | 一致。照程式立規則 |

## 建議

| 題號 | 內容 | 建議 |
|---|---|---|
| Z-1 | 案件生命週期的院區 | `GetCaseLifecycle` 的 guards 加 `RC-G-03`，並加上與其他讀取相同的例外（`SYSTEM_ADMIN` 的讀取不受院區限制，D-047）。照程式，不用改程式 |
| Z-2 | 案件生命週期找不到案件 | **A（建議）：`CASE_NOT_FOUND`**，guards 加 `RC-G-02`，順序 `RC-G-01`、`RC-G-02`、`RC-G-03`，與案件詳情、修訂歷程一致。要改程式。**B**：維持回空清單，立成規則 |
| Z-3 | 與本案無關的醫師讀案件生命週期 | **A（建議）：拒絕**。操作者的角色只有 `REVIEWER`、`REREVIEWER`（一個或兩個），而且與本案無關時 `ACCESS_DENIED`。「與本案有關」照 `RC-DET-02` 的寫法：本案的初審醫師或提交過本案的初審；本案目前的複審醫師或提交過本案的複審。同時持有 `HOSPITAL_MANAGER` 或 `AUDITOR` 的人不受這條限制（生命週期沒有多角色拒絕的規則，維持現況）。要改程式。**B**：維持現況（本院的醫師都能讀），那就要改 `api-spec.md` §14.1 與 `permission-matrix.md` §9 第 4 點，並由負責人裁決這類情況放在清單之外。**C**：不拒絕，但與本案無關的醫師拿不到任何 detail |
| Z-4 | F-3 記不記漏網 | 已先記為 E-13，回應欄寫「待裁決（草稿 91 的 Z-3）」。Z-3 選 A：回應是修訂律法（新規則與範例）。選 B：改寫成負責人裁決放在清單之外。為什麼沒被擋下：D-071 立法時照程式寫遮罩的規則，當時還沒有「對照權威文件」這一步（D-128 是之後才有的） |
| Z-5 | 稽核軌跡的院區 | 新規則 `RC-AUD-06`：操作者不是 `SYSTEM_ADMIN` 時，只列出院區等於操作者院區的紀錄，輸入的 `hospitalId` 不採用。`RC-AUD-07`：操作者是 `SYSTEM_ADMIN` 時列出所有院區的紀錄，輸入有 `hospitalId` 時只列出那個院區的。寫法比照 `RC-LST-01`、`RC-LST-04`。照程式，不用改程式 |
| Z-6 | 修訂歷程的歷史複審身分 | 新規則 `RC-RVH-07`，條件與結果同 `RC-DET-03`（操作者只具備一個角色，是 `HOSPITAL_MANAGER`、`AUDITOR` 或 `REVIEWER`，而且是本案目前或曾經的複審醫師，或本案的複審指派歷史不完整：`ACCESS_DENIED`），source 加 `{ rule: RC-DET-03 }`。照程式，不用改程式。編號用 07：`RC-RVH-03` 從來沒有用過，但中間的缺號容易被誤會成廢止的規則 |
| Z-7 | 範例 | 生命週期：別院被拒（Z-1）、`SYSTEM_ADMIN` 跨院可讀、找不到案件（Z-2）、與本案無關的 `REVIEWER` 與 `REREVIEWER` 各一個被拒、本案的初審醫師仍然可讀（Z-3）。稽核軌跡：別院看不到、輸入別的院區不採用、`SYSTEM_ADMIN` 照輸入的院區縮小（Z-5）。修訂歷程：曾經的複審醫師以 `AUDITOR` 讀被拒（Z-6）。Z-2、Z-3 選 A 時，對應的範例一開始是紅的，照 D-066 第 5 點列進 `known-test-failures.txt`，由建構 PR 移除。「指派歷史不完整」做不出範例，照 D-103 留理由 |
| Z-8 | 文件 | `api-spec.md` §14.1 補上院區、找不到案件、醫師的範圍；§14.2 補上院區。`permission-matrix.md` §9 第 4 點改成已定案並指向裁決。都在修法 PR 裡一起改 |
| Z-9 | 分批 | 修法 PR（裁決、`usecases.yaml`、`examples.yaml`、`known-test-failures.txt`、Z-8 的文件、E-13 的回應）→ 後端建構 PR（Z-2、Z-3 的程式，移除凍結的失敗）。沒有前端的工作。題目清單第 23 題在建構合併後標完成 |

## 守不到的

- 「複審指派歷史不完整」的拒絕（`RC-DET-03`、`RC-RVH-07` 的後半）沒有範例，只有既有的整合測試。
- 稽核紀錄的 `hospitalId` 是 null 時的行為沒有查，也沒有範例。
- 範例只執行到 use case 層；這三支的 HTTP 回應由契約涵蓋，被拒絕時的狀態碼由 `specs/http-common.yaml` 的對照表決定。
