# 草稿 103：每支命令的授權拒絕都要有範例（把 D-152 擴到命令）

狀態：**已裁決**（負責人 2026-12-12：「全部照建議」）。條文是 D-156，由修法 PR #397 帶入。**C-3 的豁免方式與本草稿寫的不同**：本草稿說「沒有任何成功規則的 use case 不要求」，實作時發現 30 支命令裡 23 支沒有明寫成功的規則，照這個條件檢查會失去作用；改成在 `not_covered` 明確登記（見 D-156 第 3 點，待負責人在修法 PR 上確認）。第 1.6 節「它沒有任何結果是成功的規則」那句話對 23 支命令都成立，不是 `RetrySamplingBatch` 獨有。本文件不是律法。

來源：負責人 2026-12-12「同意 M1 的建議」。M-1 是草稿 102 的題目：變異測試顯示命令的授權檢查被拿掉時，驗收範例多半不會變紅。建議是「把 D-152 的檢查擴到命令，補範例，另開一份草稿盤點」。本文件就是那份盤點。

D-152 第 7 點：「範圍只有查詢。命令沒有盤點過，不在這次。」

## 一、查到的事實（2026-12-12，`main` = `575f0b86`）

### 1.1 盤點的做法

把 `spec_lint.py` 的 D-152 檢查在一份暫時的複本裡改成對命令執行（只改一行的條件），其餘不動。所以「有沒有範例」的認定方式與 D-152 對查詢的完全相同：範例的 `when`、`observe` 執行這支 use case、結果是被那個代碼拒絕。

| 項目 | 數量 |
|---|---|
| 命令（`kind: command`） | 30 支：`review-case` 19、`review-project` 6、`sampling-batch` 2、`score-sheet` 3 |
| 命令 × 授權的前置檢查（`guards` 裡錯誤代碼屬於 `denied` 的） | 59 組 |
| 有「這支命令被這個代碼拒絕」的範例 | 17 組 |
| 沒有 | **42 組**：角色不符 20、院區不符 22 |

每支命令的 `actor.roles` 都只有一個角色（`HOSPITAL_MANAGER`、`REVIEWER`、`REREVIEWER` 其中之一），所以「角色不符」在每一支命令都觸發得了。D-152 第 3 點那種「五個角色都允許、寫不出拒絕」的情形，命令沒有。

草稿 102 寫的是 21 支沒有角色不符的範例、23 支沒有院區不符的範例，各比這裡多 1。差別是算法：草稿 102 只算 `run` 步驟與矩陣，這裡照 `spec_lint` 的認定（含 `observe`）。以這裡為準。

### 1.2 沒有範例的 42 組

| Aggregate | 命令 | 角色不符 | 院區不符 |
|---|---|---|---|
| `review-case` | `StartInitialReview`、`SaveInitialReviewDraft`、`SubmitInitialReview`、`FixInitialReview`、`ReviseInitialReview` | 沒有 | 沒有 |
| `review-case` | `StartRereview`、`SaveRereviewDraft`、`SubmitRereview`、`CloseRereview`、`ReviseRereview` | 沒有 | 沒有 |
| `review-case` | `SendToRereview`、`AssignRereviewer`、`ReassignRereviewer`、`ReopenInitialReview`、`CancelReviewCase`、`CloseWithoutRereview` | 沒有 | 沒有 |
| `review-case` | `ReassignReviewCase`、`ReturnInitialReview` | 有 | 沒有 |
| `review-project` | `PublishReviewProjectVersion`、`ActivateReviewProject`、`DeactivateReviewProject` | 沒有 | 沒有 |
| `review-project` | `UpdateReviewProjectDraft` | 沒有 | 有 |
| `score-sheet` | `PublishScoreSheetVersion` | 有 | 沒有 |

授權的前置檢查都有範例的 7 支：`AssignReviewCase`、`CreateReviewProject`（只有角色一條）、`BindScoreSheetToProject`、`ExecuteSampling`、`RetrySamplingBatch`、`CreateScoreSheetDraft`、`UpdateScoreSheetDraft`。

醫師操作的 10 支命令（初審 5 支、複審 5 支）一個授權拒絕的範例都沒有。

### 1.3 現在的閘門為什麼沒有擋

與草稿 100 寫的相同：`spec_lint` 只要求共用的前置檢查（例如 RC-G-01）的 id 出現在任何一個範例的 `basis`。RC-G-01、RC-G-03 早就被 `AssignReviewCase` 等範例引用，所以其他 18 支命令有沒有自己的範例，檢查看不出來。

### 1.4 試寫與執行（在獨立的工作目錄，沒有推送）

把 42 組全部寫成範例，實際執行：

| 項目 | 結果 |
|---|---|
| `spec_lint` | 通過，五個 aggregate 問題 0 個 |
| 驗收範例 | 725 個（原本 683 個加 42 個），0 失敗 |
| 改過條件的 D-152 檢查對命令再跑一次 | 拒絕的部分 0 個問題；只剩 1.5 節那一筆 |

所以 **42 組全部觸發得了，程式都做對了**，沒有找到缺陷，不記漏網。沒有「觸發不了、要豁免」的情形。

寫法：

- 角色不符：醫師的命令用 `manager_h1`，管理者的命令用 `reviewer_h1`。
- 院區不符：管理者的命令用 `manager_h2`；醫師的命令用 `dual_role_h2`（別的院區、同時有初審與複審兩個角色）。沒有新增操作者。
- 準備步驟用既有的 fixture，擺在這支命令本來可以成功的狀態，讓被拒絕的原因只可能是授權。

### 1.5 弄壞實驗

把四個授權的呼叫註解掉，再跑驗收範例：

| 拿掉的呼叫 | 變紅的範例 |
|---|---|
| `CancelReviewCaseUseCase` 的角色檢查 | `rejects_cancel_review_case_by_an_actor_without_the_role` |
| `ReviseInitialReviewUseCase` 的院區檢查 | `rejects_revise_initial_review_across_hospitals` |
| `ActivateReviewProjectUseCase` 的角色檢查 | `rejects_activate_review_project_by_an_actor_without_the_role` |
| `ActivateReviewProjectUseCase` 的院區檢查 | `rejects_activate_review_project_across_hospitals` |

725 個裡變紅的正好是這 4 個，都是新寫的；原本的 683 個沒有一個變紅。這同時確認了缺口（原本的範例守不住）與補法有效。實驗後程式已還原。

第二列順帶回答了草稿 102 第 3.1 節留下的一個問題：`ReviseInitialReview` 的院區檢查被拿掉時兩輪測試都沒有變紅，當時不確定是不是等價變異。它不是：有了範例就會變紅。

### 1.6 允許的角色（D-152 第 4 點對應的部分）

D-152 另要求查詢的每個允許角色各有一個「只有這個角色的操作者成功執行」的範例。對命令跑同一項檢查，30 支裡只有 1 支沒有：

- `RetrySamplingBatch`：規格寫明「目前沒有任何行為會產生失敗的批次，所以只立法走得到的檢查」。它沒有任何結果是成功的規則，成功的範例寫不出來。

## 二、要裁決的題目

題號只在本文件有效。

| 題號 | 內容 | 選項 | 建議 |
|---|---|---|---|
| C-1 | 偵測器 | A `spec_lint` 的 D-152 第 1 項檢查（每一條授權的前置檢查都要有「這支 use case 被拒絕」的範例）擴到命令。B 不加檢查，只補範例 | **A**。只補範例的話，下一支新命令又會漏 |
| C-2 | 補範例 | 補 1.2 節的 42 個（已試寫，全部通過） | 照補 |
| C-3 | 允許的角色（D-152 第 2 項檢查）要不要也擴到命令 | A 擴，並加一條：沒有任何成功規則的 use case 不要求（目前只有 `RetrySamplingBatch`）。B 不擴 | **A**。現在 29 支都已經符合，不用補範例；擴了之後查詢與命令是同一套規則，新命令也會被要求 |
| C-4 | 被拒絕的角色、別的院區的其他角色要不要逐一要求 | A 逐一。B 一支命令一個代表就算數 | **B**，與 D-152 第 5、6 點相同：檢查是共用的同一段判斷，記為接受的風險 |
| C-5 | 分批 | 一張修法 PR：檢查與它的測試、說明文件、42 個範例、裁決條文。範例都是綠的，沒有建構 PR | 照這樣 |
| C-6 | 設定檔 | A 沿用 `role_denied_code`，啟用後查詢與命令都檢查。B 另加一個鍵讓命令可以分開啟用 | **A**。`harness-core` 的說明要改寫成「每支 use case」 |

## 三、這樣做守不到的

與 D-152「守不到的」相同，換成命令：

- 只檢查規格寫了的拒絕。規格本身少一條前置檢查，看不出來。
- 同一個錯誤代碼來自命令自己的規則時分不出來。命令自己的授權規則（`NOT_ASSIGNED_REVIEWER`、`NOT_SUBMISSION_OWNER` 等）是規則不是前置檢查，由 D-103「每條規則要有範例」管，不在這次。
- 被拒絕的角色與別的院區的角色只有代表（C-4）。
- 多角色的操作者不檢查。
- 前置檢查的順序不檢查（`guard_order` 只給人看）。範例擺在會成功的狀態，所以順序錯了多半仍會被別的範例發現，但沒有保證。

## 四、做完之後怎麼確認

- 修法 PR 上：`spec_lint` 的新檢查在加範例之前應該擋下正好 42 組；加完之後通過。
- 重跑變異測試的 `examples` 那一輪：草稿 102 的「拿掉授權呼叫、範例殺不掉」48 個應該明顯下降。剩下的預期是查詢上「所有角色都允許」的角色檢查（等價變異）與 `GetSubmissionDetail` 的讀取範圍檢查（草稿 102 第 3.1 節，還沒有判讀）。這一步等負責人的開發環境跑完這一輪再比。

## 五、限制

- 試寫的 42 個範例在這個工作階段的暫存目錄，沒有推送。裁決後我會在修法 PR 的分支上重寫（或套用同一份修改）並重新執行，不會直接沿用沒有重跑過的結果。
- 弄壞實驗只做了 4 個呼叫，不是 42 組逐一做。
- 沒有逐一讀 30 支 use case 的程式確認前置檢查的順序與規格的 `guards` 一致。
