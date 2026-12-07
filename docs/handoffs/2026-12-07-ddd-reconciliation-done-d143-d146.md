# 工作交接：2026-12-07 DDD 對照收尾（D-143～D-146）

> 交接負責人：Claude Code（2026-12-07 的 session）。
> 事實的權威來源依序是：`docs/01-requirements/decision-log.md`、GitHub PR 與 CI 紀錄、`docs/harness/25-topic-backlog.md`。本文件與它們衝突時，以它們為準。
> 寫的時候 `main` = `06925b2`（#365）；本文件在 #366 裡，#366 還沒有合併。本文件接在 `2026-12-07-d141-done-ddd-reconciliation-d142.md`（停在 #356）之後。

## A. 一眼看完

- DDD 對照報告（`docs/review/ddd-spec-reconciliation-2026-12-07.md`）要負責人看的 17 項，只剩第 11 項（通知）沒有裁決。其餘都有裁決或已經改完。
- 這一段立了四個裁決：D-143、D-144、D-145（都已合併），D-146（#366，等簽章）。**四個都沒有改程式**，沒有建構 PR。
- 主表剩兩題，負責人都說現在先不做：第 1 題（母體來源，等定案）、第 22 題（前端頁面全面寫 spec，等負責人決定範圍與順序）。
- 已知失敗清單是空的。驗收範例 637 個（#365 之後）。

## B. 合併的 PR（#357～#365）與開著的 #366

| PR | 內容 | 類別 |
|---|---|---|
| #357 | 上一份交接文件；題目清單第 23 題完成，新增第 19～22 項 | 文件 |
| #358 | 草稿 92（K-1～K-7） | 文件 |
| #359 | D-143：`ReviewCaseCreated` 不採用；評分分布延後；RS-INV-07（送出過的提交 `revisionNo` 不重複）；修正的錯誤代碼維持 `NOT_SUBMISSION_OWNER`；`AUDITOR` 現階段是登入脈絡的院區 | 修法 |
| #360 | DDD 過期 19 處、`application-service.md` 的權威順序 | 文件 |
| #361 | 登記本身過期 4 處（`OPEN-QUESTIONS.md` 等），修法紀錄的 `decision` 是 `none` | 修法 |
| #362 | 草稿 93（M-1～M-7）；更正 #360 在 `domain-events.md` §9.2 寫錯的一句 | 文件 |
| #363 | D-144：固定者與被固定的提交、手工送複審的事件、RC-INV-09（`updatedAt`）、五種稽核 `detail`、`AuditEntry` 的 `actorUserName`；13 個範例 | 修法 |
| #364 | 草稿 94（N-1～N-6）：32 種稽核 action 的盤點 | 文件 |
| #365 | D-145：其餘 21 種稽核 action 的 `detail`；`ReviewProject` 五種沒有 `detail`（RP-INV-05）；5 個範例 | 修法 |
| #366（開著） | D-146：四個屬性登記延後；本文件 | 修法 |

#363 疊在 #362 上，合併 #363 時 GitHub 把 #362 一併標為已合併。

## C. 留下來、還沒有人處理的

- **通知**（待審、複審、提醒）：`context-map.md` §5.3 定為外部下游，規格與程式都沒有，沒有裁決。題目清單「還沒有立題的事項」第 21 項。
- **評分分布**（第 23 項）、**`AUDITOR` 看多個院區**（第 24 項）：D-143 裁決延後。
- **四個屬性**（`messageLog`、`departmentId`、`reviewTargetRef`、`medicalRecordIdentity`）：D-146 登記延後，等母體來源的介接完成後再考慮。
- **`SamplingBatch` 的 `FAILED`**：32 種稽核 action 裡唯一沒有 `detail` 規則的；沒有任何行為會產生失敗的批次（D-086）。
- #360 沒有動的三處（報告標為不確定）：`context-map.md` 的 `projectVersionId`、`application-service.md` 的檢查順序、缺少的 §11 標題。
- D-037 第 6 點（沒有可信時間的舊案件 `updatedAt` 保留 null）沒有查。

## D. 守不到的（這一段新增的）

- `initialFixedBy`、`initialFixedSubmissionId` 沒有查詢輸出，只有建構者的測試守（RC-FIX-S7 在 `not_covered`）。
- `updatedAt` 的不倒退與交易失敗時回復，只有 `UpdatedAtContractIntegrationTest` 守（不是律法路徑）。
- 稽核 `detail` 的規則寫的是鍵與順序；數字的寫法（`20` 與 `20.00`）只由範例裡出現的值守。
- 之後新增事件而沒有補 `detail` 的規則，沒有閘門會擋：`spec_lint` 不知道程式有哪些 action。
- 執行器把 null 與沒有欄位視為相同，所以「事件沒有某個欄位」做不出範例。

## E. 流程上學到的

- **範例可以推進時鐘**：given 的步驟寫 `advance: PT1H`。草稿 93 以為時鐘固定、`updatedAt` 看不出推進，是錯的，起草修法時才發現；D-144 因此多了四個範例。同一個 action 出現兩次時（指派與改派），也可以用發生時間分辨：`entries[action=X,occurredAt=…]`。
- **帶分數的 `detail` 在結案前被遮罩**，手工送複審的 `{"trigger":"manual"}` 也是。要斷言這些 `detail`，範例要先結案。
- **範例可以放在別的目錄**：稽核軌跡的查詢在 `review-case`，其他三個目錄的 `detail` 規則的範例都放在 `specs/review-case/examples.yaml`，`basis` 指過去，`spec_lint` 認。
- **`forbidden-vocabulary.txt` 的 `\w+Entity` 不分大小寫**，會把 `…Identity` 結尾的字判成實作詞彙。D-146 在規格裡改寫成「病歷識別欄位」，沒有動那份清單。
- **修法 PR 疊在還沒合併的草稿 PR 上**：直接合併修法 PR，草稿 PR 會跟著標為已合併，省一次因落後 `main` 而重跑的 CI。
- **負責人簽章時會在同一個工作目錄切換分支**。長時間的工作中途要重新確認目前在哪個分支。
- 探測用的暫時範例：把預期值寫成錯的（`X`），讀失敗訊息裡的實際值；一個範例可以同時探測好幾個路徑，訊息會全部列出。寫完正式範例之後，挑幾處改成錯值再跑一次，確認斷言不是空的。
