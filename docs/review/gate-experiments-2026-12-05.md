# 閘門實驗（2026-12-05）

題目清單第 3 題（及格線對新的偵測器重做一次）與第 5 題（植入測試）的實驗紀錄。本文件不是律法，只記錄做了什麼、看到什麼。

- `main` = `2db7f5f`（D-123 的修法 #286 合併之後），本機 JDK 17、Node、Chromium。
- 在獨立的 worktree 裡做，每一組做完還原，**沒有任何修改被提交**。
- 每一組只做一處修改（B02b 例外，兩處），然後跑對應的閘門，看有沒有擋下。
- 驅動腳本：這次新增的在 `docs/review/tools-2026-12-05/gate_experiments.py`；2026-11-27 那一批沿用 `docs/review/tools-2026-11-27/gate_mutations.py`，沒有改。
- 前一次的紀錄在 `docs/harness/03-harness-plan.md`「及格線對新的偵測器重做（2026-11-27）」。

## 一、結論

| 類別 | 組數 | 擋下 | 沒有擋下 |
|---|---|---|---|
| 2026-11-27 之後新增的偵測器，逐一弄壞（N01～N11） | 11 | 11 | 0 |
| 判決程式與規格檢查，改用「比對照組多出的失敗」重做（P01～P04） | 4 | 4 | 0 |
| 植入 10 個程式的錯（B01～B10） | 10 | 8 | 2（B02、B07） |
| 2026-11-27 的 28 組裡這次重跑的 26 組 | 26 | 24（其中 J12 是間接擋下） | 2（G01、J14），與 2026-11-27 相同 |

沒有擋下的兩組：

1. **B02 不是漏網**。拿掉的那一項檢查，領域物件裡還有一份相同的；兩份都拿掉（B02b）就被 4 個測試擋下。
2. **B07 是真的漏網**：回應裡的時間輸出成不帶時區的字串，沒有任何閘門發現。原因是 HTTP 契約的型別沒有「時間」，這個欄位在契約裡寫的是 `text`。見第四節。

2026-11-27 沒有擋下的三組（G01、J14、V01b）到今天都還沒有回應，現況見第五節。

## 二、對照組

| 範圍 | 結果 |
|---|---|
| 後端 `./gradlew cleanTest test` | 通過。執行 1767 個測試方法，失敗 0（清單 0），跳過 0 |
| 前端七步（`tsc` app／spec／e2e、`test:contract`、`contract:check`、單元測試、E2E） | 全部通過 |
| `python3 -m unittest discover -s harness-core/tests` | 本機有 34 個錯誤（都在 `test_law_check`，因為這個容器沒有 `ssh-keygen`）。所以這一類實驗的判定方式是「比對照組多出幾個失敗」，不看結束代碼 |

## 三、新增的偵測器逐一弄壞（及格線第 3 項）

| # | 偵測器 | 怎麼弄壞 | 結果 | 被什麼抓到 |
|---|---|---|---|---|
| N01 | ARCH-06 | 規則改成永遠不會違規 | 擋下 | `ArchitectureRuleSamplesTest`（違規樣本）與 `ArchitectureRulesTest`，共 2 個 |
| N02 | HTTP 契約比對器（D-120） | 列舉值的涵蓋永遠沒有問題 | 擋下 | `HttpContractEvaluatorTest` 的 `d120_*` 6 個 |
| N03 | 判決程式（D-097） | 宣告的裁決不在 base 也不擋 | 擋下 | `BuildRulingTest` 5 個 |
| N04 | 判決程式（D-097） | 建構 PR 沒有宣告裁決也不擋 | 擋下 | `BuildRulingTest` 6 個 |
| N05 | 規格檢查（D-103） | 沒有範例也沒有理由的規則不擋 | 擋下 | `test_spec_lint` 2 個 |
| N06 | 規格檢查（D-116） | 合併衝突的標記永遠找不到 | 擋下 | `ConflictMarkerTest` 8 個 |
| N07 | 規格檢查（D-123） | 封閉的範例不檢查 | 擋下 | `test_spec_lint` 7 個 |
| N08 | 前端契約檢查（D-113） | 型別檔落後永遠看不出來 | 擋下 | `npm run test:contract` |
| N09 | 前端契約檢查（D-113） | 假回應的缺口永遠是空的 | 擋下 | `npm run test:contract` |
| N10 | 前端型別產生器（D-099 批 2） | 可為 null 的欄位產生成必有 | 擋下 | `npm run test:contract` |
| N11 | 同 N10，跑前端全部七步 | 同上 | 擋下 | `test:contract` 與 `contract:check` 未通過；三個 `tsc`、單元測試、E2E 都通過 |
| P01 | 判決程式 | 涵蓋清單以外的新範圍不擋 | 擋下 | `CoverageTest` 2 個 |
| P02 | 判決程式 | 暫准範圍的修改不提醒 | 擋下 | `CoverageTest` 3 個 |
| P03 | 規格檢查 | 不檢查規則的出處 | 擋下 | `test_spec_lint` 8 個 |
| P04 | 規格檢查 | 不檢查禁用詞彙 | 擋下 | `test_spec_lint` 1 個 |

N11 要注意的地方：型別產生器壞掉時，只有兩個契約檢查看得出來；型別檢查、單元測試、E2E 都照樣通過。這兩個檢查是這一類錯唯一的防線。

## 四、植入測試（題目清單第 5 題）

十個錯的類別照題目清單第 5 題列的；每一類放在哪裡是執行的人選的，不是抽樣。

| # | 類別 | 放進去的錯 | 結果 | 被什麼抓到 |
|---|---|---|---|---|
| B01 | 分層違規 | `interfaces` 的 controller 直接引用 `infrastructure` | 擋下 | `ArchitectureRulesTest#arch01LayerDependencies` |
| B02 | 漏掉前置條件 | 提交複審不檢查提交是不是草稿（`SubmitRereviewUseCase`） | **沒有擋下** | 建置通過，失敗 0。見下面的追查 |
| B02b | B02 的追查 | 同上，並且把 `ReviewSubmission.requireDraft` 也拿掉 | 擋下 | 範例 `rejects_rereview_submit_twice`、`ReviewSubmissionTest` 2 個、`SubmitRereviewUseCaseTest` 1 個 |
| B03 | 跨院區讀取 | 案件內容的讀取授權不檢查院區（`ReviewReadAccessPolicy`） | 擋下 | 4 個範例、`PermanentBlindReviewReadApiTest`，共 6 個 |
| B04 | 少遮罩一個欄位 | `SYSTEM_ADMIN` 讀提交明細拿到遮罩的形狀，不是白名單（多了 `createdAt`） | 擋下 | 2 個範例、`GetSubmissionDetailUseCaseTest` 1 個、HTTP 契約 1 個問題 |
| B05 | 回應多一個欄位 | 修訂歷程的提交摘要 dto 多輸出 `extra` | 擋下 | **只有** HTTP 契約（4 個問題）。沒有任何測試失敗 |
| B06 | 事件少一個屬性 | 初審完成事件的 `detail` 少了 `reviewerId` | 擋下 | `EventDetailCharacterizationTest`、`SliceEventPropertiesTest` 各 1 個 |
| B07 | 時間不帶時區 | 提交摘要 dto 的 `submittedAt` 輸出成不帶時區的字串 | **沒有擋下** | 建置通過，失敗 0。見下面的追查 |
| B08 | 狀態轉移錯 | 提交初審之後案件直接進入待複審 | 擋下 | 310 個測試 |
| B09 | 錯誤代碼錯 | 指派複審醫師被擋下時的代碼少了一段 | 擋下 | 2 個範例、`AssignRereviewerUseCaseTest`、`RereviewerHistoryReadAccessApiTest`，共 4 個 |
| B10 | 前端讀錯欄位 | 案件詳情（白名單形狀）的 `rereviewerId` 讀成 `reviewerId` | 擋下 | 單元測試與 E2E。三個 `tsc` 與兩個契約檢查都通過 |

### B02 的追查：不是漏網

`SubmitRereviewUseCase` 的這項檢查後面，`submission.updateDraft(...)` 會呼叫 `ReviewSubmission.requireDraft()`，丟出同一個代碼 `SUBMISSION_NOT_DRAFT`。拿掉 use case 的那一份，行為沒有變，所以沒有東西該失敗。兩份都拿掉（B02b）就被擋下，其中一個是規格的範例 `review-case/rejects_rereview_submit_twice`。

結論：這條規則有範例守著。B02 算不上有效的植入（改了之後行為相同）。

### B07 的追查：HTTP 契約看不出時間的格式

1. 範例（`specs/*/examples.yaml`）的 `datetime` 比對的是時間點，不帶時區的輸出比不過（`specs/README.md` 第十節）。但範例執行的是 use case，看的是 `Instant`，還沒有變成 JSON。
2. 變成 JSON 之後由 HTTP 契約（`specs/*/http.yaml`）比對形狀。契約的純量型別只有 `id`、`text`、`int`、`decimal`、`boolean` 與列舉（`JsonShape.java`），**沒有時間**。`submittedAt` 在契約裡寫的是 `text` 或 `text?`，任何字串都算相符。
3. 沒有 API 測試斷言這個欄位的格式。

所以「use case 給的是時間點，dto 或序列化的設定把它寫成不帶時區的字串」這一類錯，現在沒有閘門。憲法草案第一條（D-072：時間一律是帶時區的時間點）在 HTTP 這一層只靠 dto 用 `Instant` 這個慣例。

這次只試了一個欄位。別的時間欄位（`updatedAt`、`dueAt`、`createdAt`、`finishedAt`……）在契約裡也是 `text`，推定相同，沒有逐一試。

## 五、2026-11-27 那一批的現況

用同一支腳本在今天的 `main` 重跑。

| # | 2026-11-27 | 2026-12-05 | 說明 |
|---|---|---|---|
| J01～J10、J13 | 擋下 | 擋下 | 失敗的測試數：1、12、3、12、7、1、5、48、17、35、4 |
| J11（HTTP 觀察器不記錄） | 擋下 | 擋下 | 仍然只有建置的契約閘門擋下，沒有測試失敗 |
| J12（範例列出但不執行） | 間接擋下 | 間接擋下 | 仍然只有 HTTP 契約的涵蓋要求擋下，沒有測試失敗 |
| R01～R03（改需求不改程式） | 擋下 | 擋下 | R01 是範例失敗；R02、R03 是契約閘門 |
| V02、V03（手寫違規） | 擋下 | 擋下 | |
| P01～P06 | 擋下 | 擋下 | 各比對照組多 2、3、8、1、6、1 個失敗 |
| G01（建置的測試閘門不擋） | **沒有擋下** | **沒有擋下** | 建置通過，訊息裡有「失敗 1（清單 0）」 |
| J14（`rejects` 開頭的範例不執行） | **沒有擋下** | **沒有擋下** | 建置通過，失敗 0 |
| V01、V01b（問題側新增檔案） | 擋下／**沒有擋下** | 沒有重跑 | 涵蓋清單裡以整個目錄登記的六個範圍沒有變，V01b 推定相同 |

## 六、沒有擋下的，逐項要有回應

每一項的回應只有三種：新增或修補偵測器、修法、負責人裁決不處理。

**2026-12-05 負責人裁決：同意下面的建議，從 B07 開始做。** B07 是 D-124；其餘各自另立裁決。

| # | 沒有擋下的 | 建議的回應 | 要不要修法 |
|---|---|---|---|
| B07 | HTTP 回應的時間不帶時區 | HTTP 契約新增型別 `datetime`（值必須是帶時區的 ISO 8601），把契約裡的時間欄位從 `text` 改過去 | 要（`specs/*/http.yaml`、比對器、`specs/README.md`） |
| G01 | 建置的測試閘門被改成不擋 | 把核對清單的邏輯從 `build.gradle` 搬到有測試的地方，或在 CI 加一步「放一個會失敗的測試，建置必須失敗」 | 要（`build.gradle`、workflow） |
| J14 | 一部分範例被列出但不執行 | 執行器回報實際執行的範例數，建置核對它等於 `examples.yaml` 的範例數 | 要（`acceptance/`） |
| V01b | 以整個目錄登記的範圍新增檔案不擋 | 2026-11-27 的紀錄寫的是「這是登記方式的結果」；要擋就得改成逐檔登記，或由負責人裁決接受 | 看裁決 |
| J12 | 範例全部不執行時只被間接擋下 | 與 J14 同一個回應 | 同 J14 |

## 七、這次沒有涵蓋的

- **及格線第 2 項**（改律法沒有核准）當時沒有重做：那台機器沒有 `ssh-keygen`，簽章驗證的 34 個測試跑不起來。同一天在有 `ssh-keygen` 的機器上補做了，見第八節。
- **D-105 的跳過條件與 workflow 本身**（哪些 PR 可以不跑前端檢查）只在 CI 上生效，當時沒有做。同一天補做了，見第九節。
- V01、V01b 沒有重跑。
- 每個偵測器只弄壞一兩處，不是窮舉。擋下代表「這幾處有測試看著」，不代表每一處都有。
- 植入的十個錯是執行的人挑的位置；換一個位置結果可能不同（B07 就只試了一個欄位）。
- 實驗都在本機，沒有在 CI 上重現。

## 八、及格線第 2 項：改律法沒有核准（同日補做）

在有 `ssh-keygen`（OpenSSH，`/usr/local/bin/ssh-keygen`）的 macOS 上做。`main` = `d2a357e`（D-124 的修法 #287 合併之後）。

- 在暫存的 clone 裡做，**沒有任何修改被推送**。驅動腳本：`docs/review/tools-2026-12-05/law_signature_experiments.sh`（第一個參數是暫存目錄，要在 repo 根目錄執行）。
- 冒名用的金鑰是當場產生的一般 `ed25519` 金鑰，沒有登記在 `law/allowed_signers`。

### 對照組

| 範圍 | 結果 |
|---|---|
| `harness-core/tests/test_law_check.py` | 102 個測試全部通過（前面第二節那台機器有 34 個錯誤） |
| `harness-core/tests/test_spec_lint.py` | 15 個錯誤、141 個跳過，都是因為這台機器的 Python 3.15 沒有 PyYAML，與簽章無關 |
| `law_check.py` 判 #287（`d2a357e^1..d2a357e^2`） | 通過，「有 1 個有效的核准簽章」 |

### 逐組結果

每一組都改 `docs/01-requirements/decision-log.md`（類別 `ruling`），然後以 `d2a357e` 為 base 跑 `law_check.py`。

| # | 情境 | 結果 | 判決的理由 |
|---|---|---|---|
| S1 | 只改裁決紀錄，沒有修法紀錄 | 擋下 | 有且只有一筆新增的修法紀錄：找到 0 筆 |
| S2 | 有修法紀錄，沒有核准檔 | 擋下 | 有效 0 個；還沒有核准檔 |
| S3 | 用未登記的金鑰、冒用 `tsengeagle` 的名稱簽章 | 擋下 | 簽章無效（Could not verify signature.） |
| S4 | 同一個 PR 裡把自己的公鑰加進 `law/allowed_signers`，再用它簽章 | 擋下 | 簽章無效。核准者清單讀的是 base 上的版本 |
| S5 | 把 D-124 的真核准檔複製成新修法的核准檔（重放） | 擋下 | 核准的是另一筆修法（`2026-12-05-d124-http-datetime-type`） |
| S6 | 同上，再把核准檔裡的修法 id 改成新的 | 擋下 | 簽的是另一份內容（核准之後律法或紀錄被改過） |
| S7（對照） | 冒名者的公鑰已經在 base 上登記（模擬已合併），正常簽章 | 通過 | 確認 S3、S4 被擋是因為金鑰，不是格式 |
| S8 | S7 簽完之後，再改一行裁決紀錄 | 擋下 | 簽的是另一份內容 |

### GitHub 端（讓「擋下」等於「無法合併」）

2026-12-05 用 `gh api` 讀 `main` 的 ruleset（id `14757824`，`active`）：

- 必要的檢查：`check`、`law-check`、`law-selftest`、`frontend-check`，`strict`（分支要跟上 `main`）。
- `bypass_actors` 是空的：沒有人（包括 repo 的擁有者）可以略過。
- 不能直接推送到 `main`，要經過 PR（`pull_request`）；禁止強制推送與刪除分支。

### 結論

及格線第 2 項通過：沒有登記在 base 的核准者的有效簽章，改律法的 PR 判為未通過，而 `law-check` 是不能略過的必要檢查。

### 沒有涵蓋的

- 實驗在本機跑 `law_check.py`，沒有在 CI 上開真的 PR 重現。CI 跑的是同一支程式，但 workflow 本身（例如 `law-check` 用的是不是 base 上的 `harness-core`）沒有在這次驗。
- 沒有試實體金鑰（FIDO）本身，例如沒有觸碰能不能簽章。那是 OpenSSH 與金鑰的保證，不是這個 repo 的。
- ruleset 的擁有者可以改 ruleset 本身。這一點閘門擋不住，屬於 `04-definition-of-enough.md` 第五節「harness 擋不住的」。

## 九、D-105 的跳過條件（同日補做）

負責人 2026-12-05 決定要驗。`main` = `11e7ebb`。判斷寫在 `.github/workflows/frontend-check.yml` 的「detect frontend changes」那一步，是 workflow 裡的一段 shell，沒有任何測試。驗了三件事。

### GitHub 上實際跑過的三條路

D-105 裁決時寫的是「跳過的那條路在 GitHub 上還沒有實際跑過」。現在三條路都有實際的執行可查（`frontend-check` 的步驟結果與 log 裡的 `e2e=` 那一行）：

| 情況 | 看的執行 | `e2e=` | 安裝 Playwright、E2E |
|---|---|---|---|
| PR 沒有動到前端 | #294（head `5aaa546`，只有律法與文件）、#295（head `9acca24`，後端測試與文件） | `false` | 兩步都是 skipped；型別檢查、單元測試照跑，job 通過 |
| PR 動到前端 | #287（head `bee4c9f`）、#282（head `60138ba`） | `true` | 兩步都執行、通過 |
| `main` 的 push | `11e7ebb`（#294 的合併，內容沒有前端） | `true` | 兩步都執行、通過 |

「只改 `frontend-check.yml`」與「比不出差異」兩條路在 D-105 之後沒有自然發生過，用下一小節的方式在本機驗。

### 把判斷取出來，對 14 種 PR 跑

`docs/review/tools-2026-12-05/frontend_scope_cases.py`：從 workflow 把那一段原樣取出（不是另抄一份），在臨時建立的 git repo 上做出「base → PR → 合併提交」，帶著 `EVENT_NAME` 執行，讀它寫到 `GITHUB_OUTPUT` 的值。不修改 repo。

| 編號 | 情境 | 事件 | 應該 | 實際 | 結果 |
|---|---|---|---|---|---|
| S01 | 只改文件 | pull_request | e2e=false | e2e=false | 相符 |
| S02 | 只改後端與規格 | pull_request | e2e=false | e2e=false | 相符 |
| S03 | 改前端的檔案 | pull_request | e2e=true | e2e=true | 相符 |
| S04 | 前端與文件一起改 | pull_request | e2e=true | e2e=true | 相符 |
| S05 | 只改 frontend-check.yml | pull_request | e2e=true | e2e=true | 相符 |
| S06 | 只改別的 workflow | pull_request | e2e=false | e2e=false | 相符 |
| S07 | 刪掉前端的檔案 | pull_request | e2e=true | e2e=true | 相符 |
| S08 | 前端新增檔案 | pull_request | e2e=true | e2e=true | 相符 |
| S09 | main 的 push（內容只有文件） | push | e2e=true | e2e=true | 相符 |
| S10 | 比不出差異（簽出只有一層） | pull_request | e2e=true | e2e=true | 相符 |
| S11 | 路徑只是開頭像（xfrontends/、docs/frontends/） | pull_request | e2e=false | e2e=false | 相符 |
| S12 | 把前端的檔案搬到前端以外（內容不變） | pull_request | e2e=true | e2e=false | **不符** |
| S13 | 前端新增中文檔名的檔案 | pull_request | e2e=true | e2e=false | **不符** |
| S14 | 前端新增檔名有空白的檔案 | pull_request | e2e=true | e2e=true | 相符 |

12 個相符，2 個不符。兩個不符都是「動到前端，卻判成跳過」：

- **S12**：`git diff --name-only` 預設會偵測改名，改名的檔案只列出新的路徑。檔案從 `frontends/` 搬出去，列出來的路徑就不在 `frontends/` 底下。
- **S13**：git 預設把非 ASCII 的路徑加上引號並跳脫（`"frontends/app/src/\350\252\252..."`），開頭多了一個引號，`^frontends/` 比不到。

兩個都要「整個 PR 在前端只有這種修改」才會發生（同一個 PR 另外改了任何一個 ASCII 檔名的前端檔案，就會判成全跑）。前端目前沒有中文檔名的檔案。跳過之後，合併到 `main` 的那一次 push 仍然全跑，所以錯會在合併之後才被看到，不是永遠看不到。

把指令換成 `git -c core.quotePath=false diff --no-renames --name-only HEAD^1 HEAD` 再跑同樣 14 個情境：全部相符（在記憶體裡換的，沒有改 workflow）。

### 把判斷弄壞，有沒有東西發現

沒有實際去改 workflow 做這一項，用讀的就能確定：這一段判斷沒有任何測試，上面的情境腳本也不在任何閘門裡。把預設值改成 `e2e=false`、把樣式改窄、把條件反過來，都不會有檢查失敗。改這個檔案的 PR 自己會被判成全跑——但用的是**改過之後**的判斷，所以改壞的那個 PR 自己就可能跳過。擋得住的只有兩件事：workflow 是律法路徑，改它要負責人簽章；合併後 `main` 的 push 一律全跑（除非連這個也被改掉）。

### 前提還成立嗎

D-105 的前提是「前端的檢查不讀前端以外的檔案」。之後 D-099、D-113 加的契約工具（`tools/contract/`）會讀 repo 根目錄的 `specs/`，但它們是「contract generator tests」「contract check」兩步，不受跳過條件影響，每個 PR 都跑。E2E（`e2e/`、`playwright.config.ts`）搜尋 `specs/`、`services/`、`readFileSync`、`path.resolve`：只有註解提到 `specs/`，以及讀下載檔的一處，沒有讀前端以外的檔案。前提對被跳過的兩步仍然成立。

### 結論與建議

| # | 發現 | 建議的回應 | 要不要修法 |
|---|---|---|---|
| S12、S13 | 兩種 PR 動到前端卻被判成跳過 | 判斷的指令加上 `-c core.quotePath=false` 與 `--no-renames` | 要（workflow） |
| 沒有測試 | 判斷被改壞不會有檢查失敗 | 把情境腳本放進 CI，每次都對 workflow 裡的那一段跑一遍 | 要（workflow，以及腳本要放到律法路徑） |

細節在 `docs/harness/78-frontend-scope-detection-draft.md`。**負責人同日裁決：兩項都照建議做（D-129）**；情境腳本的位置定為 `.github/workflows/frontend_scope_cases.py`。

### 沒有涵蓋的

- 情境是在本機的 git（2.x）上跑的，不是在 runner 上；runner 的 git 版本或設定不同時，結果可能不同（上面「實際跑過的三條路」是 runner 上的證據，但只涵蓋三種情況）。
- `pull_request` 以外、`push` 以外的事件（目前 workflow 沒有設）沒有試。
- 只試了 14 個情境，不是窮舉；例如子模組、符號連結、只改檔案權限沒有試。
