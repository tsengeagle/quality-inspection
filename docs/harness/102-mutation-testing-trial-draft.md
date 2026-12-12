# 草稿 102：變異測試（pitest）試跑

狀態：**草稿，等負責人裁決**。本文件不是律法。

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
