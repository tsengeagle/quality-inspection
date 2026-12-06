# 草稿 83：其他仍是 `text` 的欄位要不要立列舉

狀態：**已裁決（D-134，2026-12-06）**。負責人對 E-1～E-10 全部照建議裁決。本文件不是律法。

來源：題目清單「做完的題目留下、還沒有立題的事項」第 3 項（E-12 的第一項回應、D-121）：「`medicalRecordType`、`entityType`、`reportType`、`samplingPolicy`、`failureReason`；`review-project`、`score-sheet`、報表的契約沒有查過。」D-115、D-118、D-121 已經處理過一輪，這是剩下的。

## 查到的事實（2026-12-06，`main` = `0300b1b`）

四個 `http.yaml` 裡型別是 `text`（或 `'text?'`）的欄位全部列出來，逐一看程式實際送出的值。範圍都已立法；契約寫得太寬不是程式的缺陷，不記漏網（`AGENTS.md` §5.0.2）。

### 值是固定幾個的

| 欄位 | 出現在 | 程式送出的值 | 怎麼查的 |
|---|---|---|---|
| `medicalRecordType` | 案件列表、案件詳情、分派頁（review-case 3 處）；批次明細與匯出的 `selectedCases`（sampling-batch 2 處） | `OUTPATIENT`、`INPATIENT`、`EMERGENCY`。案件的值來自 `SelectedCaseRef`，它的型別是 `MedicalRecordType` 列舉，建立時不能是 null。列舉已經存在：`review-project.MedicalRecordType`；sampling-batch 的 `usecases.yaml` 已經用它，review-case 的還寫 `text` | 讀 `SelectedCaseRef`、`ExecuteSamplingUseCase`、`model.yaml` |
| `entityType` | 稽核軌跡、案件生命週期（review-case 2 處） | `ReviewCase`、`ReviewProject`、`ReviewSubmission`、`SamplingBatch`、`ScoreSheetDefinition`（事件類別的建構式寫死的字串） | `grep` 事件類別 |
| `action` | 同上（2 處） | 約 31 種，每一種事件一個（D-128 的分類測試逐一列出） | 同上 |
| `reportType` | 匯出（review-case 2 處，完整與 metadata 形狀） | 只有 `REVIEW_COMPLETION`。輸入的其他值由 RC-RPT-01 擋下 | 讀 `ExportReportUseCase` |
| `samplingPolicy` | 批次明細與匯出的 `ruleSnapshot`（sampling-batch 2 處） | 只有 `MANUAL`（`ExecuteSamplingUseCase` 寫死；展示資料也是 `MANUAL`）。抽樣比例與排除條件延後到題目清單第 1 題（母體來源） | 讀 `ExecuteSamplingUseCase` |

### 本來就是自由文字的

`name`、`description`、`title`、`code`、`comment`、`detail`、`displayName`、`displayLabel`、`projectName`、`actorUserName`、`sourceCaseKey`、`answerValue`、`conditionExpression`、`attachmentRefsJson`、`ruleSummary`。review-project、score-sheet 兩份契約裡的 `text` 都屬於這一類，題目裡「沒有查過」的部分查完了，沒有要立列舉的。

`failureReason` 也歸在這裡：沒有任何行為會讓批次失敗（D-086 第 1、2 點），值的格式沒有定。

### 順帶看到的

| 項目 | 現況 |
|---|---|
| 抽選執行脈絡的 `qualityThreshold` 是 `text` | 程式送的是數字的字串（`toPlainString()`，例如 `"5"`）；專案明細的同名欄位是 `int`。這是型別的問題，不是列舉；要改成數字得改程式與前端 |
| `ListReviewCases` 的輸入 `medicalRecordType` 是 `text` | 給了列舉以外的值時，現在是查不到任何案件（不是 400）。改成列舉會讓錯誤的值變成 400，是行為的改變 |

### D-120 的影響

契約用到的列舉，每個值都要被 HTTP 測試觀察到（D-120）。立列舉之後：

- `MedicalRecordType`：HTTP 測試裡 `OUTPATIENT` 出現在 10 個檔案，`INPATIENT` 1 個，`EMERGENCY` 沒有。要補測試，或登記進 `specs/enum-values-unobserved.txt`。
- `entityType` 的五個值：要有讀到每一種紀錄的稽核軌跡測試。
- `action` 立的話，31 個值都要觀察到。

## 建議

| 題號 | 內容 | 建議 |
|---|---|---|
| E-1 | `medicalRecordType`（輸出，5 處） | **立**：契約與 review-case `usecases.yaml` 的輸出改成 `enum review-project.MedicalRecordType`。值由領域模型保證 |
| E-2 | `ListReviewCases` 的輸入 `medicalRecordType` | **不改**：維持 `text`，錯誤的值照舊查不到。要改成 400 是行為的改變，另外立題 |
| E-3 | `entityType` | **立**：新的列舉 `AuditEntityType`（`specs/review-case/model.yaml`），值照程式現況的五個，包括名稱不一致的 `ScoreSheetDefinition`（不改名，改名會動到已寫入的稽核紀錄）。`model.yaml` 註明值是照程式立的 |
| E-4 | `action` | **這一輪不立**：31 個值，每新增一種事件都要改列舉；D-128 的分類測試已經逐一列出每一種事件。要立的話是另一題，順便決定列舉與分類測試誰是唯一的來源 |
| E-5 | `reportType` | **立**：新的列舉 `ReportType`（`REVIEW_COMPLETION`），用在匯出的輸出。輸入維持 `text`，其他值照舊由 RC-RPT-01 擋下（同 E-2 的理由） |
| E-6 | `samplingPolicy` | **這一輪不立**：只有 `MANUAL`，抽樣政策要怎麼表示等題目清單第 1 題（母體來源）一起定 |
| E-7 | `failureReason` 與自由文字的欄位 | 維持 `text` |
| E-8 | `qualityThreshold` 的型別 | **不在這一題**，加進題目清單「還沒有立題的事項」 |
| E-9 | 觀察不到的值（D-120） | 先補 HTTP 測試；確定到不了的才登記進 `specs/enum-values-unobserved.txt`（要修法紀錄，D-120 第 3 點） |
| E-10 | 分批 | 比照 D-115、D-121：**修法 PR**（裁決、契約、列舉、review-case `usecases.yaml` 的輸出型別、前端落後清單；新的列舉一時觀察不到的值先登記）→ **建構 PR**（後端補 HTTP 測試、刪掉登記的行；前端重新產生型別、清掉落後清單）。程式的行為不變 |

## 守不到的

- 列舉只約束 HTTP 回應與規格；資料庫裡已經存著的值不檢查。
- `action` 與 `samplingPolicy` 這一輪仍是 `text`（E-4、E-6）。
- 輸入端（E-2、E-5）錯誤的值照舊不是 400。
