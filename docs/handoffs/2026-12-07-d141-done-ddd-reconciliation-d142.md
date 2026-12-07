# 工作交接：2026-12-07 D-141 收尾、DDD 對照、D-142

> 交接負責人：Claude Code（2026-12-07 的 session）。
> 事實的權威來源依序是：`docs/01-requirements/decision-log.md`、GitHub PR 與 CI 紀錄、`docs/harness/25-topic-backlog.md`。本文件與它們衝突時，以它們為準。
> 寫的時候 `main` = `938156e`（#356）。本文件接在 `2026-12-06-d141-frontend-problem-side.md`（停在 #350）之後，那一份的 F 節仍然有效。

## A. 一眼看完

- **D-141 完成**（修法 PR 3 是 #351）。**D-142 完成**（修法 #355、後端建構 #356）。沒有開著的 PR；本文件所在的 PR 合併後就沒有待辦的 PR。
- 主表剩兩題，負責人 2026-12-07 都說現在先不做：第 1 題（母體來源，等定案）、第 22 題（前端頁面全面寫 spec，等負責人決定範圍與順序）。
- **下一步由負責人挑**：`25-topic-backlog.md`「還沒有立題的事項」第 19～22 項，都來自 DDD 對照報告。建議先做第 19 項（要裁決業務上選哪一邊的五件事）。
- 後端問題側的現況：涵蓋清單 275 列，後端全部 `legislated`，暫准的只剩前端 14 個檔案；`specs/` 的 use case 與程式一對一（53 支）；已知失敗清單是空的。

## B. 合併的 PR（#351～#356）

| PR | 內容 | 類別 |
|---|---|---|
| #351 | D-141 修法 PR 3：`case-row-action-set.component.ts` 改 `legislated`；`package.json` 的 `test:contract`、`contract:check` 接上 `tools/ui-rules/`；`tools/ui-rules/` 列為閘門；`specs-ui/README.md` 拿掉「`rules` 沒有被範例用到時判為失敗」（負責人決定） | 修法 |
| #352 | 題目清單：第 21 題完成，新增第 22 題與每個範圍的粗估 | 文件 |
| #353 | `docs/review/ddd-spec-reconciliation-2026-12-07.md`：DDD 六份文件對 `specs/` 的逐條對照 | 文件 |
| #354 | 草稿 91（Z-1～Z-9）、漏網紀錄 E-13、題目清單第 23 題 | 文件 |
| #355 | D-142 修法：生命週期的 guards 補 `RC-G-02`、`RC-G-03`，新增 `RC-LCY-06`；`RC-AUD-06`、`RC-AUD-07`；`RC-RVH-07`；範例 11 個（4 個凍結）；`api-spec.md` §14、`permission-matrix.md` §9 | 修法 |
| #356 | D-142 建構：`GetCaseLifecycleUseCase` 找不到案件回 `CASE_NOT_FOUND`、與本案無關的醫師 `ACCESS_DENIED`；清掉凍結的 4 行 | 建構 |

## C. DDD 對照報告（#353）怎麼讀

- 做法：五個唯讀的查證工作各讀一部分 DDD 文件全文，回報後主 session 逐項核對要負責人看的 17 項。報告的「核對」欄寫明哪些核對過。
- 結論：沒有「DDD 與 spec 直接相反、又沒有裁決」的硬矛盾。17 項分三類：程式有做但規格沒有規則 8 項、DDD 寫了但規格與程式都沒有 4 項、裁決沒有明說的不一致 5 項。
- **限制要記得**：約 400 條「已涵蓋」只確認有規則說同一件事，沒有逐條確認有範例；`examples.yaml` 與 decision-log 以關鍵字搜尋為主。第 5、6、7、11、16 項沒有完整核對。
- 已處理：第 1、2、3、15 項（D-142）。其餘列在題目清單「還沒有立題的事項」第 19～22 項。
- 報告第六節的四處「登記本身過期」在律法路徑裡（`OPEN-QUESTIONS.md` 還把 D-094 已裁決不做的凍結與新草稿版本列為未決等），還沒有改。

## D. D-142 留下的

- 「複審指派歷史不完整」的拒絕（`RC-DET-03`、`RC-RVH-07` 的後半）做不出範例，理由寫在 `examples.yaml` 的 `not_covered`，只有既有的整合測試守。
- 稽核紀錄的 `hospitalId` 是 null 時，非 `SYSTEM_ADMIN` 看不看得到，沒有查。
- 多角色（含 `HOSPITAL_MANAGER` 或 `AUDITOR`）的操作者讀生命週期沒有新的規則，維持現況。
- 前端目前沒有頁面呼叫生命週期與稽核軌跡（搜尋 `*.service.ts` 的結果），所以沒有前端的工作；之後做這兩個頁面時要處理 404 與 403。

## E. 流程上學到的（這一段新增的）

- **照程式立法前先用暫時的範例實測**：在 `examples.yaml` 暫時加範例，執行 `./gradlew test --tests "*AcceptanceExamplesTest*"`，讀 `build/test-results/test/` 的訊息，再 `git checkout` 還原。草稿 91 的 9 個探測就是這樣做的，也因此找到 E-13。
- **「對照權威文件」那一節（D-128）真的會找到東西**：E-13 是規格本身（`RC-LCY-03`）就與 `api-spec.md` §14.1 不一致，範例不會紅，只有對照文件才看得出來。
- **建構可以疊在修法分支上先做**：修法合併後 `git merge origin/main` 再推，`law-check` 就會把它判為建構 PR。
- **建構讓查詢多了「找不到」的拒絕時**，要找有沒有既有的測試替不存在的 aggregate 塞資料再查（這次是 `AuditApiTest.getCaseLifecycle_returns200`）。
- 合併仍要負責人逐張指名。

## F. 建議的下一步

1. 題目清單第 19 項：五件要裁決的事可以合成一份草稿（`ReviewCaseCreated`、評分分布、`revisionNo` 唯一性、修正的錯誤代碼、`AUDITOR` 多院區）。`AUDITOR` 多院區還沒有核對，起草時要先查。
2. 第 22 項的文件整理：DDD 過期的 19 處只改 `docs/`，可以一張文件 PR；登記過期的 4 處要一張修法 PR（`decision: none`）。
3. 第 20 項：先補核對稽核 detail 那一項，再決定哪些要立規則。
4. 第 22 題（前端全面寫 spec）等負責人決定範圍；估計在題目清單「第 22 題的估計」，建議從路由權限開始。
