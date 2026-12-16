# 130 評分題目的權重不可為負（題目清單第 32 題）

> 2026-12-16。起草：claude-code。`main` = `4c211bea`。
> 負責人已定方向：「權重不可為負」（D-187 第 11 點）。本草稿決定細節，之後照 D-184 合成一張 `law+build`（修改既有的規格 `specs/score-sheet/`）。

## 一、查到的事實

範圍：`domain/scoresheet/ScoreItem.java` 等在 `law/coverage.txt` 是 `legislated`（指向 `specs/score-sheet/`）。下面的缺口在已立法的範圍內，但律法本來就沒有寫權重的範圍，所以是**規格的空白，不是漏網**（D-128：程式照規格做，規格沒說）。

| # | 事實 | 出處 |
|---|---|---|
| F-1 | 權重只在 `UpdateScoreSheetDraft` 輸入：`addItems`、`updateItems` 的 `weight`（`decimal(4)`，選填，沒有輸入時是 1，SS-UPD-S3）。`CreateScoreSheetDraft` 只建立空的草稿 | `specs/score-sheet/usecases.yaml` |
| F-2 | `maxScore` 有不變式 SS-INV-04「不為負」與規則 SS-UPD-06（小於 0 是 `VALIDATION_ERROR`），範例 `rejects_a_negative_max_score`。權重沒有對應的不變式、規則或範例 | 同上、`model.yaml`、`examples.yaml` |
| F-3 | 程式：`ScoreItem` 檢查 `maxScore` 小於 0 就拒絕；`weight` 只有「沒有輸入時是 1」，沒有範圍檢查。從資料庫載入時也不檢查 | `ScoreItem.java` 第 40～57、100 行 |
| F-4 | 資料庫：`score_sheet_item.weight number(21,4)`，沒有 check constraint | `V1__baseline_schema.sql`、`V9__…` |
| F-5 | 權威文件：`domain-model.md` 只說評分表定義「權重」；需求書、`api-spec.md` 的計分公式是「作答 × 權重」「滿分 × 權重」，沒有談範圍。沒有文件允許負權重 | `domain-model.md` §4、`api-spec.md` §計分 |
| F-6 | 前端沒有編輯評分表的畫面，權重只會經由 API 進來 | `frontends/…` 搜尋 `weight` 只有顯示 |
| F-7 | 已發布的評分表不能修改（SS-UPD-01、SS-PUB-01）。若已經有負權重的已發布評分表，它會一直存在 | `usecases.yaml` |
| F-8 | 評分分布（#493）遇到百分制超出 0～100 時夾到第一或最後一組，這是建構者自己決定的，沒有律法守 | `GetScoreDistributionUseCase.bucketOf` |
| F-9 | 專案的初審／複審權重（`initialReviewWeight`、`rereviewWeight`）是另一回事，已有 RP-INV-02，在發布時檢查（RP-PUB-03） | `specs/review-project/usecases.yaml` |
| F-10 | **沒有查**：現有的資料庫（開發、測試、正式）裡有沒有負權重的題目 | — |

## 二、要決定的事

### P-1 在哪裡擋

- **A（建議）**：照 `maxScore` 的做法，新增不變式 SS-INV-xx「題目的 weight 不為負」與 `UpdateScoreSheetDraft` 的規則（`weight` 小於 0 是 `VALIDATION_ERROR`），放在 SS-UPD-06 旁邊、同一步檢查。
- B：只在發布時檢查（像專案權重的 RP-PUB-03）。草稿可以暫時存負數。
- C：A 加上發布時再檢查一次（擋住規則生效前就已經存了負權重的草稿）。

建議 **C**：A 是主要的擋法，與 `maxScore` 一致；發布時的檢查是給既有草稿的安全網，成本很小。

### P-2 0 可不可以

- **A（建議）**：可以。「不為負」就是 ≥ 0，與 `maxScore` 相同。權重 0 的題目不計分；全部是 0 時滿分是 0，評分分布已經把它算進 `excludedCases`（RC-SCD-10）。
- B：不可以，權重要 > 0。

### P-3 錯誤代碼

- **A（建議）**：`VALIDATION_ERROR`，與 SS-UPD-06 相同。
- B：新的代碼，例如 `NEGATIVE_WEIGHT`。

發布時的檢查（P-1 C）用什麼代碼：建議用既有的 `SCORE_SHEET_NOT_PUBLISHABLE`（SS-PUB 已有，「沒有題目」就是用它）。

### P-4 已經存在的負權重

- **A（建議）**：
  - 本裁決不改既有的資料，也不在載入時拒絕（拒絕會讓既有案件打不開）。
  - 負責人或維運在正式環境查一次有沒有負權重（F-10）；有的話再另外裁決怎麼處理。
  - 評分分布遇到百分制超出 0～100 時「夾到第一或最後一組」寫進 D-187 的規則（RC-SCD 加一條），讓它有律法守。
- B：同 A，但評分分布的夾法不立法，維持建構者的現況。
- C：寫一支資料修正（把負權重改成 0 或絕對值）。會改到已發布的評分表與已算好的分數，不建議。

建議 **A**：負權重的資料在規則生效後只可能來自過去；夾法立法之後，第 32 題就不再留下沒有律法守的行為。

## 二之二、負責人的裁決（2026-12-16）→ D-189

| 題 | 選擇 | 與建議 |
|---|---|---|
| P-1 | 修改時擋＋發布再查 | 同建議 C |
| P-2 | **不可以，要大於 0** | 與建議不同：0 也拒絕 |
| P-3 | 沿用既有代碼 | 同建議 |
| P-4 | 不改資料，夾法立法 | 同建議 A |

P-2 的結果：規則從「不為負」變成「大於 0」，不變式寫成 SS-INV-08「weight 大於 0」。全部題目的 `maxScore` 是 0 時滿分仍然是 0（RC-SCD-10 不變）。

## 三、做法（負責人裁決之後）

一張 `law+build: D-189 …`（D-184）：

- **律法**：`model.yaml` 加不變式；`usecases.yaml` 加 SS-UPD 的規則（與發布的規則，若選 P-1 C）；`examples.yaml` 加範例（負權重被拒、0 可以、發布時有負權重被拒）；若選 P-4 A，`specs/review-case/` 加 RC-SCD 的規則與範例（超出 0～100 的夾法）。
- **建構**：`ScoreItem` 的建構子檢查（從資料庫載入的路徑不檢查）；發布檢查。
- 保留範例：這題規模小，規則就是範例本身，不另外準備。
- 照 `AGENTS.md` §5.0.3 檢查連帶清單：沒有新端點、沒有改 `http.yaml`；新範例在建構後是綠的，同一張 PR 裡不會進已知失敗清單。

## 四、對照權威文件

| 文件 | 說法 | 與建議一致嗎 |
|---|---|---|
| `domain-model.md` §5.2 Domain Invariants | 列了 maxScore 不為負，沒有權重 | 一致（補上權重） |
| `api-spec.md` 計分 | 得分 = 作答 × 權重、滿分 × 權重 | 一致；負權重會讓「答得越好分數越低」，沒有文件支持 |
| D-187 第 11 點 | 權重不可為負，另立一題 | 本草稿就是那一題 |
| `persistence-model.md` §5.7 | weight `decimal(10,4)` | 不改資料庫（不加 check constraint，以免既有資料讓 migration 失敗） |
