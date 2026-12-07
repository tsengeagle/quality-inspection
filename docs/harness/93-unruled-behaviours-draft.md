# 草稿 93：程式有做、規格沒有規則的其餘五項

狀態：**已裁決**（2026-12-07）。負責人：「全部照建議；M4 另外盤點補完」。條文是 D-144。本文件不是律法。

裁決的內容：M-1～M-7 都選建議的選項。M-4 這一輪先補點名的五種（選項 A），其餘的稽核 action 另外立題逐一實測、補齊（選項 B 的後半，題目清單第 26 題）。M-3 沒有選 B（整合測試不列為律法路徑）。

來源：題目清單「還沒有立題的事項」第 20 項（`docs/review/ddd-spec-reconciliation-2026-12-07.md` 第三節第 4～8 項）。題目清單第 25 題。

這五項都是照程式現況補規則，所以有「對照權威文件」一節（D-128）。沒有找到程式違反已立法規則的地方，不記漏網。

**裁決之後的更正（起草修法 PR 時發現）**：下面第三節說「範例的時鐘是固定的，`updatedAt` 看不出推進」，不對。範例可以用 `advance` 推進時鐘（既有範例 `lifecycle_records_when_each_event_occurred` 就在用），我起草時沒有查到。修法 PR 因此把 `updatedAt` 的推進與不推進寫成四個範例，只有「不倒退」與「交易失敗時回復」留在 `not_covered`。這比裁決的 M-3 選項 A（整條寫進 `not_covered`）守得多，規則的內容沒有變。另外實測到：手工送複審的 `{"trigger":"manual"}` 在結案前被遮罩，結案後才看得到。

## 查到的事實（2026-12-07，`main` = `a1d3a39`）

「實測」是在 `specs/review-case/examples.yaml` 暫時加範例、執行 `AcceptanceExamplesTest`、讀失敗訊息裡的實際值，再還原檔案。其餘是讀程式，沒有實測。

### 一、固定者與固定的提交（報告第 4 項）

| 項目 | 現況 | 怎麼知道的 |
|---|---|---|
| 程式 | 固定初審時在案件上寫入 `initialFixedAt`、`initialFixedBy`、`initialFixedSubmissionId` | 讀程式（`ReviewCase.java`、`ReviewCaseRepositoryImpl.java`） |
| 規格 | `model.yaml` 的屬性只有 `initialFixedAt` | 讀規格 |
| 看得到的地方 | 沒有任何查詢輸出後兩個欄位。但稽核紀錄 `INITIAL_REVIEW_FIXED` 那一筆有操作者，`detail` 是 `{"submissionId":"<被固定的提交>"}` | 實測（生命週期，`manager_h1`，案件已結案） |

### 二、手工送複審的事件（報告第 5 項）

| 項目 | 現況 | 怎麼知道的 |
|---|---|---|
| 事件的欄位 | `caseId`、`projectId`、`initialScore`（實測是 5，初審的分數）有值；`triggeredBySubmissionId`、`qualityThreshold` 是 null | 實測（`SendToRereview`，`low_score_fixed_case`） |
| 稽核 `detail` | `{"trigger":"manual"}`，不帶分數。自動進複審的是 `{"score":…,"threshold":…}` | 手工的是實測；自動的是讀程式 |
| 規格 | `RC-SND-S2`：「帶有 `caseId` 與 `projectId`」。沒有提 `initialScore`，也沒有提 `detail` | 讀規格 |

### 三、`updatedAt` 何時推進（報告第 6 項）

| 項目 | 現況 | 怎麼知道的 |
|---|---|---|
| 程式 | 儲存案件時，業務欄位有變才推進；儲存提交時一律推進所屬案件。推進是「取現在與原值較晚的那個」，不倒退 | 讀程式（`ReviewCaseRepositoryImpl.toEntity`、`touch`、`advance`） |
| 相同的草稿 | 保存內容相同的草稿回 `NO_CHANGES`，規格已經有規則（初審、複審各一條，`no_change: true`） | 讀規格 |
| 規格 | 只寫哪個查詢輸出它（`SYSTEM_ADMIN` 的案件詳情），沒有規則寫它何時改變 | 讀規格 |
| 範例看不看得出來 | **看不出來**。範例的時鐘是固定的，所有時間都是 `2026-11-19T09:00:00Z`，推進前後相同 | 既有範例 `admin_reads_case_metadata_only` 的預期值 |
| 現在誰在守 | `UpdatedAtContractIntegrationTest`（建構者自己的測試，不是律法路徑）：新案件有初始值、提交與修正推進、相同草稿不寫入、失敗時回復 | 讀測試的方法名稱，沒有逐一核對內容 |

### 四、幾種稽核 `detail` 的內容（報告第 7 項）

| action | 實際的 `detail` | 規則 | 範例 |
|---|---|---|---|
| `REVISED`（`ReviewSubmission`） | `{"caseId":…,"oldSubmissionId":…,"stage":"REREVIEW","revisionNo":2}` | 沒有 | 沒有 |
| `REREVIEW_REVISED` | `{"newSubmissionId":…,"oldSubmissionId":…,"rereviewScore":5,"finalScore":5.00}` | 沒有 | 沒有 |
| `REREVIEWER_ASSIGNED`（指派） | `{"rereviewerId":"u-rr1"}` | 沒有 | 沒有 |
| `REREVIEWER_ASSIGNED`（改派） | `{"rereviewerId":"u-rr2","reassignment":true}` | `RC-RRR-S3` 只寫事件的欄位 | 只斷言事件 |
| `SCORE_SHEET_BOUND`（`ReviewProject`） | `{"scoreSheetId":"<評分表版本 id>"}` | 沒有 | 沒有 |
| `INITIAL_REVIEW_FIXED` | `{"submissionId":…}` | 沒有 | 沒有 |
| `CASE_ESCALATED_TO_REREVIEW`（手工） | `{"trigger":"manual"}` | 沒有 | 沒有 |
| `DRAFT_SAVED`（`ReviewSubmission`） | `{"caseId":…,"totalScore":…}` | 沒有 | 只斷言遮罩時沒有 `detail` |

前七列是實測；`DRAFT_SAVED` 是讀程式。

整體來看：程式有 32 種稽核 action。規格裡寫明 `detail` 內容的規則有 3 條（`RC-RAS-S3`、`RC-RET-S3`、`RC-CAN-S3`），範例斷言過 `detail` 內容的 action 有 8 種。其餘的由 `EventDetailCharacterizationTest` 守（D-098；建構者自己的測試，不是律法路徑）。

另外看到一個不對稱，不是錯：初審指派（`ASSIGNED`）的 `detail` 有 `dueAt`，複審指派（`REREVIEWER_ASSIGNED`）沒有。事件本身兩邊都有 `dueAt`。

### 五、`AuditEntry` 型別少一個欄位（報告第 8 項）

稽核紀錄實際有 `actorUserName`（實測：生命週期與稽核軌跡的每一筆都有）。`usecases.yaml` 的 `output_types.AuditEntry` 沒有列，同一個檔的 `visible_to` 與 `http.yaml` 都有。是規格內部不一致。

## 對照權威文件（D-128）

| 項目 | 權威文件怎麼說 | 與程式是否一致 |
|---|---|---|
| 固定的三個欄位 | D-054 第 2 點：案件上新增 `initialFixedAt`、`initialFixedBy`、`initialFixedSubmissionId` | 一致 |
| 手工送複審的事件 | `domain-events.md` §6.5：手工送複審時 `triggeredBySubmissionId`、`qualityThreshold` 是 null（沒有說 `initialScore`） | 一致。**我在 #360 改的 §9.2 寫成「只帶 `caseId` 與 `projectId`」不準確**，實際還帶 `initialScore`；本 PR 一起更正 |
| `updatedAt` | D-037 第 1、2、4、5 點：案件層級、涵蓋提交；相同草稿不寫入；同一交易；不倒退 | 一致（讀程式）。D-037 第 6 點「沒有可信時間的舊案件保留 null」沒有查 |
| `REVISED`、`REREVIEW_REVISED` | `domain-events.md` §8、§6.6 逐鍵列出 | 一致 |
| 改派複審的 `detail` | `domain-events.md` §6.7：改派時是 `{"rereviewerId":"…","reassignment":true}` | 一致 |
| `SCORE_SHEET_BOUND` | `domain-events.md` §4.1b、D-090 第 4 點 | 一致 |
| `DRAFT_SAVED` 的 `totalScore` | `domain-events.md` §7.1、D-106 | 一致（讀程式） |
| `INITIAL_REVIEW_FIXED`、手工的 `{"trigger":"manual"}` | 文件沒有寫 `detail` 的內容 | 文件沒有說，只有程式 |
| 複審指派的 `detail` 沒有 `dueAt` | 文件沒有說 | 文件沒有說 |

## 建議

| 題號 | 內容 | 建議 |
|---|---|---|
| M-1 | 固定者與固定的提交 | **A（建議）**：`model.yaml` 補上 `initialFixedBy`、`initialFixedSubmissionId` 兩個屬性；`FixInitialReview` 加一條規則「稽核 `detail` 是 `{"submissionId":…}`」與一個範例（斷言那一筆的操作者與 `detail`）。兩個欄位本身沒有查詢輸出，寫進 `not_covered`。**B**：不補，維持只有 `initialFixedAt` |
| M-2 | 手工送複審的事件 | **A（建議）**：`RC-SND-S2` 改寫為「帶有 `caseId`、`projectId`、`initialScore`；`triggeredBySubmissionId`、`qualityThreshold` 沒有值；稽核 `detail` 是 `{"trigger":"manual"}`」，範例斷言 `initialScore` 與 `detail`。執行器把 null 與沒有欄位視為相同，所以「沒有值」那一半只能靠完整清單斷言。**B**：手工送複審的事件不帶 `initialScore`（要改程式；目前沒有人依賴它，但也沒有壞處） |
| M-3 | `updatedAt` 何時推進 | **A（建議）**：`model.yaml` 加一條不變量（案件或它的提交有成功的變更時推進，不倒退；被拒絕的操作不動），出處 D-037；因為範例的時鐘固定，寫進 `not_covered`，理由寫明由 `UpdatedAtContractIntegrationTest` 守。**B**：把那支整合測試列為律法路徑（閘門），之後改它要修法。**C**：不動。A 與 B 可以都選 |
| M-4 | 稽核 `detail` 的內容 | **A（建議）**：只補報告點名的這幾種：`REVISED`、`REREVIEW_REVISED`、`REREVIEWER_ASSIGNED`（指派與改派）、`SCORE_SHEET_BOUND`、`DRAFT_SAVED`，各在所屬的 use case 加一條「稽核 `detail` 是…」的規則與一個範例（`INITIAL_REVIEW_FIXED` 與手工的在 M-1、M-2）。**B**：32 種 action 全部補齊（其餘 20 種左右要先逐一實測，另立題目）。**C**：不補，`detail` 的格式交給 `EventDetailCharacterizationTest`，並把它列為律法路徑 |
| M-5 | 複審指派的 `detail` 沒有 `dueAt` | **A（建議）**：照現況立法（不帶 `dueAt`）；事件本身有 `dueAt`，期限也在案件上。**B**：補上 `dueAt`，與初審指派一致（要改程式，既有的稽核紀錄不會回填） |
| M-6 | `AuditEntry` 少 `actorUserName` | 補上（沒有其他選項；規格內部不一致） |
| M-7 | 分批 | 全部照建議時：一張修法 PR（裁決 D-144），不用改程式，沒有建構 PR。範例的預期值都已經實測過。`domain-events.md` §9.2 的更正放在本草稿的 PR |

## 守不到的

- M-1 的兩個欄位、M-3 的 `updatedAt` 都做不出範例，只有建構者自己的測試在守（M-3 選 B 的話那一支變成律法）。
- M-2「沒有值」的兩個欄位，執行器分不出 null 與沒有欄位。
- M-4 選 A 之後，還有 20 種左右的 action 的 `detail` 沒有規則也沒有範例，只有 `EventDetailCharacterizationTest`。
- D-037 第 6 點（舊案件的 `updatedAt` 保留 null）沒有查。
