# 工作交接：2026-12-05 閘門實驗與六項弱點的回應（D-124～D-127、D-129）

> 交接負責人：Claude Code（2026-12-05 做閘門實驗的 session）。
> 事實的權威來源依序是：`docs/01-requirements/decision-log.md`、GitHub PR 與 CI 紀錄、`docs/harness/25-topic-backlog.md`。本文件與它們衝突時，以它們為準。
> 寫的時候 `main` = `a181f18`（#299）。上一份交接是 `2026-12-04-law-chain-cleared-and-builds.md`（停在 #268 前後）；#269～#286 的經過沒有獨立的交接文件，見題目清單的「已完成」與各裁決。
> **同一天有另一個 session 在做別的題目**（#289、#292、#293、#295、#297、#299，D-128 與草稿 77、79）。那些不在本文件的範圍，本文件只在會互相影響的地方提到。

## A. 一眼看完

- **修法鏈是空的。** D-124～D-129 全部在 `main` 生效。寫的時候沒有開著的 PR（以 GitHub 為準）。
- **這個 session 做的事**：題目清單第 3 題（及格線對新的偵測器重做）與第 5 題（植入測試）。做了一輪閘門實驗，找到六項閘門自己的弱點，全部有回應，都已合併。
- **題目清單第 3、5 題都做完了。** 第 3 題的那一列還留在「還沒做完的題目」的表裡，沒有搬到「已完成」（見第 E 節）。
- **這條線上沒有已裁決、還沒做的工作。** 下一步要負責人從題目清單「還沒有立題的事項」挑。
- 開發分支 `claude/sharp-volta-hndq5p` 與 `main` 相同（只多這份交接文件）。

## B. 閘門實驗的結果與回應

完整的紀錄在 `docs/review/gate-experiments-2026-12-05.md`（九節）。弱點照文件分工記在 `docs/harness/03-harness-plan.md`「閘門實驗（2026-12-05）與沒有擋下的四項」與「同日補做：D-105 的跳過條件」。

| 實驗 | 結果 |
|---|---|
| 2026-11-27 之後新增的偵測器，弄壞 11 組 | 全部擋下 |
| 判決程式 4 組 | 全部擋下 |
| 植入 10 個錯 | 擋下 8 個；B02 的位置有第二層相同的檢查（不算漏網）；**B07 是真的漏網** |
| 2026-11-27 的 26 組重跑 | 結果相同（G01、J14 沒擋下，J12 只被間接擋下） |
| 及格線第 2 項（改律法沒有核准） | 另一個 session 在有 `ssh-keygen` 的機器上補做（#289），8 組擋下 |
| D-105 的跳過條件，14 種 PR | 12 個相符；S12、S13 動到前端卻判成跳過；判斷沒有測試 |

| 弱點 | 回應 | 裁決 | PR |
|---|---|---|---|
| B07：HTTP 回應的時間不帶時區，建置通過 | HTTP 契約新增型別 `datetime`；`text`／`id` 的值看起來是時間就算違反 | D-124 | #287 |
| G01：建置的測試閘門被改成不擋 | 判定搬到 `buildSrc`（`gate.TestGate`）並加測試；CI 多一步「放一個會失敗的測試，建置必須失敗」 | D-125 | #288 |
| J14、J12：範例列出但不執行 | 執行器留下執行紀錄；建置核對列出的每個測試、規格裡的每個範例都在紀錄裡；CI 的自我測試 | D-126 | #290 |
| V01b：以整個目錄登記的範圍新增檔案不擋 | 涵蓋清單全部逐檔登記（六個目錄展開成 62 行） | D-127 | #294 |
| S12、S13：前端的檔案搬出去、中文檔名被判成沒動到前端 | 判斷的指令加上 `--no-renames` 與 `core.quotePath=false` | D-129 | #298 |
| `frontend-check` 的判斷沒有測試 | 情境腳本 `.github/workflows/frontend_scope_cases.py`，`frontend-check` 每次對那一段跑 14 個情境 | D-129 | #298 |

草稿：`docs/harness/74`（D-124）、`75`（D-125）、`76`（D-126）、`78`（D-129）。D-127 沒有草稿，經過在裁決本身。

## C. 這個 session 的 PR

| PR | 內容 | 類別 | 結果 |
|---|---|---|---|
| #287 | D-124 HTTP 契約的 `datetime` 型別 | 修法 | 合併 |
| #288 | D-125 建置的測試閘門要有自己的測試 | 修法 | 合併 |
| #290 | D-126 列出的驗收範例必須真的執行 | 修法 | 合併 |
| #291 | D-127 照「接受現狀」草擬的版本 | 修法 | **關閉、沒有合併**（負責人改選逐檔登記） |
| #294 | D-127 涵蓋清單全部逐檔登記 | 修法 | 合併 |
| #296 | 實驗紀錄第九節、草稿 78、題目清單更新 | 文件 | 合併 |
| #298 | D-129 前端檢查的跳過條件 | 修法 | 合併 |

每一張修法 PR 都沒有對應的建構 PR（動到的全是律法路徑）。

## D. 之後接手的人要知道的

### 現在生效、會影響日常工作的規則

1. **問題側新增任何檔案都要先修法**（D-127）。`law/coverage.txt` 不再有目錄的列；在 `domain`、`application`、`interfaces`、`reporting` 新增檔案而沒有先把它登記進清單，`law-check` 會判為未通過。登記是修法 PR，要簽章。修改已登記的檔案不受影響。
2. **HTTP 契約的時間欄位要寫 `datetime`**（D-124）。寫成 `text` 或 `id` 而實際的值看起來是時間，比對器會報違反。
3. **驗收範例不能只列不跑**（D-126）。新增範例的讀法或改 `AcceptanceExamplesTest` 時，執行紀錄（`build/reports/acceptance/executed-examples.txt`）必須涵蓋規格裡的每個範例。
4. **改 `frontend-check.yml` 的判斷，要同時顧情境腳本**（D-129）。兩個檔案都在 `.github/workflows/`，都是律法路徑。

### 閘門的自我測試在哪裡

| 自我測試 | 位置 | 只在哪裡跑 |
|---|---|---|
| `gate.TestGateTest`、`gate.SpecExamplesTest` | `services/quality-inspection-service/buildSrc/` | 每次建置（本機與 CI） |
| 放一個會失敗的測試，建置必須失敗（`GATE_SELFTEST=fail`） | `backend-check.yml` 的「gate self-test」 | CI 的 Linux job |
| 第一個範例只列不跑，建置必須失敗（`GATE_SELFTEST=skip-example`） | `backend-check.yml` 的「gate self-test (examples)」 | CI 的 Linux job |
| 判斷 PR 有沒有動到前端的 14 個情境 | `frontend-check.yml` 的「detect frontend changes (self-test)」 | CI |

### 還守不到的（各裁決的 Evidence 都有寫）

- 故意同時改偵測器與它的測試擋不下；靠的是兩邊都是律法路徑、要簽章。
- 自我測試的 CI 步驟只在 Linux job。
- 矩陣的範例只比數目，不比每一列的內容。
- `frontend-check` 後面兩步的 `if: steps.scope.outputs.e2e == 'true'` 被改掉，情境腳本看不到。
- 每個偵測器只弄壞一兩處，不是窮舉；植入的錯是執行的人挑的位置。

### 重跑實驗的工具

| 工具 | 用途 |
|---|---|
| `docs/review/tools-2026-12-05/gate_experiments.py` | 弄壞偵測器、植入錯的驅動腳本（在獨立的 worktree 裡做，不提交） |
| `docs/review/tools-2026-12-05/law_signature_experiments.sh` | 及格線第 2 項（另一個 session 寫的，需要 `ssh-keygen`） |
| `.github/workflows/frontend_scope_cases.py` | D-105／D-129 的情境，repo 根目錄直接執行 |

`docs/review/tools-2026-12-05/frontend_scope_cases.py` 是起草時的版本，內容與上面那一份幾乎相同；現行的是 `.github/workflows/` 那一份。

### 環境

- 後端：`JAVA_HOME` 指到 JDK 17，`./gradlew cleanTest check` 約 2 分半。本機的 Gradle 輸出中文會變成 `?`，CI 上正常。
- 這個 session 的機器沒有 `ssh-keygen`：`harness-core/tests` 有 34 個簽章驗證的測試在本機是 error，CI 上通過。
- `docs/review/tools-2026-11-28/standalone-actor-switch.patch` 是實測用的暫時修改，不要提交。

## E. 沒做完、等負責人決定的

1. **題目清單的三處小落差**（純文件，還沒改）：
   - 「已完成」表裡 D-129 那一列的 PR 欄寫的是「修法 PR（一張，不需要建構）」，應該是 #298。
   - 第 3 題的那一列還在「還沒做完的題目」，下一步欄寫「做完（D-129 的修法 PR 合併之後）」；#298 已合併，可以搬到「已完成」。第 5 題的那一列同樣已做完。
   - 「最後整理」那一行停在 `6893d4b`（#295）。
2. **下一個題目**：題目清單「還沒有立題的事項」的 13 項，每一項都還沒有裁決要不要做。另一個 session 已經動到其中幾項（第 1 項有草稿 79 與 #299，第 11 項由 #297 做完），挑之前先看題目清單的現況。
3. **`docs/harness/README.md` 的草稿索引沒有 77 那一列**（另一個 session 的草稿，這個 session 沒有補）。

## F. 流程上這次學到的

- **閘門自己的弱點記在 `03-harness-plan.md`，不記在 `12-escaped-defects.md`**。後者只記「閘門是綠的時候找到的程式缺陷」。照各文件自己寫的分工放。
- **建議放檔案的位置之前，先讀那個目錄自己的規則**。草稿 78 的 F-4 原本建議放 `harness-core/ci/`，起草修法時才發現違反 `harness-core/README.md`（不含專案專屬的內容、不得引用目錄外的路徑），回頭請負責人改選。
- **PR 的狀態要看 `state`，不是 `mergeable_state`**。這個 session 把一張已關閉的 PR 回報成「還開著、有衝突」。
- **修法 PR 簽章之前先併入最新的 `main`**。必要檢查是 strict，簽完之後 `main` 又前進就得再併、再簽。同一天有兩個 session 在合併時特別容易發生。
- **修法 PR 的修法紀錄 `paths` 要涵蓋每一個改到的律法路徑**，包含 `harness-core/README.md` 這種順手補一句的檔案。
- **兩個 session 同時改 `25-topic-backlog.md` 會衝突**。只改自己題目的那幾列，別的列留給負責那一題的 session。
