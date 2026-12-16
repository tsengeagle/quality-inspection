# 草稿 102：變異測試（pitest）試跑

狀態：**草稿，等負責人裁決**。本文件不是律法。

> 2026-12-12 更新：負責人在開發環境跑完完整的一輪（整個後端、含整合與 HTTP 測試），結果與判讀在**第七節**；第五節各題的現況也在那裡。第一～六節是雲端試跑的紀錄，數字只涵蓋 `domain` 與 `application`、單元測試與範例兩輪，保留原樣。

來源：負責人 2026-12-11：「先做 pitest 試跑寫成草稿 102」「先量再決定」。起因是 `docs/review/harness-gap-inventory-2026-12-07.md` 第三節第 5 項（沒有 mutation testing）。

## 一、做了什麼

| 項目 | 內容 |
|---|---|
| 工具 | pitest 1.15.8、Gradle 外掛 1.15.0、JUnit 5 外掛 1.2.1，預設的變異運算子 |
| 掛法 | Gradle 的 init script（附錄），沒有改 repo 的 `build.gradle`，沒有進 CI |
| 被變異的範圍 | `domain` 與 `application` 兩個套件（規格管的問題側）。`interfaces`、`infrastructure`、`reporting` 沒有掃 |
| 程式的版本 | 還沒合併的工作全部疊起來：#391 的分支（含 D-150～D-153）再合併 #388（補的五處測試）。不含 D-154、D-155 |
| 機器 | 這個工作階段的容器，4 核 |

跑了兩輪，被變異的程式相同，差別只在用哪些測試去殺：

| 輪 | 用的測試 | 是不是律法 |
|---|---|---|
| 單元測試 | `domain`、`application` 測試套件裡不啟動 Spring 的測試（排除 4 支整合測試） | 多數不是（D-151、D-154 列了幾支） |
| 驗收範例 | 只有 `AcceptanceExamplesTest`（執行 `specs/` 的範例） | 是 |

沒有量的：啟動 Spring 的整合測試與 HTTP 測試（`interfaces`、`infrastructure`、`reporting` 套件的測試，以及被排除的 4 支）。所以下面「兩邊都殺不掉」的變異，有一部分其實有這些測試守著，這次看不出來。

## 二、數字

pitest 產生 2019 個變異，兩輪的變異逐個對得上；以下都用 2019。

**更正（2026-12-12，第二次）**：這份草稿原本的數字以 1903 筆為底。比對兩輪的腳本沒有讀到變異在位元組碼裡的位置，把同一行上改法相同的不同變異併成了一筆（116 個被併掉，其中 14 組兩筆的結果不同）。這是 #395 的審查指出的。本文的數字與存活清單已經用完整的變異身分重算；各項的方向沒有變，3.1 的授權數字與 3.2 的寫入數字完全沒變。

| | 筆數 | 比例 |
|---|---|---|
| 單元測試殺得掉 | 1409 | 70% |
| 驗收範例殺得掉 | 1482 | 73% |
| 至少一邊殺得掉 | 1740 | 86% |

| 類別 | 筆數 | 意思 |
|---|---|---|
| 兩邊都殺得掉 | 1151 | 範例與單元測試都守 |
| 只有驗收範例殺得掉 | 331 | 單元測試漏了，律法有守 |
| 只有單元測試殺得掉 | 258 | **只靠不是律法的測試在守** |
| 兩邊都殺不掉 | 279 | 這次量的測試裡沒有東西守 |

依套件：

| 套件 | 筆數 | 兩邊 | 只有單元 | 只有範例 | 都殺不掉 | 單元 | 範例 | 合計 |
|---|---|---|---|---|---|---|---|---|
| `application.audit` | 83 | 53 | 5 | 17 | 8 | 69% | 84% | 90% |
| `application.common` | 39 | 20 | 1 | 15 | 3 | 53% | 89% | 92% |
| `application.project` | 74 | 51 | 13 | 8 | 2 | 86% | 79% | 97% |
| `application.reviewcase` | 900 | 489 | 83 | 189 | 139 | 63% | 75% | 84% |
| `application.sampling` | 166 | 73 | 30 | 25 | 38 | 62% | 59% | 77% |
| `application.scoresheet` | 84 | 52 | 4 | 22 | 6 | 66% | 88% | 92% |
| `domain.common` | 33 | 28 | 1 | 3 | 1 | 87% | 93% | 96% |
| `domain.project` | 107 | 66 | 11 | 11 | 19 | 71% | 71% | 82% |
| `domain.reviewcase` | 256 | 167 | 53 | 15 | 21 | 85% | 71% | 91% |
| `domain.sampling` | 76 | 32 | 14 | 6 | 24 | 60% | 50% | 68% |
| `domain.scoresheet` | 201 | 120 | 43 | 20 | 18 | 81% | 69% | 91% |

耗時：

| 輪 | 耗時 | 說明 |
|---|---|---|
| 單元測試 | 2 分 39 秒 | 一次跑完 |
| 驗收範例 | 119 分鐘 | 分三段：`domain` 59 分、`application`（`reviewcase` 以外）23 分、`application.reviewcase` 37 分 |

驗收範例那一輪第一次是整個範圍一起跑，兩小時沒有跑完被系統停掉，沒有留下數字（期間我另外跑了幾次後端檢查，有搶 CPU）。分三段之後各段是單獨跑的。慢的原因：範例都在同一個測試類別裡，每個變異平均要跑 17～71 個範例（三段各自的平均），每個範例要走完整的 Spring 與資料庫。

## 三、看到了什麼

### 3.1 命令的授權檢查，範例守不到（最重要的一項）

把 use case 裡「檢查角色」「檢查院區」的呼叫拿掉（96 個變異）：

| 結果 | 筆數 |
|---|---|
| 兩邊都殺得掉 | 36 |
| 只有單元測試殺得掉 | 46 |
| 只有驗收範例殺得掉 | 12 |
| 都殺不掉 | 2 |

範例殺不掉的 48 個分布在 28 支 use case，其中 23 支是命令（指派複審醫師、開始與提交初審、保存草稿、取消、結案、啟用專案等）。

我另外直接讀規格核對：30 支命令裡，21 支沒有「這支命令被 `ROLE_DENIED` 拒絕」的範例，23 支沒有「這支命令被 `HOSPITAL_SCOPE_MISMATCH` 拒絕」的範例。這個核對只看 `when` 是 `run` 步驟的範例與矩陣，走 `http` 步驟的沒有算，可能略為高估。

這正是漏網 E-01 的同一類缺口。D-152 補了查詢，第 7 點寫明「命令沒有盤點過，不在這次」。現在盤點出來了：命令的授權目前主要靠不是律法的單元測試在守。

其餘 5 支是查詢，被拿掉的是「所有角色都允許」的角色檢查，本來就觸發不了（D-152 第 3 點），屬於等價變異。

兩邊都殺不掉的 2 個要人判讀：`ReviseInitialReview` 的院區檢查、`GetSubmissionDetail` 的讀取範圍檢查。可能是後面另有檢查擋下（等價），也可能是真的沒有測試；我沒有查。

### 3.2 範例比單元測試強的地方

- **寫入**：拿掉 `repository.save` 的 41 個變異，範例殺掉 36 個，單元測試只殺掉 9 個。單元測試用記憶體的 repository，物件改了就算數，有沒有存不影響結果。
- **回傳空物件**：「只有範例殺得掉」的 331 個裡，98 個是這一類。
- `application` 的六個套件裡有四個是範例的分數比較高。

### 3.3 單元測試比範例強的地方

- **領域物件的防禦性檢查**：`ScoreSheetDefinition`（23 個只有單元測試殺得掉）、`DraftContent`（17）、`ReviewCase`（13）、`SamplingBatch`（11）。這些是用 use case 做不出前提的檢查，與 `not_covered` 的 `gap` 是同一批。
- `domain` 的五個套件裡有三個是單元測試的分數比較高，一個相同（`domain.project`）。

### 3.4 `not_covered` 的 `gap`，建構者的測試守得住嗎

能對到被掃範圍的幾筆：

| `gap` | 對應的類別 | 兩邊 | 只有單元 | 只有範例 | 都殺不掉 |
|---|---|---|---|---|---|
| SB-INV-01、02、05 | `SamplingBatch` | 15 | 11 | 4 | 3 |
| RP-BND-S1 | `BindScoreSheetToProjectUseCase` | 10 | 2 | 1 | 0 |
| RC-SUB-04 | `SubmitInitialReviewUseCase` | 20 | 4 | 2 | 5 |
| RC-FIX-S7 | `FixInitialReviewUseCase` | 13 | 3 | 2 | 1 |
| RC-STR-S4、RS-INV-05 | `StartRereviewUseCase` | 5 | 2 | 2 | 1 |
| 指派歷史不完整 | `ReviewReadAccessPolicy` | 47 | 1 | 5 | 10 |

這是整個類別的數字，不是那一條規則的；我沒有逐個變異對到規則。看得出來的是：這些類別「只有單元測試殺得掉」的不少，「都殺不掉」的很少。也就是說，交給建構者的那一塊，目前大致有守住。

其餘的 `gap`（RC-AUD-03、RC-RPT-10、RC-RPT-13、稽核紀錄的順序、`updatedAt`）在 `infrastructure`、`reporting`，這次沒有掃。

### 3.5 兩邊都殺不掉的 279 個

| 分類 | 筆數 | 說明 |
|---|---|---|
| 資料類別（查詢的輸出物件、輸入物件） | 135 | 多半是取值方法的回傳值被換掉。細分見下表（2026-12-12 更正） |
| 邏輯類別 | 144 | 要逐筆判讀。依改法：條件反轉 37、回傳 null 33、拿掉呼叫 21、回傳空物件 18、回傳 true 16、邊界 7、其他 12 |

邏輯類別的 144 個與「只有單元測試殺得掉」的邏輯類別 217 個，共 361 筆，逐筆列在 `102-mutation-testing-trial-survivors.tsv`。我沒有逐筆判讀哪些是等價變異。

279 個裡有 88 個是兩輪都沒有執行到那一行（沒有涵蓋），其餘是執行到了但沒有測試變紅。

**更正（2026-12-12）**：這一節原本寫資料類別的欄位「多半只有 HTTP 測試讀得到」。重新細分之後，這句話不對：

| 單元測試那一輪 | 驗收範例那一輪 | 筆數 |
|---|---|---|
| 沒有執行到 | 執行到了，沒有範例變紅 | 80 |
| 執行到了，沒有變紅 | 執行到了，沒有範例變紅 | 27 |
| 沒有執行到 | 沒有執行到 | 28 |

- 135 個裡的 107 個，驗收範例有讀到那個欄位（執行器把整個輸出讀出來），只是**沒有任何範例斷言它的值**。例如案件詳情的 `RereviewBootstrapView`，14 個變異在範例那一輪全部是「執行到、沒有變紅」：`isReadonly`、`isBlocked`、`isHasDraft`、`getInitialReviewerName` 等，改掉回傳值沒有範例會發現。
- 「HTTP 測試會斷言這些欄位」是推測，沒有查證。HTTP 契約（`http.yaml`）只核對回應的形狀與型別，不核對值，守不住這一種變異。
- 這是一個與「規則沒有範例」不同的缺口：輸出欄位表列了的欄位，沒有範例斷言過它的值。D-103 的檢查管的是規則，不管輸出欄位。見 M-7。

## 四、對「有沒有必要」的回答

1. **有用，而且找到的是人工盤點沒找到的東西。** 3.1 的命令授權缺口，D-152 起草時知道沒盤點，但不知道有多大；這次直接量出來了。
2. **兩輪分開跑是關鍵。** 單看任何一輪的分數（70%、73%）沒有資訊；有資訊的是「只有單元測試殺得掉」的 258 個，它指出律法沒有守、而現在碰巧有東西守的地方。
3. **不能當閘門。** 範例那一輪要兩小時；279 個都殺不掉的裡面有等價變異與這次沒量的測試，分數不是能設門檻的東西。
4. **對 `not_covered` 的啟示**：3.4 顯示 `gap` 對應的類別大致有守住，擴充執行器去消滅 `gap` 的急迫性不高。比較急的是 3.1：它不在 `not_covered` 裡，是沒有登記的缺口。

## 五、要裁決的題目

| 題號 | 內容 | 選項 | 建議 |
|---|---|---|---|
| M-1 | 命令的授權範例 | A 把 D-152 的兩項檢查擴到命令，補範例（估 40 個上下，要先盤點哪些拒絕觸發不了）。B 不補，把守著它們的單元測試列進清冊。C 維持現狀 | **A**，另開一份草稿盤點。這是 E-01 的同一類，D-152 已經定了作法 |
| M-2 | 3.1 的 2 個、3.5 邏輯類別的 144 個要不要判讀 | A 全部判讀，分成等價、補範例、補測試、接受。B 只判讀「拿掉呼叫」的 21 個與授權的 2 個。C 不判讀 | **B**。拿掉一個檢查或一次寫入都沒人發現，最可能是真的洞；其餘的等價變異比例高 |
| M-3 | 之後要不要定期跑 | A 兩輪都定期跑。B 單元測試那一輪每週跑（不到 3 分鐘），範例那一輪只在里程碑或大的立法之後跑。C 不定期，需要時手動 | **B** |
| M-4 | init script 要不要收進 repo | A 收進 `services/quality-inspection-service/`，加一段說明，不掛進 `check`。B 留在這份草稿的附錄 | **A**（M-3 選 A 或 B 時）。是建構 PR，不動律法路徑 |
| M-5 | `gap` 的縮減（執行器加觀察點、擺出破損狀態） | A 現在做。B 先不做，等 M-1 做完再量一次 | **B**，理由見第四節第 4 點 |
| M-7 | 輸出欄位沒有任何範例斷言它的值（2026-12-12 新增，見 3.5 的更正） | A 先盤點：拿每支 use case 的輸出欄位表，對照所有範例的斷言路徑，列出沒有被斷言過的欄位；只讀規格就算得出來，不用再跑變異測試。看到數字再決定要不要補範例、要不要讓 `spec_lint` 列出或擋下。B 不處理 | **A**。只盤點、不先定作法。106 個是變異的筆數，不是欄位數；一個欄位可能對到好幾個變異，也可能在別的查詢被斷言過 |
| M-6 | 掃描範圍要不要擴到 `infrastructure`、`reporting`，並加入整合測試那一輪 | A 做。B 不做 | **B**，先不做。那些測試每個都要啟動 Spring，估計比範例那一輪更慢；等 M-3 的節奏定了再評估 |

## 六、限制

- 兩輪的測試都不含整合測試與 HTTP 測試；「都殺不掉」不等於「沒有任何測試」。
- 被掃的版本是還沒合併的分支疊起來的，不是 `main`。D-154、D-155 不影響程式，D-155 多的三個 BOOLEAN 範例沒有算進去。
- 等價變異沒有判讀，所有分數都偏低，偏多少不知道。
- 變異測試量的是測試與程式的關係。程式與規格不一致、規格少一條規則，都看不出來（`04-definition-of-enough.md`）。
- 3.4 的對應是以類別為單位，不是以規則為單位。
- 存活清單的 `indexes` 欄是變異在位元組碼裡的位置，用來分辨同一行上改法相同的不同變異。
- 只在這個容器跑過一次，耗時沒有重複量。

## 七、完整一輪（2026-12-12，負責人的開發環境）

### 7.1 做了什麼

| 項目 | 內容 |
|---|---|
| 腳本 | `scripts/mutation/run_backend.py`（#395、#396），`examples` 與 `others` 兩輪各 6 批 |
| 程式的版本 | `main` 的 `575f0b86`（#395 合併後）。**不含 D-156 補的 42 個授權範例，也不含 D-158 的 12 個** |
| 被變異的範圍 | 整個後端：`domain`、`application`、`infrastructure`、`interfaces`、`reporting` |
| `examples` 輪 | 只有 `AcceptanceExamplesTest`（律法） |
| `others` 輪 | 其餘全部測試，含啟動 Spring 的整合測試與 HTTP 測試。與試跑的「單元測試」輪不是同一組，比例不能直接比 |
| 耗時 | 合計約 419 分鐘：`examples` 252、`others` 167。最長的一批是 `examples × domain` 90 分鐘 |

判讀用的是腳本彙整出來的 `summary.md`、`timings.tsv`、`survivors.tsv`（877 筆），沒有原始的 XML。

### 7.2 數字

2946 筆變異：

| | 殺掉 | 存活 | 沒執行到 | 殺掉的比例 |
|---|---|---|---|---|
| 驗收範例（`examples`） | 2069 | 522 | 355 | 70% |
| 其他測試（`others`） | 2420 | 298 | 228 | 82% |

| 類別 | 筆數 | 意思 |
|---|---|---|
| 兩邊都殺得掉 | 1834 | 律法有守 |
| 只有範例殺得掉 | 235 | 只有律法守 |
| 只有其他測試殺得掉 | 586 | 律法沒有守，靠不是律法的測試 |
| 都殺不掉 | 291 | 沒有任何測試守（含等價變異） |

依套件（筆數／兩邊／只有範例／只有其他／都殺不掉）：

| 套件 | 筆數 | 兩邊 | 只有範例 | 只有其他 | 都殺不掉 |
|---|---|---|---|---|---|
| `application.reviewcase` | 900 | 589 | 93 | 166 | 52 |
| `application.sampling` | 166 | 79 | 19 | 35 | 33 |
| `application`（其餘：audit、common、project、scoresheet） | 280 | 217 | 21 | 31 | 11 |
| `domain.reviewcase` | 256 | 171 | 11 | 59 | 15 |
| `domain.scoresheet` | 201 | 126 | 14 | 44 | 17 |
| `domain`（其餘：common、project、sampling） | 216 | 132 | 14 | 28 | 42 |
| `infrastructure` | 499 | 331 | 34 | 91 | 43 |
| `interfaces` | 345 | 123 | 22 | 124 | 76 |
| `reporting` | 83 | 66 | 7 | 8 | 2 |

`domain`＋`application` 合計 2019 筆，與試跑相同。

「拿掉呼叫」的變異：

| 被拿掉的呼叫 | 兩邊 | 只有範例 | 只有其他 | 都殺不掉 |
|---|---|---|---|---|
| 授權 | 39 | 11 | 48 | 0 |
| 寫入 | 35 | 1 | 5 | 4 |
| 發事件 | 33 | 3 | 5 | 0 |
| 其他 | 174 | 22 | 95 | 43 |

### 7.3 授權：與 D-156 逐項相符

範例殺不掉的授權呼叫 48 個，沒有一個是兩邊都殺不掉的。

| 組別 | 筆數 | 對照 |
|---|---|---|
| 命令的角色檢查 | 20 | D-156 補的角色範例 20 組 |
| 命令的院區檢查 | 22 | D-156 補的院區範例 22 組 |
| 查詢 | 6 | 見下 |

- 命令的 42 個與 D-156 的 42 組逐項相符（逐支 use case 對過）。重跑已確認：42 筆全部被殺掉（7.9）。
- 查詢的 6 個：五支查詢（案件生命週期、案件詳情、修正歷史、提交明細、案件列表）的角色檢查列了全部五個角色，只有「沒有任何角色的操作者」會被擋；`spec-profile.yaml` 的 `role_denied_code` 註解已寫明這種情況寫不出範例。第 6 個是提交明細的院區檢查，屬於檢查的先後，D-158 補了範例。

### 7.4 「都殺不掉」的 291 筆：判讀

| 執行情形 | 筆數 |
|---|---|
| 兩輪都沒有執行到 | 107 |
| 兩輪都執行到、沒有斷言 | 114 |
| 一輪沒有執行到、另一輪存活 | 70 |

資料類別（getter、空的回傳）128 筆、邏輯類別 163 筆。

讀過程式逐筆判讀的是「拿掉呼叫」的 47 筆，加上查詢授權的 6 筆。其餘邏輯類別的 120 筆（改條件、改回傳值）只看了集中在哪些類別，沒有逐筆判讀。

**甲、真的沒有測試守（4 項，已處理）**

| # | 位置 | 現象 | 處理 |
|---|---|---|---|
| 1 | 初審草稿保存，`answers` 是空清單的分支 | 沒有範例走到；其他測試走到但拿掉更新與保存都沒發現 | D-158：1 個範例 |
| 2 | 專案更新草稿的權重格式檢查 | 上下游都沒有第二道；建立專案那一處只有其他測試守。規格沒有這條規則 | D-158：新增 `RP-CRT-06`、`RP-UPD-07`，6 個範例 |
| 3 | 章節改名的 255 字上限 | 沒有任何範例成功改過章節標題；其他測試沒測超長 | D-158：2 個範例 |
| 4 | 評分表更新草稿的 HTTP 輸入對應（章節改名、修改題目、新增題目到既有章節），14 筆 | 沒有任何 HTTP 測試執行過 | #401：`ScoreSheetApiTest` 3 個測試 |

**乙、重複的檢查（等價變異，不處理）**

| 位置 | 為什麼拿掉看不出差別 |
|---|---|
| `ReviewCase.fixInitialReview` 的 `requireFixable` | use case 已先呼叫同一個方法 |
| `ScoreItem.fromInput` 的三個文字檢查與滿分檢查（4 筆） | 建構子裡有相同的檢查。差別只在與列舉檢查的先後 |
| `ScoreSheetDefinition.updateDraft` 新增章節時的題目 id 重複檢查 | 接著的加入題目、加入章節會再擋一次，代碼相同 |
| `ReviewProject` 的 `requireStatusDraft`（2 筆） | 旁邊另有「版本已發布」的檢查，代碼相同。判斷的前提是「不是草稿狀態的專案一定已發布」，沒有另外查證 |
| 初審提交時的 `updateDraft` | 草稿保存時已經算過分數，提交時重算的結果相同 |
| `LocalStandaloneDemoDataSeed`（12 筆） | demo 資料，不是正式行為 |

**丙、檢查的先後沒有被釘住（已處理 3 處）**

複審提交與複審修正的作答檢查（後面的計分會再檢查一次，差別只在與必答題的先後）、提交明細的院區檢查（後面的權限判斷會再檢查一次，差別只在與「草稿只有作者讀得到」的先後）。D-158 各補一個同時違反兩條規則的範例。

**丁、歸到草稿 104（輸出欄位沒有斷言值）**

抽選批次的 `finishedAt`、`excludedCount`、`snapshotSummary`，提交的 `attachmentRefsJson`、`updatedAt`：寫進資料庫的值有程式讀回並輸出，但沒有測試斷言。提交的 `updatedAt` 已有專門的整合測試卻仍存活，原因還沒查。

**戊、與延後的行為相關**

`RetrySamplingBatchUseCase` 共 15 筆（都殺不掉 4、只有其他測試 11），與 D-086 延後重試的成功路徑一致（D-156 已登記為到不了）。

### 7.4a 邏輯類別其餘的 120 筆：判讀（2026-12-12 補）

改條件、改回傳值這一類，逐筆讀過程式。

> 2026-12-12 稍後更新：負責人裁決「9件事都照建議補」「刪掉死碼」。動手補的時候更正了兩處判讀（第 5 件其實到不了、第 7 件有一半不用補），下表的筆數已經是更正後的；處理結果在本節最後的「處理結果」。

| 分類 | 筆數 | 意思 |
|---|---|---|
| 甲、真的沒有測試守 | 25 | 見下表 |
| 乙、等價變異 | 15 | 改了也看不出差別 |
| 丙、到不了 | 29 | 資料毀損才會發生的防禦 20 筆；照規格到不了的情形 9 筆 |
| 丁、沒有人呼叫的方法 | 17 | 死碼候選 |
| 戊、輸出沒有斷言值 | 20 | 草稿 104 的範圍 |
| demo 與本機用的種子資料 | 5 | 不是正式行為 |
| 已由 D-158、#401 補上 | 3 | 章節改名的輸入對應 |
| 還判斷不了 | 6 | 見下。2026-12-13 已判讀：缺口 4、等價 1、到不了 1 |

**甲、真的沒有測試守（25 筆；原本列了九件事，第 5 件更正後不算）**

| # | 位置 | 現象 | 筆數 | 建議 |
|---|---|---|---|---|
| 1 | `ProjectVersion.validateWeightsForPublish` 的複審權重下限 | 把「不大於 0」改成「小於 0」沒人發現：初審 1.00、複審 0.00 會發布成功。既有的範例只測了初審權重是 0 | 1 | 補範例：複審權重 0.00 的發布被拒絕（`RP-PUB-03`） |
| 2 | 必答題的判斷（初審提交、複審提交、兩種修正共用的檢查） | 把「只看必答的題目」改成「每一題都算必答」沒人發現：沒有任何測試在有非必答題沒作答的情況下成功提交 | 3 | 補範例：評分表有非必答題、沒作答，提交成功 |
| 3 | 評分表有兩個以上的章節、一個章節有兩題以上 | 刪除第二個章節的題目、改第二個章節的標題、刪一題之後另一題還在、新增題目時與別的章節的題目 id 重複、對不存在的章節改名或加題目：都沒有測試。現有的範例與測試幾乎都只有一個章節一題 | 5 | 補一個兩章節的 fixture 與 4～5 個範例 |
| 4 | 案件列表、批次列表的分頁位移 | 把「頁碼 × 每頁筆數」改成相除沒人發現：唯一的第二頁範例是每頁 1 筆（1×1 與 1÷1 相同），而且沒有斷言拿到的是哪一筆 | 2 | 補範例：每頁 2 筆以上的第二頁，斷言內容 |
| 5 | ~~曾經提交、現在已經不是受指派醫師的人讀取（案件生命週期、案件的評分表）~~ | **更正：照規格到不了，移到丙。** 改派只在初審開始前與複審開始前；提交之後案件不會回到可以改派的狀態（退回只在初審進行中，而且提交維持草稿）。所以「提交過」的人一定還是受指派的醫師 | （9） | 不補（D-159 第 6 點） |
| 6 | `ScoreSheetVersionId.parse` 的數字判斷 | 版本號含 0 或 9（例如第 10 版、第 9 版）會不會被接受，沒有測試 | 3 | 補單元測試（不是規格層的行為） |
| 7 | 事件的欄位：複審指派事件的「是不是改派」在指派時是 false | 範例沒有斷言這個欄位的值。（原本還列了評分表綁定事件的評分表 id：那個取值方法與已有斷言的欄位讀的是同一個值，更正為等價，移到乙） | 1 | 補在既有範例的 `emits` |
| 8 | 查不存在的評分表的章節 | `SCORE_SHEET_NOT_FOUND` 這條路徑沒有任何測試 | 1 | 補範例 |
| 9 | HTTP 層：四個沒有回應內容的端點（重開、發布、啟用、停用）的回應外殼；欄位驗證失敗、未預期的錯誤（500）、日期格式錯誤的錯誤外殼 | 回應本文換成 null 沒人發現；三個錯誤處理的路徑沒有測試執行過 | 9 | 補 HTTP 測試 |

第 1 項是這一批裡唯一「現在的測試擋不住一個會讓錯誤資料通過的改動」；其餘是沒有測試走到或沒有斷言。

**乙、等價變異（14 筆）**：`validateWeightsForPublish` 的兩個上限邊界（權重是 1 時另一個一定是 0，先被擋）；計分的四捨五入邊界；三支抽選 use case 的「母體 − 排除」與 `getExcludedCount`（排除數目前恆為 0）；匯出查詢的位移邊界 2 筆；null 與空集合視為相同的三處；答案 JSON 的空值寫法；歷史身分判斷回 null（仍然不是「確定不在歷史裡」，照樣拒絕）。答案 JSON 那一筆是看程式判斷的，沒有另外驗證。

**丙、到不了的防禦（20 筆）**：17 筆是「案件的專案找不到」「提交的評分表版本找不到」這一類的例外（D-101 第 7 點之 5：屬於資料毀損，不立規則）；另有案件詳情對專案院區的再次比對、批次重建時的 null 檢查、列表在沒有操作者時的判斷。

**丁、沒有人呼叫的方法（17 筆）**：`ProjectVersion` 的 `equals`、`hashCode`、`toString`（11 筆），`ReviewerAssignment` 的同三個方法（4 筆），`SubmissionQueryPort.existsSubmittedRereview`（2 筆，只有宣告與實作，沒有呼叫的地方）。處理結果：`ProjectVersion` 的三個方法與 `existsSubmittedRereview` 已刪（13 筆）；`ReviewerAssignment` 的三個方法負責人裁決留著（4 筆）——它是值物件，依值比較是合理的語意，而且 `ReviewerAssignmentTest` 有測試守著，只是沒有正式程式呼叫，所以變異報告裡這 4 筆會繼續存活，重跑時不用再判讀。

**戊、輸出沒有斷言值（20 筆）**：抽選執行頁的內容 10 筆（是否執行中、規則摘要、失敗說明），兩個「為什麼不能操作」的代碼，匯出的結案時間，批次重讀後的已選案件，候選人排序的次序，列表的「等我處理」旗標等。併入草稿 104。

**還判斷不了（6 筆）**：`DraftContent` 比較作答用的排序與數字比對（5 筆），以及開始初審時沿用草稿的條件（1 筆）。要寫測試試過才知道是等價還是缺口。

**這 6 筆的判讀（2026-12-13 補，雲端容器，`main` = `f7e4f20`）**

做法：先在 `DraftContentTest` 寫 4 個測試（沒有改動的程式上 16 個全綠），再把報告裡的改法逐一用手套上、只跑這一支測試、跑完還原。這是用手改程式確認，不是重跑變異測試。這 6 筆的位置取自 repo 裡試跑版的 `102-mutation-testing-trial-survivors.tsv`（兩輪都沒殺掉的 `DraftContent` 5 筆與 `StartInitialReviewUseCase` 第 103 行），與上面的描述相符；沒有拿完整一輪的逐筆清單對過。

| 位置 | 改法 | 結果 | 判讀 |
|---|---|---|---|
| `DraftContent` 第 39 行（排序用的題目 id） | 題目 id 一律當成空字串 | 新測試變紅 | 缺口。兩題的答案值相同、順序不同時，會被誤判為有變更；原本的測試兩題的答案值都不同，所以看不出來 |
| `DraftContent.sameNumber` 第 80 行 | 一邊是 null 時一律回 true | 新測試變紅 | 缺口。一邊有分數、另一邊沒有，會被當成沒有變更；原本的測試只比過兩邊都有分數的情形 |
| `Answer.compareValue` 第 114 行 | 條件反過來（文字排在數字前面） | 16 個全綠 | 等價。兩份草稿用同一個順序排，只要順序一致，比較的結果相同 |
| `Answer.compareValue` 第 114 行 | 回 0 | 新測試變紅 | 缺口。同一題目一筆數字、一筆文字，交換順序會被誤判為有變更 |
| `Answer.compareValue` 第 116 行 | 回 0 | 新測試變紅 | 缺口。同一題目兩筆文字答案，交換順序會被誤判為有變更 |
| `StartInitialReviewUseCase` 第 103 行（沿用草稿的條件：提交是 DRAFT） | 一律回 true | 沒有寫測試 | 到不了（讀程式判斷）。案件要在 `PENDING_INITIAL_REVIEW` 才能開始初審；已有初審提交的案件只有「退回再重開」會回到這個狀態，而退回只允許在 `INITIAL_REVIEW_IN_PROGRESS`，那時候提交一定是 DRAFT。所以走得到這一行的提交都是 DRAFT，條件恆為真。歸到丙「照規格到不了」 |

- 4 筆缺口都是 `DraftContent` 自己的單元測試沒有擺出那種輸入，程式是對的，不是缺陷，所以沒有記漏網。補的是單元測試，不是範例。
- 第 114、116 行要同一份作答裡同一個題目 id 出現兩筆才走得到；正式的請求會不會被上游擋掉，沒有查。第 80 行在三個呼叫的地方總分都傳 null，兩支保存草稿的 use case 也先把分數拿掉，只有 `RevisionChecks` 可能帶著分數比較；有沒有「一邊有、一邊沒有」的實際情形，沒有查。
- 驗收範例那一輪這幾筆仍會是「沒有執行到」或存活，因為沒有補範例；整輪重跑時要靠 `others` 輪殺掉。

**處理結果（2026-12-12）**

| 件 | 處理 | 在哪裡 |
|---|---|---|
| 1、2、3、4、7、8 | 補 13 個範例、修改 1 個 | D-159（#404，修法 PR） |
| 5 | 不補，照規格到不了 | D-159 第 6 點 |
| 6、9 | 補測試：錯誤外殼 4 個、四個沒有內容的端點補外殼的斷言、版本 id 2 個 | #405 |
| 丁（沒有人呼叫的方法） | 刪除 | 另一張建構 PR |

弄壞實驗（雲端容器）：把報告裡存活的改法逐一用手套上，D-159 的範例與 #405 的測試都會變紅；細節在 D-159 與兩張 PR 的說明。補第 3 件時換掉了兩個起初寫的範例：它們是綠的，但套上對應的改法之後沒有變紅。這也說明「範例是綠的」不代表它守住了想守的東西，要用改法去試。

### 7.4b 提交的 `updatedAt` 為什麼存活（2026-12-12 補）

`UpdatedAtContractIntegrationTest`（在律法清冊）守的是**案件**的 `updatedAt`（D-037），不是提交的。提交自己的 `updated_at` 欄位：領域物件會更新它、保存時寫進資料表、重讀時讀回來，但**沒有任何查詢輸出它**，也沒有程式依它做判斷。所以把寫入拿掉沒有測試會發現，不是那支測試有弱點。

這是一個只寫不讀的欄位。處理方式有三種：留著當資料庫層的維運資訊（不處理）、在提交明細輸出它（要改規格）、或拿掉。

**裁決（2026-12-12）：留著。** 當作資料庫層的維運資訊，不輸出、不補測試。之後的變異測試裡這一筆會繼續存活，屬於已知。

### 7.5 「只有其他測試殺得掉」的 586 筆

- `interfaces` 345 筆裡 124 筆只有其他測試、76 筆都殺不掉：範例多半只走到 use case，HTTP 層主要靠不是律法的測試。
- 案件詳情與作業頁的輸出（`RereviewBootstrapView` 17、`ReviewCaseDetailView` 14、`GetReviewCaseDetailUseCase` 14）：與草稿 104 是同一件事。
- 拿掉呼叫（扣掉授權）105 筆，多數是領域物件自己的檢查（`ScoreItem` 的文字檢查 10、`ReviewCase.requireNotTerminal` 6、`ScoreSheetDefinition` 的幾個檢查 12），另有發事件 5、寫入 2、資料列鎖定 2。沒有逐筆判讀。
- 資料類別 216、邏輯類別 370。

### 7.6 弄壞實驗（2026-12-12，雲端容器）

- D-158：把甲 1～3 與丙對應的九行程式註解掉，驗收範例 737 個裡變紅的正好是 10 個新範例。
- #401：把控制器三段共 14 行欄位設定一次註解掉，三個新的 HTTP 測試都變紅。
- 兩次實驗後程式都已還原。這是用手改程式確認，不是重跑變異測試。

### 7.7 第五節各題的現況

| 題號 | 現況 |
|---|---|
| M-1 | 已裁決並完成（D-156，草稿 103）。重跑已確認（7.9） |
| M-2 | 都殺不掉的 291 筆裡，拿掉呼叫的與授權的（7.4）、邏輯類別其餘的 120 筆（7.4a）都判讀了，等於做完選項 A 的邏輯類別部分。7.4 找到的 4 項與 3 處先後已由 D-158、#401 處理；7.4a 的由 D-159、#405 與刪除死碼的 PR 處理。資料類別的 128 筆與「只有其他測試殺得掉」的沒有逐筆判讀 |
| M-3 | 負責人 2026-12-14 裁決：**不定期跑，維持手動，只跑必要的範圍**（接近選項 C）。完整一輪約 7 小時（`examples` 輪 4 小時多），不排程、不放進 CI。什麼範圍算必要，由負責人每次決定 |
| M-4 | 已完成：腳本收在 `scripts/mutation/`（#395、#396） |
| M-5 | 負責人 2026-12-14 裁決：**C，接受現狀、結案**（新增的選項）。13 筆 `gap` 都有登記理由，不少是執行器結構上做不到的（交易失敗時回復、同時間的排序、資料庫層的報表）；擴充執行器的成本高於把「單元測試守著」改成「範例守著」的好處。之後手動跑變異測試時，某一筆 `gap` 的類別出現「都殺不掉」再個別處理 |
| M-6 | 實際上已經做了（這一輪就是整個後端加整合測試）。依 M-3 的裁決，沒有固定的範圍，每次手動跑時決定 |
| M-7 | 已盤點（草稿 104），V-1～V-6 等裁決 |

### 7.8 這一輪的限制

- 量的版本不含 D-156、D-158；授權的 42 筆、甲與丙的幾筆在現在的 `main` 上應該已經被殺掉——後來重跑了 `examples` 輪，確認如此（7.9）。
- 等價變異判讀了「都殺不掉」的邏輯類別（163 筆）；資料類別與「只有其他測試殺得掉」的沒有判讀。
- 只跑了一次，沒有重複量；不同機器的逾時設定可能讓少數變異的結果不同。
- 第六節第 4 點照舊：變異測試看不出程式與規格不一致。這次的甲 2（規格少一條規則）是讀程式判讀時才發現的，不是變異測試直接指出來的。

### 7.9 重跑 `examples` 輪（2026-12-12，負責人的開發環境）

目的：確認 D-156、D-158、D-159 補的範例有殺掉 7.2 那一輪存活的變異。

| 項目 | 內容 |
|---|---|
| 程式的版本 | `main` 的 `a6d9f062`（#404 合併後），沒有未提交的修改。**在 #405、#406 合併之前** |
| 量的時間（UTC） | 2026-12-12T15:51:36Z ～ 22:57:59Z，六批合計 426.4 分鐘 |
| 環境 | JDK 17.0.21.1、pitest 1.15.8、Darwin 22.6.0、8 核 |
| 範圍 | 只有 `examples` 輪。`others` 輪還在跑，這份沒有包含 |

兩個版本之間 `src/main` 沒有差異（`git diff 575f0b86 a6d9f062 -- src/main` 是空的），所以 2946 筆可以用類別、方法、行號、變異種類逐筆對上。

| | 7.2 那一輪（`575f0b86`） | 這一輪（`a6d9f062`） | 差 |
|---|---|---|---|
| 範例殺死 | 2069 | 2150 | +81 |
| 存活 | 522 | 453 | −69 |
| 沒有執行到 | 355 | 343 | −12 |
| 邏輯類別沒殺掉 | 533 | 458 | −75 |
| 資料類別沒殺掉 | 344 | 338 | −6 |
| 拿掉授權呼叫沒殺掉 | 48 | 5 | −43 |
| 拿掉寫入呼叫沒殺掉 | 9 | 8 | −1 |
| 拿掉發事件呼叫沒殺掉 | 6 | 5 | −1 |

- 新殺掉 81 筆；原本殺得掉、這一輪殺不掉的 0 筆。
- 新殺掉的 81 筆在上一輪的分類：只有其他測試殺得掉 57 筆、都殺不掉 24 筆。
- 另有 3 筆從「沒有執行到」變成「執行到但存活」：範例現在走得到，但沒有斷言。

**各次修法的效果**

| 修法 | 預期 | 結果 | 怎麼對的 |
|---|---|---|---|
| D-156 | 命令的角色檢查 20、院區檢查 22 | 42 筆全部殺掉 | 授權呼叫少了 43 筆：42 筆是命令，1 筆是提交明細的院區檢查（D-158） |
| D-158 | 權重格式、章節改名上限、空作答的草稿、檢查先後 3 處 | 對應的類別與方法都在新殺掉的清單 | 依類別與方法對位置，沒有逐筆對 |
| D-159 | 第 1、2、3、4、7、8 件，共 13 筆 | 對應的位置與筆數都在新殺掉的清單 | 同上 |

**還存活、已有結論的**

- 授權剩 5 筆：五支查詢的角色檢查，寫不出範例（7.3）。
- `RetrySamplingBatchUseCase` 的寫入與發事件 6 筆：延後的行為（7.4 戊）。
- demo 種子資料 5 筆。
- 兩種修正的保存各 1 筆（`ReviseInitialReviewUseCase` 第 136 行、`ReviseRereviewUseCase` 第 139 行）：上一輪是「只有其他測試殺得掉」，這一輪沒有變，沒有重新判讀。

**這一輪不能回答的**

- 沒有 `others` 輪，所以 #401、#405 的效果，以及「都殺不掉」現在是多少（7.2 是 291），要等整輪跑完再合併一次。——`others` 輪跑完後合併的結果在 7.10：#401 的效果與「都殺不掉」的現值有了，#405 還沒有。
- 量的版本在 #406 之前，刪掉的死碼（13 筆）還在這 2946 筆裡。

### 7.10 合併 `others` 輪（2026-12-13，負責人的開發環境）

目的：回答 7.9 留下的兩題——#401 的效果，以及「都殺不掉」現在是多少。

| 項目 | 內容 |
|---|---|
| 程式的版本 | `main` 的 `a6d9f062b54e79dd810e09df6924a0a1fb53b279`（#404 合併後），沒有未提交的修改。與 7.9 的 `examples` 輪同一個版本。**在 #405（`1ca80ce`）、#406（`fd3adf5`）合併之前** |
| 量的時間（UTC） | `others` 輪 2026-12-12T22:57:59Z ～ 2026-12-13T01:58:12Z，六批合計 180.3 分鐘。兩輪合計 2026-12-12T15:51:36Z 起，606.7 分鐘 |
| 環境 | 與 7.9 相同（JDK 17.0.21.1、pitest 1.15.8、Darwin 22.6.0、8 核）；十二批的 init script 雜湊相同（`25ea218d…`） |
| 依據 | `merge_report.py` 寫出的 `summary.md`、`manifest.json`、`survivors.tsv`（796 筆：只有其他測試殺得掉 561、都殺不掉 235），沒有原始的 XML |

**數字**

| | 7.2（`575f0b86`） | 這一輪（`a6d9f062`） | 差 |
|---|---|---|---|
| `others` 殺死 | 2420 | 2466 | +46 |
| `others` 存活 | 298 | 281 | −17 |
| `others` 沒有執行到 | 228 | 199 | −29 |
| 兩邊都殺得掉 | 1834 | 1905 | +71 |
| 只有範例殺得掉 | 235 | 245 | +10 |
| 只有其他測試殺得掉 | 586 | 561 | −25 |
| **都殺不掉** | **291** | **235** | **−56** |

「都殺不掉」依套件（7.2 → 這一輪）：

| 套件 | 7.2 | 這一輪 | 差 |
|---|---|---|---|
| `application.reviewcase` | 52 | 45 | −7 |
| `application.sampling` | 33 | 33 | 0 |
| `application`（其餘） | 11 | 6 | −5 |
| `domain.reviewcase` | 15 | 14 | −1 |
| `domain.scoresheet` | 17 | 8 | −9 |
| `domain`（其餘） | 42 | 39 | −3 |
| `infrastructure` | 43 | 41 | −2 |
| `interfaces` | 76 | 47 | −29 |
| `reporting` | 2 | 2 | 0 |

235 筆的執行情形：兩輪都沒有執行到 89（7.4 是 107）、兩輪都執行到沒有斷言 96（114）、一輪沒有執行到另一輪存活 50（70）。資料類別 109、邏輯類別 126（這是腳本依名稱猜的分法，與 7.4 的 128、163 不一定是同一種分法，不直接相減）。

**−56 怎麼來的**

- 範例新殺掉 24 筆（7.9）。
- 其他測試新殺掉、範例殺不掉的 32 筆：`interfaces` 29 筆，其餘 3 筆。
- 這個拆法是從四個類別的總數推出來的（假設 `others` 輪沒有原本殺得掉、這一輪殺不掉的；四個類別的增減與這個假設相符）。手上沒有 7.2 那一輪的逐筆清單，所以沒有逐筆對。

**#401 的效果**

兩個版本之間，`acceptance` 以外的測試只改了一個檔：#401 的 `ScoreSheetApiTest`（`git diff --stat 575f0b86 a6d9f062 -- services/quality-inspection-service/src/test` 只有這一個檔）；`src/main` 沒有差異（7.9）。所以 `others` 輪多殺的 46 筆只能來自 #401 的三個 HTTP 測試，或兩次量測之間的誤差（只各跑一次，分不出來）。

| 套件 | `others` 殺死的增加 |
|---|---|
| `interfaces` | +29 |
| `application`（audit、common、project、scoresheet） | +14 |
| `domain.scoresheet` | +3 |
| 其餘套件 | 0 |

- 7.4 甲 4 預期的 14 筆：`ScoreSheetController` 的 `lambda$updateDraft$0`～`$3` 共 26 筆，`others` 輪全部殺死。
- 多出來的是 HTTP 測試順帶走到的 use case 與領域物件。46 筆裡 32 筆原本都殺不掉，14 筆是範例也殺得掉的（同上，從總數推的）。
- `ScoreSheetController` 還有 1 筆都殺不掉（`map` 第 171 行，回傳空字串），沒有判讀。

**「都殺不掉」裡已有結論的，現值**

| 項目 | 筆數 | 結論 |
|---|---|---|
| 授權 | 0 | 7.2 也是 0；查詢的 5 筆在「只有其他測試殺得掉」（7.3） |
| 拿掉寫入的呼叫 | 3 | `RetrySamplingBatchUseCase` 1、demo 種子資料 2 |
| 拿掉發事件的呼叫 | 0 | |
| 拿掉其他呼叫 | 22 | 7.4 乙的重複檢查 8（`requireFixable`、`ScoreItem` 3、`requireNoDuplicates`、`requireStatusDraft` 2、提交時的 `updateDraft`）、demo 種子資料 7、7.4 丁的輸出欄位 5（含提交的 `updatedAt`，7.4b 已裁決留著）、`RetrySamplingBatchUseCase` 1、`ApiKeyAuthFilter` 設定回應格式 1（沒有判讀） |
| `LocalStandaloneDemoDataSeed` | 12 | demo 資料（7.4 乙），與 7.2 相同 |
| `RetrySamplingBatchUseCase` | 4 | 延後的行為（7.4 戊），與 7.2 相同；另有 7 筆只有其他測試殺得掉 |
| `ReviewerAssignment` 的 `equals`、`hashCode`、`toString` | 4 | 裁決留著（7.4a 丁），會繼續存活 |
| `ProjectVersion` 的 `equals`、`hashCode`、`toString` 與 `existsSubmittedRereview` | 13 | #406 已刪。量的版本在 #406 之前，所以還在 |
| `validateWeightsForPublish` 的上限邊界 | 2 | 等價（7.4a 乙） |
| #405 要補的位置 | 12 | `GlobalExceptionHandler` 5、四個沒有內容的端點（重開、發布、啟用、停用）4、`ScoreSheetVersionId.parse` 3。量的版本在 #405 之前，所以還在 |

**這一輪還是不能回答的**

- **#405 的效果沒有量到。**（後來在 `f7e4f20` 重跑了完整一輪，結果在 7.11。） 十二批都是 `a6d9f062`，#405 不在裡面。上表的 12 筆是 #405 要補的位置在這個版本的現況，不是 #405 的結果。
- #406 之後 `src/main` 變了，變異的總數會少（至少上表的 13 筆），之後的一輪不能與這 2946 筆逐筆對。
- 如果 #405 殺掉那 12 筆、#406 拿掉那 13 筆，「都殺不掉」會是 210。這是推算，沒有量過；要在 `fd3adf5` 之後的版本重跑才知道。
- `others` 輪的 +46 沒有逐筆歸到測試；7.2 那一輪的逐筆清單不在 repo 裡。

### 7.11 第二次完整一輪：#405、#406 之後（2026-12-13，負責人的開發環境）

目的：回答 7.10 留下的題目——#405 的效果，以及刪掉死碼（#406）之後「都殺不掉」是多少。

| 項目 | 內容 |
|---|---|
| 程式的版本 | `main` 的 `f7e4f2031f695678ef1d78ab03f9ca7df5fcecd5`（#408 合併後），沒有未提交的修改。含 #405（`1ca80ce`）、#406（`fd3adf5`）。**在 #410 合併之前**（#410 補的 `DraftContentTest` 不在這一輪） |
| 量的時間（UTC） | 2026-12-13T02:14:01Z ～ 09:22:52Z。`examples` 輪六批 247.5 分鐘、`others` 輪六批 181.2 分鐘，合計 428.7 分鐘 |
| 環境 | 與 7.10 相同（JDK 17.0.21.1、pitest 1.15.8、Darwin 22.6.0、8 核）；init script 雜湊相同（`25ea218d…`） |
| 依據 | `merge_report.py` 寫出的 `summary.md`、`manifest.json`、`survivors.tsv`（782 筆：只有其他測試殺得掉 571、都殺不掉 211），沒有原始的 XML |

與 7.10（`a6d9f062`）之間，`src/main` 只有 #406 刪掉的死碼；`acceptance` 以外的測試只有 #405 的修改（`git diff --stat a6d9f062 f7e4f20 -- services/quality-inspection-service/src`）；`specs/` 沒有差異。兩輪的 `survivors.tsv` 用類別、方法、變異種類、說明逐筆對過。

**數字**

| | 7.10（`a6d9f062`） | 這一輪（`f7e4f20`） | 差 |
|---|---|---|---|
| 變異總數 | 2946 | 2933 | −13 |
| `examples` 殺死／存活／沒有執行到 | 2150／453／343 | 2151／452／330 | +1／−1／−13 |
| `others` 殺死／存活／沒有執行到 | 2466／281／199 | 2482／274／177 | +16／−7／−22 |
| 兩邊都殺得掉 | 1905 | 1911 | +6 |
| 只有範例殺得掉 | 245 | 240 | −5 |
| 只有其他測試殺得掉 | 561 | 571 | +10 |
| **都殺不掉** | **235** | **211** | **−24** |

「都殺不掉」有變的套件：`domain.project` 16 → 5、`domain.scoresheet` 8 → 6、`infrastructure` 41 → 39、`interfaces` 47 → 38；其餘套件與 7.10 相同。

211 筆的執行情形：兩輪都沒有執行到 72、兩輪都執行到沒有斷言 94、一輪沒有執行到另一輪存活 45。資料類別 110、邏輯類別 101（腳本依名稱猜的分法）。

**−24 怎麼來的（逐筆對）**

| 來源 | 筆數 | 內容 |
|---|---|---|
| #406 刪掉死碼 | −13 | `ProjectVersion` 的 `equals`、`hashCode`、`toString` 11 筆，`SubmissionQueryAdapter.existsSubmittedRereview` 2 筆：從報告裡消失，變異總數也少 13 |
| #405 補的測試 | −12 | 7.10 列的 12 筆全部變成「只有其他測試殺得掉」，見下表 |
| 兩次量測的差異 | +1 | `ScoreItem.fromInput` 第 69 行（拿掉 `requireText`）：7.10 那一輪範例殺得掉，這一輪殺不掉。程式、測試、範例都沒有變 |

7.10 推算的 210 與實測 211 差的就是最後這 1 筆。

**#405 的效果**

| 位置 | 筆數 | 7.10 → 這一輪（`others`） |
|---|---|---|
| `GlobalExceptionHandler`：`handleValidation` 2、`handleUnreadable`、`handleIllegalArgument`、`handleIllegalState` | 5 | 5 筆都沒有執行到 → 全部殺死 |
| 四個沒有內容的端點：`ReviewCaseController.reopen`、`ReviewProjectController` 的 `publishVersion`、`activate`、`deactivate` | 4 | 存活 → 殺死 |
| `ScoreSheetVersionId.parse` | 3 | 存活 → 殺死 |

- 12 筆都是其他測試殺的，範例照舊殺不掉，所以落在「只有其他測試殺得掉」（7.4a 第 6、9 件本來就判定不是規格層的行為）。
- `others` 輪共多殺 16 筆。另外 4 筆在 `interfaces`，是範例本來就殺得掉的（只有範例殺得掉 22 → 18、兩邊都殺得掉 123 → 127）；`survivors.tsv` 不列範例殺得掉的，所以沒有逐筆看到是哪 4 筆。

**兩次量測之間沒有原因的差異（5 筆）**

這是第一次有兩輪可以比。程式、測試、範例都沒有變，`examples` 輪的結果卻不同的有 5 筆：

| 位置 | 7.10 | 這一輪 |
|---|---|---|
| `ReviewCaseEntity` 的 `getCancelledAt`、`getClosedAt`、`getVersion`（3 筆） | 範例殺不掉 | 範例殺得掉 |
| `ScoreItem.fromInput` 第 69 行 | 範例殺得掉 | 範例殺不掉（變成都殺不掉） |
| `ScoreItem.parse` 第 79 行 | 範例殺得掉 | 範例殺不掉（其他測試殺得掉） |

- 查證（2026-12-13，雲端容器）：在同一個版本 `f7e4f20` 只對 `ScoreItem`、`ReviewCaseEntity` 重跑 `examples` 輪（Linux、4 核、JDK 17.0.21.1、pitest 1.15.8、同一份 init script，31.5 分鐘，71 筆，沒有逾時也沒有執行錯誤）。原始 XML 裡這 5 筆**全部是 `SURVIVED`**，每筆跑完 496～663 個範例都沒有變紅。
- 所以這 5 筆的「範例殺得掉」是假的：`ReviewCaseEntity` 3 筆錯在這一輪，`ScoreItem` 2 筆錯在 7.10 那一輪。照這個結果，這一輪的「只有其他測試殺得掉」應該是 574（不是 571）、「兩邊都殺得掉」1908（不是 1911）；「都殺不掉」211 不受影響。7.10 的「都殺不掉」應該是 236（不是 235）。
- 為什麼會假：`merge_report.py` 把 `KILLED`、`TIMED_OUT`、`MEMORY_ERROR`、`RUN_ERROR` 都算成殺死，寫進 `survivors.tsv` 之後分不出來。存活的變異要把執行到它的幾百個範例全部跑完，是最久的一種，最容易逾時。負責人機器上那兩輪的原始 XML 我沒有看到，所以「是逾時還是執行錯誤」還沒有確認；在那兩個輸出目錄對這 5 筆 `grep` 狀態就能確認。
- 還不知道的：整輪 2933 筆裡有多少筆是靠逾時或執行錯誤算成殺死的。這 5 筆只是兩輪剛好不一致才被看到；兩輪都逾時的不會出現在比對裡。
- `ScoreItem.fromInput` 的文字檢查在 7.4 乙判為等價（4 筆）；7.10 那一輪只剩 3 筆，這一輪回到 4 筆，與 7.4 的判讀一致。
- 之後看數字，個位數的增減不能直接當成測試的效果，要逐筆對；彙整要把逾時與執行錯誤分開列，才看得出哪些「殺死」不可靠。

**「都殺不掉」裡已有結論的，現值**

| 項目 | 筆數 | 與 7.10 比 |
|---|---|---|
| 授權／發事件 | 0／0 | 相同 |
| 拿掉寫入的呼叫 | 3 | 相同 |
| 拿掉其他呼叫 | 23 | +1（`ScoreItem.fromInput` 第 69 行） |
| `LocalStandaloneDemoDataSeed` | 12 | 相同 |
| `RetrySamplingBatchUseCase` | 4 | 相同 |
| `ReviewerAssignment` 的 `equals`、`hashCode`、`toString` | 4 | 相同（裁決留著） |
| `validateWeightsForPublish` 的上限邊界 | 2 | 相同（等價） |
| `ProjectVersion` 的三個方法與 `existsSubmittedRereview` | 0 | −13（#406 已刪） |
| #405 要補的位置 | 0 | −12 |

**這一輪的限制**

- 量的版本在 #410 之前；#410 補的 `DraftContentTest` 對 7.4a「還判斷不了」那幾筆的效果沒有量到。
- 只有 `survivors.tsv`，範例殺得掉的變異沒有逐筆清單，所以「只有範例殺得掉」與「兩邊都殺得掉」之間的移動只能看總數。
- 資料類別的 110 筆仍然沒有逐筆判讀。

### 7.12 第三次完整一輪：#470 之後（2026-12-15，負責人的開發環境）

目的：在 D-160～D-179 之後重新量一次整輪，並開始用 `docs/harness/mutation-runs/` 存紀錄（之後的增量以這次為底稿）。

| 項目 | 內容 |
|---|---|
| 程式的版本 | `main` 的 `bb333ef4f75b2ad89cfb5926ca86a74b2b9113b4`（#470 合併後），沒有未提交的修改 |
| 量的時間（UTC） | 2026-12-15T09:37:12Z ～ 14:06:11Z。`examples` 輪六批 126.2 分鐘、`others` 輪六批 142.8 分鐘，合計 269.0 分鐘 |
| 環境 | Windows 11、24 核、JDK 17.0.16、pitest 1.15.8；init script 雜湊與 7.11 相同（`25ea218d…`） |
| 依據 | `docs/harness/mutation-runs/2026-12-15-bb333ef4/` 的 `summary.md`、`manifest.json`、`mutations.tsv`、`state.tsv`。這一次每一筆變異都有原始狀態，不只是存活的 |

**數字**

| | 7.11（`f7e4f20`） | 這一輪（`bb333ef4`） | 差 |
|---|---|---|---|
| 變異總數 | 2933 | 2938 | +5 |
| `examples` 殺死／存活／沒有執行到 | 2151／452／330 | 2263／340／335 | +112／−112／+5 |
| `others` 殺死／存活／沒有執行到 | 2482／274／177 | 2491／272／175 | +9／−2／−2 |
| 兩邊都殺得掉 | 1911（訂正後 1908） | 2000 | +89 |
| 只有範例殺得掉 | 240 | 263 | +23 |
| 只有其他測試殺得掉 | 571（訂正後 574） | 491 | −80 |
| **都殺不掉** | **211** | **184** | **−27** |
| 靠逾時或執行錯誤算成殺死的 | 不知道（見 7.11） | **0** | |

- 這一輪的每一筆「殺死」都是測試變紅（`unreliable.tsv` 是空的）。7.11 擔心的假殺死，這一輪沒有。
- 與 7.11 之間 `src/main`、`specs/`、測試都改了不少（D-160～D-179），7.11 也沒有留下 `state.tsv`，所以只能比總數，不能逐筆歸因。範例多殺的 112 筆大多原本是「只有其他測試殺得掉」，現在落到「兩邊都殺得掉」。
- 184 筆的執行情形：兩輪都沒有執行到 70、兩輪都執行到但存活 70、一輪沒有執行到另一輪存活 44。資料類別 89、邏輯類別 95。

**抽選這一塊的 72 筆：判讀（2026-12-16）**

184 筆裡套件名稱有 `sampling` 的（`application.sampling`、`domain.sampling`、`infrastructure.persistence.sampling`、`interfaces` 的抽選 DTO 與 `SamplingController`）共 72 筆，逐筆讀了程式與 `specs/sampling-batch/`。這些類別在 `law/coverage.txt` 都是 `legislated`。

| 判讀 | 筆數 | 位置 | 理由 |
|---|---|---|---|
| 延後（執行頁） | 29 | `GetSamplingExecuteContextUseCase` 10、`SamplingExecuteContextView` 與 `PostExecuteSummary` 6、`SamplingExecuteContextResponse` 與兩個內層 DTO 11、`SamplingController.toExecuteContextResponse` 2 | `ruleSummary`、`previewReady`、`executing`、`executeFailed`、`previewStats`、`postExecuteSummary` 是 `unasserted`，列在 `deferred_behaviors`（D-086 第 10 點）。其中 `executing` 的判斷與 `FAILED` 的摘要也到不了：抽選是同步的，成功就是 `COMPLETED`、失敗不留批次（D-086 第 1 點），最新的批次不會是執行中或 `FAILED`；`previewStats` 一律是 null（D-093），`PreviewStatsDto` 的三個 getter 沒有執行到 |
| 延後（規則快照） | 4 | `RuleSnapshotSummary.getSamplingPolicy`、`SamplingBatchEntity` 的 `getSamplingPolicy`、`getSnapshotSummary`、`SamplingBatchRepositoryImpl.toEntity` 第 46 行（`setSnapshotSummary`） | `samplingPolicy` 固定 `MANUAL`、`snapshotSummary` 固定 null，`deferred_behaviors`（D-086 第 8 點） |
| 等價 | 8 | `ExecuteSamplingUseCase` 第 91 行、`PreviewSamplingPopulationUseCase` 第 50 行（`populationCount - excludedCount` 的減號換成加號）；`getExcludedCount` 換成回 0 的 5 筆（`SamplingBatch`、`SamplingBatchEntity`、`SamplingBatchSummary`、`SamplingBatchDetailView`、`SamplingPreviewResult`）；`toEntity` 第 40 行（拿掉 `setExcludedCount`，欄位預設就是 0） | `excludedCount` 一律是 0（SB-EXE-S8）。排除條件定案之前，這 8 筆沒有任何輸入能分出差別 |
| 沒有呼叫 | 22 | `RuleSnapshot` 的 `equals`、`hashCode`、`toString` 13，`SelectedCaseRef` 的 `equals`、`hashCode` 8，`SelectedCaseRefEntity.getId` 1 | 兩輪都沒有執行到。`src/main` 沒有比較這兩種值物件，也沒有放進集合；`SamplingBatch` 去重是用 `sourceCaseKey` 的字串集合。性質同 `ReviewerAssignment`（7.4，負責人裁決留著） |
| 到不了 | 2 | `SamplingBatch.reconstitute` 第 93 行、`SamplingBatchRepositoryImpl.toDomain` 第 71 行的 lambda | 從資料庫重建的批次，它的 `selectedCases` 只有重跑會再讀；查詢走 `SamplingBatchQueryAdapter`，直接讀 entity。重跑的成功路徑延後（D-086 第 2 點） |
| 到不了 | 2 | `ExportSamplingBatchResultUseCase`、`GetSamplingBatchDetailUseCase` 第 30 行的 `PROJECT_NOT_FOUND` | 批次找得到、專案卻不在：程式沒有刪專案的路徑 |
| 延後（重跑） | 4 | `RetrySamplingBatchUseCase` | 與 7.4、7.11 相同 |
| **閘門殺得掉，pitest 看不到** | 1 | `SamplingBatchDetailView.metadataOnly` 換成回 false | 見下面 |

**沒有找到規格層的缺口。** 72 筆都是延後、等價、到不了或沒有呼叫，沒有一筆是「規則有寫、範例沒守」。

**`metadataOnly` 那一筆：HTTP 契約閘門殺得掉**

- 改法：`metadataOnly()` 一律回 false，`SYSTEM_ADMIN` 讀批次詳情時，HTTP 回應變成完整形狀，裡面有 `"selectedCases": null`。D-147 第 3、4 點要的是沒有這個欄位。
- 範例沒有執行到：`system_admin_detail_has_no_selected_cases` 是 use case 層的範例，不經過 `SamplingController`。
- `SamplingControllerApiTest.getBatchDetail_systemAdmin_hasNoSelectedCases` 執行到了，但測試是綠的：它用 `jsonPath("$.data.selectedCases").doesNotExist()`，Spring 的 `doesNotExist()` 把值是 null 也當成「不存在」。
- 弄壞實驗（2026-12-16，本機，試完已還原）：照這個改法改程式，只跑這一支測試。JUnit 是綠的，但 `test` 任務最後的 HTTP 契約檢查失敗：「不符合任何一種形狀；最接近的是 full」「`$.data.selectedCases`：不可為 null」。所以 `./gradlew test` 與 CI 會擋下這個改法。
- pitest 只看 JUnit 的結果，不知道 `test` 任務最後還有契約檢查。所以**凡是只靠 HTTP 契約檢查守的行為，pitest 都會算成存活**，報告低估了 HTTP 這一層守得住的範圍。這是量測的限制，不是律法的缺口。
- 另外，`doesNotExist()` 守不住「欄位存在、值是 null」的回應。同一支測試檔裡第 220、225、400 行也用同樣的寫法，這次沒有逐一看它們要守的是什麼。

**這一輪的限制與下一步**

- 抽選以外的 112 筆「都殺不掉」還沒有判讀。最多的是 `GetReviewCaseScoreSheetUseCase` 9 筆，再來是 `interfaces` 的幾個 request／response DTO；`LocalStandaloneDemoDataSeed` 12 筆、`ReviewerAssignment` 4 筆不用再看。
- 「只有其他測試殺得掉」的 491 筆沒有逐筆判讀。
- 這一輪是 `docs/harness/mutation-runs/` 的第一筆紀錄。之後照 `scripts/mutation/README.md` 的「增量」只跑改過的類別，就能逐筆比對。

## 附錄：init script

```groovy
// pitest 試跑（草稿 102）：用 init script 掛上外掛，不改 repo 的 build.gradle
initscript {
    repositories { gradlePluginPortal(); mavenCentral() }
    dependencies { classpath 'info.solidsoft.gradle.pitest:gradle-pitest-plugin:1.15.0' }
}
allprojects { proj -> proj.plugins.withId('java') {
    proj.apply plugin: info.solidsoft.gradle.pitest.PitestPlugin
    def P = 'com.tzuchi.his.quality.inspection'
    def mode = System.getProperty('pitMode', 'unit')
    proj.pitest {
        pitestVersion = '1.15.8'
        junit5PluginVersion = '1.2.1'
        targetClasses = (System.getProperty('pitClasses') ?: "${P}.domain.*,${P}.application.*").split(',').toList()
        threads = 4
        outputFormats = ['XML', 'HTML']
        timestampedReports = false
        reportDir = proj.file("${proj.buildDir}/reports/pitest-${System.getProperty('pitTag', mode)}")
        jvmArgs = ['-Dspring.profiles.active=test', '-Xmx2g']
        exportLineCoverage = true
        if (mode == 'unit') {
            targetTests = ["${P}.domain.*", "${P}.application.*"]
            excludedTestClasses = ["${P}.application.reviewcase.SaveRereviewDraftIntegrityIntegrationTest",
                                   "${P}.application.reviewcase.InitialReviewIntegrityIntegrationTest",
                                   "${P}.application.reviewcase.UpdatedAtContractIntegrationTest",
                                   "${P}.application.reviewcase.FixInitialReviewConcurrencyTest"]
        } else if (mode == 'examples') {
            targetTests = ["${P}.acceptance.AcceptanceExamplesTest"]
            timeoutConstInMillis = 60000
        }
    }
} }
```

執行（在 `services/quality-inspection-service/`）：

```
./gradlew -I <init script> -DpitMode=unit pitest
./gradlew -I <init script> -DpitMode=examples -DpitTag=ex-domain -DpitClasses='com.tzuchi.his.quality.inspection.domain.*' pitest
```

報告在 `build/reports/pitest-<pitTag 或 pitMode>/`。驗收範例那一輪要分段，一次掃整個範圍在 4 核的機器上超過兩小時。
