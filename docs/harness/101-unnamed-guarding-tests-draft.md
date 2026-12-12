# 草稿 101：`not_covered` 說「由測試驗證」卻沒有點名的規則

狀態：**已裁決**（負責人 2026-12-11：「草稿全部照建議」）。裁決的編號見對應的修法 PR。本文件不是律法。

來源：`docs/review/harness-gap-inventory-2026-12-07.md` 第三節第 2 項、第九節順序 4。負責人 2026-12-11：「先處理 3456 這四條」。

## 查到的事實（2026-12-11，`main` = `a1bd0f8`）

四份 `examples.yaml` 的 `not_covered` 共 25 筆，15 筆的理由提到測試。其中 2 筆點了名（D-151 已把那兩支列進清冊），其餘 13 筆沒有點名：`review-case` 10 筆、`review-project` 1 筆、`sampling-batch` 2 筆。

做法：唯讀的查證工作逐筆讀規則的文字，再找到並讀過測試的程式。「有」的標準是：有一個斷言，違反這條規則時會失敗；只是走過那段程式不算。**沒有執行測試**，所以「有斷言」不等於「現在是綠的」。「沒有找到」的依據是關鍵字搜尋加上讀命中的方法，沒有逐行讀完全部測試檔。下表都是查證回報，我只抽查了 RC-ACD-01 的測試與 `ExecuteSamplingUseCase` 的那個分支。

測試的路徑都在 `services/quality-inspection-service/src/test/java/…/inspection/` 底下。

### 有測試的

| 規則或項目 | 測試類別#方法 | 沒有斷言到的 |
|---|---|---|
| RC-DET-03、RC-RVH-07 的後半（指派歷史不完整時拒絕） | `PermanentBlindReviewReadApiTest#singleRoleFullReadersWithIncompleteHistoryAreDenied_D055`；`RereviewerHistoryReadAccessApiTest#incompleteHistory_isDeniedOnAllPaths`；`ReviewReadAccessPolicyTest#incompleteHistory_deniedAsUnknown` | HTTP 層只斷言 403，沒有斷言 `ACCESS_DENIED`；代碼只在 policy 的單元測試對管理者斷言 |
| RC-ACD-01 | `ReviewCaseQueryApiTest#listAssignmentCandidates_inactiveStaff_isBlocked_D118` | 是 HTTP 測試；use case 的單元測試沒有這一條。`not_covered` 寫的「沒有找到單元測試」要更新 |
| RC-ACD-02 | `ListCaseAssignmentCandidatesUseCaseTest`（進行中、退回）；`ReviewCaseQueryApiTest`（已結案的初審、複審階段之前的複審） | 只抽了幾個狀態；沒有斷言「與分派頁同一份判斷」 |
| RC-ACD-03、RC-ACD-04 | `ListCaseAssignmentCandidatesUseCaseTest#rereviewerSameAsReviewer_isReturnedButBlocked`、`#rereviewerWhoReadTheInitialReview_isBlocked_D084` | — |
| BOOLEAN 題目的作答檢查與計分（RC-INV-07、08 的一部分） | `ScoreCalculationServiceTest`（`calculate_boolean…` 四個方法） | 在計分服務這一層；各 use case 有沒有另外斷言沒有查 |
| RC-SUB-04 | `SubmitInitialReviewUseCaseTest#execute_draftWithInvalidAnswer_isRejectedBeforeRequiredItems` | — |
| RC-STR-S4、RS-INV-05 | `StartRereviewUseCaseTest#execute_happyPath_shouldTransitionAndCreateDraft`；`ReviseRereviewUseCaseTest`；`ReviewSubmissionTest#createRevision_inheritsFieldsFromOldSubmission`；`StartInitialReviewUseCaseTest`；`InitialReviewIntegrityIntegrationTest` | 複審草稿傳 null 沒有測試；多數用記憶體的 repository |
| RC-RPT-10 | `ExportScoreMaskingIntegrationTest#incompleteHistory_isMasked` | — |
| RC-RPT-13（不寫讀取者紀錄、不遞增案件版本） | `ExportScoreMaskingIntegrationTest#exportWritesNoReaderRecordsAndDoesNotBumpTheCaseVersion` | 「不發事件」沒有斷言 |
| 同時間的稽核紀錄的順序（RC-LCY-05、RC-AUD-04） | `AuditTrailListenerIntegrationTest#eventsWithTheSameOccurredAt_areOrderedByTheOrderTheyWerePublished` | 在查詢的轉接器這一層，不經過 use case 或 HTTP |
| RC-FIX-S7 | `FixInitialReviewUseCaseTest#scoreAtOrBelowThreshold_recordsTheFixationAndStaysCompleted`；`ReviewCaseRereviewTest`；`RereviewApiTest#fixInitialReview_returnsTheFixationAndKeepsTheCaseForTheManager_D054` | — |
| RP-BND-S1（參照等於輸入、重新綁定取代舊值） | `BindScoreSheetToProjectUseCaseTest` 的兩個 `…_RPBNDS1` 方法 | 用記憶體的 repository |
| SB-INV-01（選中不多於合格）、SB-INV-05 | `SamplingBatchTest#complete_selectedExceedsEligible_shouldThrow`、`#markRetryOf_nonRetryMode_shouldThrow` | 沒有斷言錯誤代碼 |
| SB-INV-02（已完成的批次不再改變） | `SamplingBatchTest#completedBatch_isImmutable` | — |

### 沒有找到測試的（真正的洞）

| # | 規則或項目 | 現況 |
|---|---|---|
| 1 | **RC-AUD-03**（讀稽核軌跡不寫讀取者紀錄、不遞增案件版本） | 呼叫 `/audit-trails` 的測試只斷言回應內容與遮罩。D-103 起草時就寫「沒有確認」 |
| 2 | **RC-RPT-13 的「不發事件」** | 匯出的測試沒有斷言事件或稽核的筆數 |
| 3 | **SB-INV-02 的 `FAILED` 那一半** | 只斷言狀態變成 `FAILED`，沒有測試對失敗的批次做修改。`FAILED` 目前沒有任何行為做得出來（D-086） |
| 4 | **SB-INV-01 的負數** | 只測了母體數為負；合格數、排除數為負沒有 |
| 5 | **「啟用中卻沒有已發布版本」的專案執行抽選** | `not_covered` 寫「由建構者的白箱測試負責」，但沒有任何測試建出這種專案。程式的那個分支回 `INVALID_STATE_TRANSITION`；規格沒有對應的規則，用 use case 也做不出這個前提 |
| 6 | **RC-INV-06**（案件沒有三個已移除的欄位） | 只有兩個 HTTP 測試斷言回應沒有其中兩個欄位；第三個欄位沒有任何測試提到；沒有測試斷言資料表已移除。`not_covered` 寫的是「單元測試與 migration」 |

## 題目與建議

| 題號 | 內容 | 選項 | 建議 |
|---|---|---|---|
| T-1 | `not_covered` 的理由寫上測試的名稱 | 13 筆都改成點名（類別與方法），並更正兩處與現況不符的說法（RC-ACD-01、RC-INV-06） | 照做。一張修法 PR，只改說明文字 |
| T-2 | 第 1、2、4 項補測試 | 建構 PR 補三個斷言：讀稽核軌跡之後讀取者紀錄是空的、案件版本不變；匯出之後稽核紀錄的筆數不變；合格數、排除數為負被拒絕。依據寫各規則所在的裁決（D-103、D-087、D-086） | 照做。小，而且補的是規格已經寫了的規則 |
| T-3 | 第 3 項（`FAILED` 的批次不再改變） | A 補單元測試。B 不補，等母體來源的介接（`FAILED` 現在做不出來） | **A**。程式已經有守衛，測試幾行；與 T-2 同一張 PR |
| T-4 | 第 5 項（啟用中卻沒有已發布版本） | A 補一個白箱的單元測試，`not_covered` 點名它。B `not_covered` 改寫成「沒有測試；這個前提做不出來，接受」 | **A**，與 T-2 同一張 PR。這個分支回什麼代碼規格沒有寫，測試照程式現況斷言，並在 `not_covered` 寫明沒有規則 |
| T-5 | 第 6 項（已移除的欄位） | A 不補測試，`not_covered` 改寫：由 HTTP 契約的封閉形狀擋多出來的欄位，資料表由 `V7` 移除，沒有測試斷言。B 補一個查資料表欄位的測試 | **A**。欄位已經不在程式裡，再加回來要改模型，會被契約與涵蓋清單看到 |
| T-6 | 點名的測試要不要列進律法清冊（作法同 D-151） | A 都不列。B 只列專門守這些規則的小測試（`ExportScoreMaskingIntegrationTest`、`AuditTrailListenerIntegrationTest`、`ScoreCalculationServiceTest`、`SamplingBatchTest`、`BindScoreSheetToProjectUseCaseTest`、`ListCaseAssignmentCandidatesUseCaseTest`）。C 全部列，約 15 個類別 | **B**，但等 T-2～T-4 的建構 PR 合併之後再列，免得剛列就要修法才能補測試。大的 HTTP 測試類別（例如 `ReviewCaseQueryApiTest`）常被建構 PR 改，列了代價太高 |
| T-7 | 分批 | 建構 PR（T-2～T-4 的測試）→ 修法 PR（T-1、T-5 的說明文字；T-6 的清冊）。草稿 99 做完之後，RC-ACD-01～04 改由範例守，那四條從 `not_covered` 拿掉 | 照列的做 |

## 守不到的

- 「有測試」是讀程式判斷的，沒有執行。
- 列進清冊只管「改了要修法」，不檢查測試的內容夠不夠（D-151 同）。
- T-6 選 B 之後，RC-DET-03、RC-RVH-07 後半、RC-ACD-01、RC-INV-06 仍然由沒有列進清冊的 HTTP 測試守。
