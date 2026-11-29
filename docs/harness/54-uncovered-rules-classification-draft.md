# 沒有範例涵蓋的規則：逐條分類

狀態：**已裁決**（2026-11-29）。U-1～U-6 都照建議，U-6 選「留著」。條文寫在修法 PR D-103（#221）。下面第一到七節是起草時的版本（main = `02811a3`）。本文件不是律法；題號 U-1～U-6 是本草稿自己的編號。

題目清單「沒有範例涵蓋的規則」（負責人 2026-11-26 列入）；交接文件第 J-2 節第 6 項。

## 一、問題

`spec_lint.py` 對每個規格目錄列出「沒有任何範例涵蓋的規則」，只列出、不擋下。題目清單要裁決兩件事：逐條補範例還是標明為什麼不需要；補完之後要不要把「列出」改成「擋下」。

這份草稿把 35 條逐條分類，讓這兩件事有東西可以裁決。

## 二、查到的事實

**作法**：實際執行 `spec_lint.py` 取得清單（主線 session 2026-11-28 重跑一次，數字相同）；逐條讀規格裡的規則；讀四個 `examples.yaml` 的 `not_covered`；用名稱與錯誤代碼在範例與單元測試裡找相近的。**沒有執行後端的測試，沒有執行範例。** 「做不出來」的理由是讀 `not_covered` 的文字與規則的順序判斷的，沒有實際試寫範例。

### 2.1 指令與數字

```
python3 harness-core/spec_lint.py --design-docs docs/02-ddd --testing-docs docs/04-testing --report-only spec-draft
```

與 CI 的 `spec-check` 相同（`.github/workflows/spec-check.yml`），PyYAML 6.0.3。結束代碼 0，結果「通過」。

| 目錄 | 規則 | 沒有範例涵蓋 |
|---|---:|---:|
| review-case | 249 | 26 |
| review-project | 47 | 2 |
| review-submission | 12 | 4 |
| sampling-batch | 37 | 3 |
| score-sheet | 39 | 0 |
| 合計 | 384 | 35 |

與交接文件、`03-harness-plan.md` 記載的數字相同。

### 2.2 `spec_lint` 怎麼算

- 「涵蓋」只看範例的 `basis` 有沒有引用這條規則的 id。跨目錄的引用算數。
- `not_covered` 不影響這份清單：寫在 `not_covered` 的規則照樣列出。
- `not_covered` 的 `rules` 會檢查每一個都是存在的規則 id；`item` 是自由文字，不檢查。
- 轉移另外處理：沒有範例的轉移是擋下，不在這 35 條裡。

### 2.3 35 條在 `not_covered` 裡的情形

| 情形 | 條數 | 哪些 |
|---|---:|---|
| 寫在 `rules` | 7 | RC-RPT-10、RC-RPT-13、RP-INV-04、RP-BND-03、SB-INV-01、SB-INV-02、SB-INV-05 |
| 只在 `item` 的文字裡提到 id | 21 | RC-ACD-01～04、RC-CLR-03、RC-FIX-05、RC-INV-06、RC-RDR-04、RC-RDR-08、RC-RVI-02、RC-RVI-06、RC-RVR-02、RC-RVR-03、RC-RVR-05、RC-RVR-07、RC-SBD-02、RC-SRR-04、RC-SRR-08、RC-STR-S4、RC-SUB-04、RS-INV-05 |
| **完全沒有提到** | 7 | RC-AUD-03、RC-INV-05、RC-RDR-06、RC-SRR-06、RS-INV-01、RS-INV-02、RS-INV-06 |

`review-submission` 沒有 `examples.yaml`，所以它的規則沒有自己的 `not_covered` 可以寫；RS-INV-05 是寫在 `review-case` 的 `item` 裡。

### 2.4 `item` 與這份清單的關係

1. **21 條的理由只存在於自由文字裡。** 規則改名或刪除時，`item` 裡的 id 不會被檢查；反過來，機器也無從知道這 21 條「已經有人說明過」。
2. **`item` 裡另外提到 6 條被算成「已涵蓋」的規則，其實只涵蓋一部分**：RC-INV-07、RC-INV-08（BOOLEAN 題目、權重不是 1 的四捨五入）、RC-LCY-05、RC-AUD-04（同時間的排序）、SB-LST-04（`size` 的預設與上限）、RP-BND-S1（寫在 `rules`，理由是「只驗證到一部分」）。它們不在 35 條裡，因為各有至少一個範例引用。**35 這個數字低估了沒有被範例驗到的行為。**
3. 另有 4 個 `item` 沒有對到任何規則 id：案件清單與詳情的逾期、專案沒有已發布的版本、重跑的成功路徑與失敗的批次、發布時的 snapshot 與 checksum。前三個是「做不出來」或「沒有這個行為」的說明；最後一個的理由（「屬於抽選與提交的規格」）在 D-094 裁決不做 snapshot 之後已經過期。

### 2.5 白箱測試有沒有接住

`not_covered` 有幾項寫「由建構 PR 以單元測試驗證」。只用測試方法的名稱與錯誤代碼粗略找過：

| 規則 | 找到的 |
|---|---|
| RC-CLR-03 | `CloseRereviewUseCaseTest.execute_missingSubmission_shouldReturnNotFound` |
| RC-RVI-02 | `ReviseInitialReviewUseCaseTest.revise_submissionNotFound_throwsNotFound` |
| RC-FIX-05 | `FixInitialReviewUseCaseTest` 裡有 `SUBMISSION_NOT_SUBMITTED` |
| RC-SUB-04 | `SubmitInitialReviewUseCaseTest` 裡有 `VALIDATION_ERROR` |
| RC-ACD-02、03、04 | `ListCaseAssignmentCandidatesUseCaseTest` 各有對應名稱的測試 |
| RC-ACD-01（候選人不是在職） | **沒有找到**。全部測試裡找不到 `CANDIDATE_INACTIVE` |
| RC-RDR-04、06、08 | `SaveRereviewDraftUseCaseTest` 只有 4 個測試，名稱看不出有這三種；另有 `SaveRereviewDraftIntegrityIntegrationTest` 沒有打開 |
| RC-SRR-04、06、08、RC-RVR-03、05、07 | 兩個測試類別各有一個參數化的 `execute_invalidSubmissionOrCase_rejectsWithoutMutation(String scenario)`，情境的清單沒有打開 |
| RC-STR-S4、RS-INV-05 | 多個測試檔提到 `basedOnScoreSheetVersionId`，沒有確認斷言的內容 |

這些單元測試不在律法清冊裡（`03-harness-plan.md` 第六節：「其餘的測試還沒有列入」），建構者可以修改。

## 三、逐條分類

類別：

- **A**：該補範例，現在的格式寫得出來。
- **B**：該補範例，但現在寫不出來（寫明缺什麼）。
- **C1**：不需要新的範例；已有範例實質涵蓋，只差 `basis` 沒有引用。
- **C2**：不需要範例；前提用 use case 做不出來，或規則是宣告性質。照 D-065 第 13 點列在 `not_covered`。
- **D**：判斷不了，要負責人決定。

「紀錄」欄：`rules`＝寫在 `not_covered` 的 `rules`；`item`＝只在 `item` 的文字裡；**無**＝完全沒有提到。

### review-case（26）

| 規則 | 內容 | 類別 | 紀錄 | 理由 |
|---|---|:-:|:-:|---|
| RC-CLR-03 | 結案：`submissionId` 找不到 → `SUBMISSION_NOT_FOUND` | A | item | 傳一個不存在的 id 就做得出來，寫法同 `rejects_fix_of_an_unknown_submission`。`not_covered` 的理由是「與 RC-G-04 相同」，是選擇不寫，不是寫不出來 |
| RC-RDR-04 | 複審草稿：同上 | A | item | 同上。排在它前面的是「受指派的複審醫師」，由受派的醫師送出即可 |
| RC-SRR-04 | 提交複審：同上 | A | item | 同上 |
| RC-RVI-02 | 修正初審：同上 | A | item | 同上 |
| RC-RVR-03 | 修正複審：同上 | A | item | 同上 |
| RC-RVR-02 | 修正複審：操作者不是受指派的複審醫師 → `NOT_ASSIGNED_REREVIEWER` | A | item | 由同院區另一位複審醫師送出，寫法同 `rejects_rereview_submit_by_another_rereviewer`（RC-SRR-03） |
| RC-ACD-01 | 分派頁候選人：不是在職 → 不可選 | B | item | 候選人來自人員目錄的埠；執行器無法把 `returns` 轉成目錄項目，輸出又是最外層的清單，路徑語法指不到。**而且沒有找到對應的單元測試（2.5）** |
| RC-ACD-02 | 候選人：這個角色的指派不在 `allowedActions` | B | item | 同上的兩個缺口。有單元測試 |
| RC-ACD-03 | 候選人：複審候選人是本案的初審醫師 | B | item | 同上 |
| RC-ACD-04 | 候選人：複審候選人讀過完整初審 | B | item | 同上 |
| RC-STR-S4 | 複審草稿的 `basedOnScoreSheetVersionId` 是案件的評分表版本 | B | item | 沒有任何查詢輸出這個欄位。缺的是觀察的手段，不是格式 |
| RC-AUD-03 | 讀稽核紀錄不寫入讀取者紀錄、不遞增案件版本 | B | **無** | 讀取者紀錄與案件版本沒有查詢可以觀察。與 RC-RPT-13 同一類，但 `not_covered` 沒有寫 |
| RC-RPT-13 | 匯出不寫入讀取者紀錄、不遞增版本、不發事件 | B | rules | 同上。`not_covered` 寫「由既有的整合測試驗證（D-087 第 12 點）」。「不發事件」那一半能不能用 `emits: []` 寫，沒有試 |
| RC-INV-05 | 案件的初審醫師與複審醫師不是同一人 | C1 | **無** | `rejects_the_initial_reviewer_as_rereviewer`（RC-ARR-03）、`rejects_reassigning_the_initial_reviewer_as_rereviewer`（RC-RRR-04）已經驗到。反方向（把複審醫師改派成初審醫師）有沒有範例，沒有查 |
| RC-INV-06 | 案件沒有 `rereviewRequired`、`finalConclusion`、`ruleSnapshotRef` | C2 | item | 宣告性質。輸出端由 HTTP 契約的封閉形狀擋多出來的欄位；aggregate 內部有沒有這個屬性是實作 |
| RC-FIX-05 | 固定初審：提交還是草稿 | C2 | item | 草稿只在 `INITIAL_REVIEW_IN_PROGRESS` 出現，那時先被 RC-FIX-03 擋下。有單元測試 |
| RC-SUB-04 | 提交初審：草稿的答案不合法 | C2 | item | 初審草稿保存時就檢查（RC-DRF-04），做不出不合法的草稿。有單元測試 |
| RC-SBD-02 | 複審醫師讀別人的複審提交 | C2 | item | 改派只在複審開始前，目前的複審醫師不會遇到別人已提交的複審；範圍外的先被 RC-SBD-01 擋下 |
| RC-RVI-06 | 修正初審：提交不是目前有效的結果 | C2 | item | 已被取代的提交先被 `SUBMISSION_NOT_SUBMITTED` 擋下；要做出「已提交但不是目前有效」得直接改資料 |
| RC-RVR-07 | 修正複審：同上 | C2 | item | 同上 |
| RC-RDR-08 | 複審草稿：不是目前有效的複審結果 | C2 | item | 複審草稿只有開始複審時的那一份 |
| RC-SRR-08 | 提交複審：同上 | C2 | item | 同上 |
| RC-RVR-05 | 修正複審：操作者不是這份提交的醫師 | C2 | item | 前一步已經確認是受指派的複審醫師；改派只在複審開始前，所以受派的醫師就是提交者 |
| RC-RDR-06 | 複審草稿：操作者不是這份提交的醫師 | C2 | **無** | 與 RC-RVR-05 同一個道理（RC-RDR-03 先擋）。這是起草者的推論，`not_covered` 沒有寫 |
| RC-SRR-06 | 提交複審：同上 | C2 | **無** | 同上（RC-SRR-03 先擋） |
| RC-RPT-10 | 匯出：複審指派歷史不完整的案件，分數遮罩 | C2 | rules | 指派一定寫歷史，用 use case 做不出不完整的歷史 |

### review-submission（4）

| 規則 | 內容 | 類別 | 紀錄 | 理由 |
|---|---|:-:|:-:|---|
| RS-INV-01 | 提交建立為 `DRAFT`、`revisionNo = 1`；修正直接建立 `SUBMITTED` | C1 | **無** | `starts_the_initial_review`、`starts_the_rereview` 觀察到 `DRAFT`；`revises_a_submitted_initial_review` 斷言 `revisionNo: 2`、`status: SUBMITTED`。「`revisionNo = 1`」有沒有被直接斷言沒有逐一確認 |
| RS-INV-02 | 只有 `DRAFT` 能保存與提交；之後內容不再改變 | C1 | **無** | `rejects_rereview_draft_after_submit`（RC-RDR-07）、`rejects_rereview_submit_twice`（RC-SRR-07）；修正後舊的一份仍是原來的分數（`revises_a_submitted_initial_review` 的觀察） |
| RS-INV-05 | 每一份提交都有 `basedOnScoreSheetVersionId` | B | item | 與 RC-STR-S4 相同：沒有查詢輸出這個欄位 |
| RS-INV-06 | 初審草稿保存時計分；複審草稿不計分，是 null | A | **無** | 修正歷程對有權限的人輸出 `totalScore`。初審草稿的分數已有範例看得到（`examples.yaml` 第 1225 行附近）；複審草稿是 null 那一半用 `absent` 寫得出來，沒有找到現成的 |

### review-project（2）

| 規則 | 內容 | 類別 | 紀錄 | 理由 |
|---|---|:-:|:-:|---|
| RP-INV-04 | 未啟用的專案不得執行抽選 | C1 | rules | `sampling-batch` 的 `rejects_sampling_of_a_project_not_activated`（SB-EXE-01）已經驗到。`not_covered` 的理由「由抽選的 use case 執行，不在本次範圍」已經過期：抽選已立法 |
| RP-BND-03 | 綁定：評分表版本尚未發布 → 拒絕 | D | rules | 版本 id 在發布時才產生，拿不到「尚未發布的版本 id」。`not_covered` 寫要等「建立新的草稿版本」定案；D-094 已裁決不做。**這條規則現在可能永遠走不到**，要裁決是留著當防禦、還是刪掉 |

### sampling-batch（3）

| 規則 | 內容 | 類別 | 紀錄 | 理由 |
|---|---|:-:|:-:|---|
| SB-INV-01 | 各計數不得為負；選中不多於合格 | C2 | rules | 計數由母體的筆數算出，use case 做不出違反的情形 |
| SB-INV-02 | `COMPLETED`、`FAILED` 的批次內容不再改變 | C2 | rules | 抽選一次完成，沒有 use case 會修改已完成的批次 |
| SB-INV-05 | 只有 `RETRY` 的批次有 `retryOfBatchId` | C2 | rules | 重跑的成功路徑走不到（等母體來源的介接）。「一般批次沒有 `retryOfBatchId`」那一半，`manager_reads_the_full_detail` 有提到這個欄位，斷言的內容沒有確認 |

## 四、各類的統計

| 類別 | 條數 | 哪些 |
|---|---:|---|
| A 寫得出來 | 7 | RC-CLR-03、RC-RDR-04、RC-SRR-04、RC-RVI-02、RC-RVR-03、RC-RVR-02、RS-INV-06 |
| B 現在寫不出來 | 8 | RC-ACD-01～04（執行器與路徑語法）；RC-STR-S4、RS-INV-05（沒有查詢輸出）；RC-AUD-03、RC-RPT-13（副作用沒有查詢可以觀察） |
| C1 只差 `basis` | 4 | RC-INV-05、RS-INV-01、RS-INV-02、RP-INV-04 |
| C2 做不出來或宣告性質 | 15 | review-case 12、sampling-batch 3 |
| D 要裁決 | 1 | RP-BND-03 |
| 合計 | 35 | |

A 加 C1 共 11 條，補範例或補引用就能從清單上消失。之後剩 24 條，都需要「有理由的豁免」才能讓清單歸零。

## 五、待裁決

### U-1 A 類的 7 條要不要補範例

**建議：補。** 每一條都是既有範例換一個輸入的寫法。5 條「提交不存在」裡，3 條沒有找到明確的單元測試（2.5），目前可能沒有任何東西驗它們。要修法（`specs/review-case/examples.yaml`），加上程式若不符會有建構。

### U-2 C1 類的 4 條怎麼處理

| 選項 | 內容 |
|---|---|
| A | 在既有範例的 `basis` 加上不變量的 id |
| B | 不動，列為豁免 |

**建議 A。** 成本是每條改一行；好處是不變量與驗它的範例之間有機器看得到的連結。RP-INV-04 過期的 `not_covered` 理由同時刪掉。

### U-3 B 類的 8 條怎麼辦

分三種，建議各自處理：

| 哪些 | 缺什麼 | 建議 |
|---|---|---|
| RC-ACD-01～04 | 執行器把 `returns` 轉成埠的回傳型別；路徑語法選最外層的清單 | 另列一題擴充執行器。RC-ACD-01 先補單元測試，不必等 |
| RC-STR-S4、RS-INV-05 | 沒有查詢輸出 `basedOnScoreSheetVersionId` | 補一個輸出欄位要修法（規格與 HTTP 契約），建議等到真的需要時再立。**D-101 幫不上**：它的回應是 `{ caseId, scoreSheetVersionId, sections }`（D-101 第 6 點），`scoreSheetVersionId` 是案件的評分表版本，不是提交的 `basedOnScoreSheetVersionId` |
| RC-AUD-03、RC-RPT-13 | 讀取者紀錄與案件版本沒有查詢可以觀察 | 列為豁免，由整合測試負責；RC-AUD-03 補進 `not_covered` |

### U-4 C2 類與 `not_covered` 的寫法

現在 21 條的理由寫在 `item` 的自由文字裡，機器對不上（2.4）。

| 選項 | 內容 |
|---|---|
| A | 維持現狀 |
| B | 有規則 id 的一律改寫在 `rules`；`item` 只留給對不到規則的說明。同時補上 RC-RDR-06、RC-SRR-06 兩條沒有紀錄的 |

**建議 B。** 這是 U-5 的前提：機器要先能分辨「有理由的豁免」與「沒有人看過」。只改 `examples.yaml` 的 `not_covered`，不改格式；`review-submission` 沒有 `examples.yaml`，它的規則繼續寫在 `review-case` 的 `not_covered`（`rules` 能不能跨目錄，沒有確認）。

### U-5 `spec_lint` 要不要從「列出」改成「擋下」

`10-spec-format.md` 的決定 6 是「先只列出，第 4 期之後改為擋下」。第 4 期已完成。

| 選項 | 內容 |
|---|---|
| A | 維持只列出 |
| B | 擋下「沒有範例、也不在 `not_covered.rules`」的規則 |
| C | 擋下所有沒有範例的規則 |

**建議 B，在 U-1、U-2、U-4 做完之後。** C 做不到：C2 類的 15 條照 D-065 第 13 點就是不寫範例。B 的效果是之後新增規則時，要嘛有範例，要嘛留下一筆有人簽過的理由。改 `spec_lint.py` 要簽章。

B 擋不到的：理由寫得對不對、理由過期了沒有（RP-INV-04、RP-BND-03 就是過期的例子）、只涵蓋一部分的規則（2.4 第 2 點）。

### U-6 RP-BND-03 留不留

**沒有建議，請負責人決定。** 留著：它是一條防禦性的檢查，之後若有別的路徑能拿到未發布版本的 id 就會用到。刪掉：D-094 之後沒有任何路徑走得到，規格裡留一條驗不到的規則。兩種都要修法；刪掉還要動程式。動手前要先確認程式裡這個檢查是否真的走不到（2.5 沒有查這一條）。

## 六、建議總表

| 題 | 建議 | 要不要簽章 |
|---|---|---|
| U-1 | 補 7 條範例 | 要 |
| U-2 | 4 條在既有範例的 `basis` 補引用 | 要 |
| U-3 | 執行器的擴充另列一題；RC-ACD-01 先補單元測試；其餘列為豁免或等 D-101 | 單元測試不用；其餘要 |
| U-4 | 有規則 id 的理由一律寫在 `rules`，補上兩條沒有紀錄的 | 要 |
| U-5 | U-1、U-2、U-4 之後，擋下「沒有範例、也不在 `not_covered.rules`」的規則 | 要 |
| U-6 | 請負責人決定 | 要 |

U-1、U-2、U-4 都是改 `specs/` 底下的 `examples.yaml`，可以併成同一個修法 PR。

## 七、起草時沒有確認的

1. 沒有試寫任何範例。A 類「寫得出來」是對照既有範例的寫法判斷的；規則的順序是讀規格，沒有對照程式。
2. C2 類「做不出來」是讀 `not_covered` 的理由與規則的順序判斷的。RC-RDR-06、RC-SRR-06 是起草者自己的推論。
3. 2.5 的白箱測試只看了方法名稱與錯誤代碼，沒有打開測試讀斷言；兩個參數化測試的情境清單沒有看；整合測試沒有看。「沒有找到」不等於沒有。
4. RC-INV-05 反方向（把複審醫師改派成初審醫師）有沒有規則與範例，沒有查。
5. RS-INV-01、RS-INV-02 的 C1 判斷只確認了有相關的範例，沒有逐句對照不變量的每一個子句。
6. `not_covered.rules` 能不能放另一個目錄的規則 id，沒有確認（`spec_lint` 的檢查用的是 `all_ids`，沒有追它的範圍）。
7. #218（D-101）新查詢的輸出欄位：起草時沒有讀；主線 session 事後依 #218 分支上的 D-101 第 6 點補上（U-3 的表）。
8. 2.4 第 2 點「只涵蓋一部分的規則」只列了 `not_covered` 自己承認的 6 條。其他被引用、但範例比規則窄的規則，這次沒有找。
9. 本草稿沒有加進 `docs/harness/README.md` 的索引。

## 八、裁決（2026-11-29）

負責人 2026-11-29 回覆「U-1～U-6 同意補範例」。

| 題 | 解讀 | 狀態 |
|---|---|---|
| U-1 | 補 A 類 7 條的範例 | 照建議 |
| U-2 | C1 類 4 條在既有範例的 `basis` 補引用；刪掉 RP-INV-04 過期的 `not_covered` | 照建議 |
| U-3 | B 類 8 條：照原建議（執行器的擴充另列一題、RC-ACD-01 先補單元測試、其餘列為豁免） | 2026-11-29 確認照建議 |
| U-4 | 有規則 id 的理由一律寫在 `not_covered.rules`，補上 RC-RDR-06、RC-SRR-06 等沒有紀錄的 | 照建議 |
| U-5 | U-1、U-2、U-4 之後，`spec_lint` 擋下「沒有範例、也不在 `not_covered.rules`」的規則 | 照建議 |
| U-6 | RP-BND-03：留著，當作防禦性的檢查，理由改寫後寫進 `not_covered.rules` | 2026-11-29 確認 |

U-1、U-2、U-4 改 `specs/` 底下的 `examples.yaml`，U-5 改 `harness-core/spec_lint.py`，都要簽章。照草稿第六節，前三者併成一個修法 PR；U-5 是閘門的修改，在它之後。

### 寫修法 PR 時與草稿不同的地方（2026-11-29）

- **RS-INV-01 不是「只差 `basis`」。** 草稿第三節把它歸為 C1，但 `starts_the_initial_review`、`starts_the_rereview` 都沒有斷言 `DRAFT` 或 `revisionNo: 1`（第七節第 5 項已經提醒沒有核對）。修法 PR 改為新增一個範例 `a_started_initial_review_is_a_first_draft_scored_zero`，並把 RS-INV-01 加到真的斷言了「修正直接建立 SUBMITTED」的 `revises_a_submitted_initial_review`。
- RS-INV-06 的範例分成兩個：初審草稿建立時是 0（與上一個範例合併）、複審草稿沒有分數（`a_rereview_draft_is_not_scored`）。
- 所以新範例是 8 個，不是 7 個。
- 後端測試擋下 `a_rereview_draft_is_not_scored`：複審草稿保存之後分數是 0，不是 null。凍結在已知失敗清單，記成漏網紀錄 E-12（在 #221）。
