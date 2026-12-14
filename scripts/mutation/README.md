# 後端的變異測試（pitest）

把程式故意改錯一小處（一個「變異」），看測試會不會變紅。變紅是「殺死」，全綠是「存活」。
背景、第一次試跑的結果與限制見 `docs/harness/102-mutation-testing-trial-draft.md`。

這套東西不在 `check` 裡，也不是閘門。負責人 2026-12-14 決定：不定期跑，手動、只跑必要的範圍（草稿 102 的 M-3）。
平常用「增量」：只跑上一次紀錄之後有改動的部分，見下面的「增量」。

## 檔案

| 檔案 | 用途 |
|---|---|
| `scripts/mutation/pitest.init.gradle` | 用 Gradle 的 init script 掛上 pitest，不改 `build.gradle`。刻意不放在 `services/quality-inspection-service/gradle/`：那裡是律法路徑 |
| `scripts/mutation/run_backend.py` | 分批執行，結果存檔，中斷後重跑會跳過已完成的批次 |
| `scripts/mutation/merge_report.py` | 彙整各批的結果，寫出 `summary.md`、`survivors.tsv`、`mutations.tsv`、`state.tsv`、`manifest.json`；`--base` 疊在上一次的紀錄上 |
| `scripts/mutation/plan.py` | 增量的計畫：從上一次的紀錄到現在改了什麼、要跑哪些類別，寫出分批檔 |
| `scripts/mutation/record.py` | 把彙整過的結果存進 `docs/harness/mutation-runs/`，在 `ledger.tsv` 加一列 |

## 輪與批

一「輪」是用哪些測試去殺變異：

| 輪 | 測試 | 意義 |
|---|---|---|
| `examples` | 只有 `AcceptanceExamplesTest`（`specs/` 的範例） | 律法守不守得住 |
| `others` | `acceptance`、`architecture` 套件以外的全部測試（單元、整合、HTTP） | 建構者的測試守不守得住 |
| `unit` | `domain`、`application` 測試套件裡不啟動 Spring 的測試 | 幾分鐘跑完，只用來確認環境 |

一「批」是被變異的範圍，依套件分：`domain`、`application-reviewcase`、`application-rest`、
`infrastructure`、`interfaces`、`reporting`（`python3 scripts/mutation/run_backend.py --list`）。

完整的一次是 2 輪 × 6 批 = 12 個批次。

## 前置條件

- JDK 17，`JAVA_HOME` 指向它（macOS：`export JAVA_HOME=$(/usr/libexec/java_home -v 17)`）。不是 17 腳本會直接停下來；
  這個專案的 Gradle 用比較新的 JDK 會失敗，訊息是 `Unsupported class file major version`。
- 連得到 Gradle Plugin Portal 與 Maven Central（第一次要下載 pitest）。
- 工作目錄是乾淨的 `main`（或你要量的那個 commit），而且 `./gradlew check` 是綠的。
  有測試本來就紅，pitest 會直接停下來。
- Python 3.8 以上，不需要另外裝套件。
- 跑的時候不要同時做別的重工作；CPU 被搶，變異會被誤判成逾時（逾時算殺死，分數會虛高）。

Windows 用 `py -3` 或 `python` 取代下面的 `python3`；腳本會自己改用 `gradlew.bat`。

## 步驟

以下都在 repo 的根目錄執行。

### 1. 記下量的是哪個版本

```
git status --short        # 應該沒有輸出
git rev-parse HEAD
```

### 2. 確認環境（幾分鐘）

```
python3 scripts/mutation/run_backend.py --rounds unit --batches domain
```

看到「完成」就代表 pitest 下載得到、跑得起來。失敗時看訊息裡那個 `.log` 的最後幾十行。
只跑 `unit` 那一輪時，結果寫在 `build/reports/mutation-check/`，不會混進步驟 3 的結果。

### 3. 完整執行

```
python3 scripts/mutation/run_backend.py
```

- 預設是 `examples`、`others` 兩輪，全部六批，依序跑。
- 每完成一批印一行，並把耗時記在輸出目錄的 `timings.tsv`。
- 一批之內沒有進度百分比。另開一個終端機 `tail -f <那一批的 .log>` 看得到 pitest 走到哪個階段；
  進入變異分析之後會安靜到整批結束。想要更密的進度就細分批次（見下面）。
- 筆電不要睡眠（macOS 可以另開終端機跑 `caffeinate -i`）；睡眠再醒來，進行中的變異可能被判成逾時。
- 可以隨時中斷（Ctrl-C）。重跑同一個指令，已經有結果的批次會跳過；跑到一半的那一批會從頭來。
- 每一批的結果旁邊有一個 `<輪>__<批>.meta.json`，記下量的條件：commit、工作目錄有沒有未提交的修改、輪、被變異的範圍、
  兩個逾時設定、init script 的雜湊。續跑前會核對；條件與上次不同（換了 commit、改了分批的 glob、改了逾時）、
  沒有這個檔、或工作目錄有未提交的修改，腳本會停下來，不沿用舊結果。這時換一個 `--out` 目錄，或加 `--redo` 重跑。
- 想分天跑：`--rounds examples` 先跑一輪，或 `--batches domain,reporting` 只跑幾批。
- 核心多、記憶體夠（每個執行緒約 2 GB）可以不指定 `--threads`，用全部核心；要留資源做別的事就指定小一點。

### 4. 彙整

```
python3 scripts/mutation/merge_report.py --out services/quality-inspection-service/build/reports/mutation
```

產出在同一個目錄：

| 檔案 | 內容 |
|---|---|
| `summary.md` | 各輪的殺死比例；每個變異「範例殺不殺得掉 × 其他測試殺不殺得掉」的四種分類，全部與依套件；拿掉授權、寫入、發事件呼叫的變異；耗時 |
| `survivors.tsv` | 「都殺不掉」與「只有其他測試殺得掉」的逐筆清單。第一列是 `#` 開頭的來源（commit、有沒有未提交的修改、量的時間、輪、筆數），讀的程式要跳過 |
| `state.tsv` | 給程式讀的完整狀態：一輪一筆變異一列，變異的身分不省略（含方法簽章、指令位置），加上狀態、殺死它的測試、在哪個 commit 量的。下一次增量以它為底稿 |
| `mutations.tsv` | 全部的變異，一筆一列：四種分類、每一輪的原始狀態（`KILLED`、`TIMED_OUT`、`SURVIVED`、`NO_COVERAGE`…）、每一輪殺死它的測試、每一輪在哪個 commit 量的（`<輪>_commit`）。`survivors.tsv` 不列範例殺得掉的；要查「這一筆為什麼算殺死」、要逐筆比較兩次量測，用這個檔 |
| `unreliable.tsv` | 靠逾時、記憶體不足、執行錯誤算成殺死的變異，逐筆。見下面「逾時的複查」 |
| `recheck-<輪>.batch` | 那一輪有上面這種變異時才有：只含那些類別的分批檔，給複查用 |
| `manifest.json` | 給程式讀的來源：commit、量的時間與環境、各輪的批數、四類的筆數、每一批的 `.meta.json` 內容。要比較兩次量測時讀這個 |
| `timings.tsv` | 每完成一批加一列：輪、批、分鐘、commit、完成時間（UTC）。`--redo` 重跑的批次會多一列，不會蓋掉舊的 |
| `<輪>__<批>.xml`、`.log`、`.meta.json` | pitest 的原始結果、執行紀錄、量的條件 |

輸出目錄在 `build/` 底下，不進版控。要留下來就把 `summary.md`、`survivors.tsv`、`mutations.tsv`、`unreliable.tsv`、
`manifest.json`、`timings.tsv` 連同步驟 1 的 commit 一起存到別處。交給別人判讀時 `mutations.tsv` 一定要附：
只有它有範例殺得掉的那些變異的原始狀態。

每一批的 HTML 報告在 `services/quality-inspection-service/build/reports/pitest-<輪>__<批>/index.html`，
可以逐行看哪個變異存活。

## 增量

只跑上一次紀錄之後有改動的部分，結果疊在上一次的紀錄上，得到完整的現況。紀錄存在 repo 的
`docs/harness/mutation-runs/`（兩台電腦都拿得到），`ledger.tsv` 一次一列。

### 第一次：整輪，然後存紀錄

```
python3 scripts/mutation/run_backend.py --out <目錄>
python3 scripts/mutation/merge_report.py --out <目錄>
python3 scripts/mutation/record.py --out <目錄> --note "第一次的整輪"
```

以前跑過、輸出目錄還在的（例如草稿 102 的 7.11 那一輪），可以不重跑：用這個版本的 `merge_report.py` 對那個目錄重新彙整
（會寫出 `state.tsv`），再 `record.py`。那個 commit 要是現在 `HEAD` 的祖先。

`record.py` 存好後提交 `docs/harness/mutation-runs/` 的變更（文件 PR，`Ruling: none`）。

### 之後：先看計畫，再決定跑什麼

```
python3 scripts/mutation/plan.py                       # 只印計畫
python3 scripts/mutation/plan.py --write next          # 寫出 next-examples.batch、next-others.batch，並印出要跑的指令
```

計畫列出每一輪要跑的類別與理由、估計的耗時（上次那些類別的筆數 × 上次那一輪每筆的平均）、建議整輪的理由、相鄰的類別。
分批檔可以手改：刪掉不想跑的類別，或把相鄰類別那一行的 `#` 拿掉。然後照印出的指令跑：

```
python3 scripts/mutation/run_backend.py --rounds examples --batch-file next-examples.batch --out <目錄>
python3 scripts/mutation/run_backend.py --rounds others --batch-file next-others.batch --out <目錄>
python3 scripts/mutation/merge_report.py --out <目錄> --base docs/harness/mutation-runs/<上一次>
python3 scripts/mutation/record.py --out <目錄> --note "為什麼跑、跑了什麼"
```

只想跑一輪就只跑那一行；沒跑的那一輪沿用底稿（改過的類別除外，見下表）。

### 差異怎麼對到範圍

| 從上一次的紀錄到現在改了什麼 | 這次要跑 |
|---|---|
| `src/main` 的類別（新增、修改） | 那些類別，每一輪 |
| `src/main` 的類別被刪除 | 不用跑；彙整時從底稿拿掉 |
| `specs/<目錄>/` 只有新增的行 | 不用跑：多了範例只會多殺，不會變差 |
| `specs/<目錄>/` 有刪除或修改的行 | `examples` 輪，套件名稱有那個目錄對應的一段的類別（`plan.py` 的 `SPEC_AREAS`，例如 `review-case` → `reviewcase`、`submission`） |
| `src/test` 的測試 | `others` 輪，與那支測試同一個套件的類別 |
| 範例執行器（`acceptance/`）、`testfixture/`、init script、建置設定、`src/main/resources`、`src/test/resources`、`specs/` 最上層的設定 | 建議整輪（量的條件或共用的東西變了） |
| 要跑的類別超過全部的 30% | 建議整輪 |

「建議整輪」只是印出來，不會擋；跑不跑由負責人決定。

### 彙整怎麼疊（`merge_report.py --base`）

對底稿的每一輪、每一筆變異：

| 情形 | 處理 |
|---|---|
| 類別的原始碼已經不在 | 拿掉 |
| 這一輪這次有掃這個類別 | 以這次為準 |
| 類別的原始碼改過，這一輪這次卻沒有掃 | 作廢（過期）：行號已經對不上。那個類別在那一輪算成沒有掃到，`summary.md` 會列出筆數 |
| 其他 | 沿用底稿，記著它原本是在哪個 commit 量的 |

要疊的條件：這次的每一批都在同一個 commit、有 `.meta.json`（用來知道掃了哪些類別）；底稿的 commit 是這次的祖先。
不成立就停下來，改跑整輪。

### 增量看不到的

- **別的類別改了，沒改的類別結果也可能變**：例如 A 有一個檢查，原本拿掉它範例會變紅；之後 B 在呼叫 A 之前自己先做了同樣的檢查，
  拿掉 A 的檢查範例就不會變紅了。A 沒改，增量不會重跑它，報告仍然說它被殺掉。相鄰的類別（直接引用改過的類別、或被它引用的）
  就是為了這個列出來的；更遠的影響要靠偶爾跑整輪。
- **規格的目錄對到套件是近似的**：範例走過的路很廣（`interfaces`、`infrastructure` 也會走到），只對到套件名稱有那一段的類別。
  範例刪改得多時，跑整輪比較穩。
- 相鄰的類別是看原始碼的文字找的（`import` 與同套件裡出現的名稱），不是解析 Java；會多抓，不太會漏抓直接的引用。

## 逾時的複查

pitest 把逾時（`TIMED_OUT`）、記憶體不足（`MEMORY_ERROR`）、執行錯誤（`RUN_ERROR`）都算成殺死，彙整也照這個算法。
但它們不是「測試變紅」：機器忙的時候，一個其實存活的變異也會逾時，於是同一個版本跑兩次，分類會不一樣
（第一次遇到的經過在 `docs/harness/102-mutation-testing-trial-draft.md` 的 7.11）。

彙整會把這種變異另外列出來：

- `summary.md` 的「各輪」多一欄「其中逾時或執行錯誤」，另有一節列出各輪的筆數，以及「如果這些都不算殺死」四類會是多少。
- `unreliable.tsv` 是逐筆清單。
- 那一節最後印出複查要跑的兩個指令。

複查是把那些類別用少一點的執行緒單獨重跑，再併回來，以重跑的為準：

```
python3 scripts/mutation/run_backend.py --rounds examples --batch-file <out>/recheck-examples.batch --threads 2 --out <out>/recheck
python3 scripts/mutation/merge_report.py --out <out> --recheck <out>/recheck
```

- 重跑要在同一個 commit、工作目錄乾淨的狀態下做；commit 不同，或重跑的結果沒有 `.meta.json`，彙整會停下來不併入。
- 只蓋同一輪、原本就掃到的變異。分批檔是整個類別，所以那個類別其他的變異也會跟著重跑一次；
  與原本不同的每一筆都列在 `summary.md` 的「重跑後改判」。
- 「重跑後改判」裡原本是 `KILLED`、重跑變成 `SURVIVED` 的，是另一種問題：那個測試不是每次都變紅。表的最後一欄是當時殺死它的測試。
- 重跑還是逾時的，會留在 `unreliable.tsv`；那多半是變異真的造成了無窮迴圈，可以當作殺死。
- 沒有 `--recheck` 重新彙整，就回到沒有併入的結果；原始的 `.xml` 不會被改。


這裡有兩種「逾時」，不要混在一起：

| 種類 | 是什麼 | 怎麼調 |
|---|---|---|
| 單一變異的逾時 | pitest 對每個變異設的上限：那些測試正常的耗時 × 倍數 + 固定毫秒數。超過就把這個變異記為 `TIMED_OUT`（算殺死），繼續跑下一個。它的用途是擋下變異造成的無窮迴圈 | `--timeout-factor`（預設 1.25）、`--timeout-const-ms`（預設 60000） |
| 一整批跑多久 | 沒有上限。腳本與 pitest 都不會因為一批跑太久而停下來。第一次試跑被停掉，是雲端容器對背景工作的兩小時限制，自己的機器沒有這個限制 | 不用調；想讓每一批短一點就細分批次 |

逾時誤判太多（機器慢或很忙，`.xml` 裡 `TIMED_OUT` 很多）就把兩個值調大；調大只會讓真的卡住的變異多等一下。

分批的基準是「被變異的類別」，預設依套件切成六批。切法不影響結果，只影響中斷時要重跑多少、每一批要跑多久。
要細分就寫一個分批檔：

```
python3 scripts/mutation/run_backend.py --list > my-batches.txt     # 預設的六批，當範本
```

一行一批，「名稱 glob[,glob…]」，`#` 開頭是註解。glob 是類別的全名，可以細到類別名稱的開頭：

```
reviewcase-queries   com.tzuchi.his.quality.inspection.application.reviewcase.Get*,com.tzuchi.his.quality.inspection.application.reviewcase.List*
reviewcase-query-dto com.tzuchi.his.quality.inspection.application.reviewcase.query.*
```

```
python3 scripts/mutation/run_backend.py --batch-file my-batches.txt
```

注意：

- 分批檔取代預設的六批。沒有寫進去的類別不會被掃到，腳本不會檢查有沒有漏；細分一個套件時，要把它底下的類別全部分完。
  `套件.*` 會包含子套件，所以 `…reviewcase.*` 與 `…reviewcase.query.*` 一起寫會重複掃（結果不會錯，只是多花時間）。
- 輸出目錄就是「一次量測」的單位：彙整讀的是目錄裡全部的 `<輪>__<批>.xml`，不管是哪一次執行產生的。
  試跑、實驗請另外指定 `--out`。
- 換了分批之後，名稱不同的舊批次結果檔還留在輸出目錄，彙整時會一起算進去（名稱相同、glob 不同的，續跑時就會被擋下）。
  同一個變異出現在兩批時，有一筆殺死就算殺死。想要乾淨的結果就換一個 `--out` 目錄。
- 逾時設定也是量的條件。跑到一半改了 `--timeout-*`，已完成的批次要用 `--redo` 重跑，或換 `--out`。
- 批次名稱不能有連續兩個底線（檔名用它分隔輪與批）。

## 怎麼讀結果

| 分類 | 意思 | 通常的處理 |
|---|---|---|
| 兩邊都殺得掉 | 範例與建構者的測試都守 | 不用處理 |
| 只有範例殺得掉 | 律法有守 | 不用處理 |
| 只有其他測試殺得掉 | 律法沒有守，現在碰巧有測試守 | 看是不是該有範例的規則（例如授權）；是的話補範例 |
| 都殺不掉 | 沒有東西守，或是等價變異 | 逐筆判讀；先看「拿掉呼叫」的 |

## 已知的限制

- **等價變異**：改了之後行為其實沒變（例如拿掉一個永遠會過的檢查），沒有測試殺得掉。工具分不出來，
  所以分數到不了 100%，也不適合設門檻。
- **只量測試與程式的關係**。程式與規格不一致、規格少一條規則，都看不出來。
- **逾時算殺死**。機器忙的時候分數會虛高；`summary.md` 沒有把逾時分開列，要看就查 `.xml` 裡的 `TIMED_OUT`。
- `merge_report.py` 用完整的變異身分對兩輪（類別、方法與簽章、行號、改法、說明、位元組碼裡的位置），筆數與 pitest 自己報的相同。
  只有分批重疊、同一個變異被掃兩次時才會合併，合併時有一筆殺死就算殺死。
- `summary.md` 開頭的「這份報告量的是什麼」列出 commit、有沒有未提交的修改、量的時間、JDK、pitest、機器；各批的 commit 不同、缺 `.meta.json`、或量的時候有未提交的修改，會印「注意」。量的時間與環境（`.meta.json` 的 `measured`）只是紀錄，續跑時不核對：換一台機器續跑是允許的，但耗時不能放在一起比。
- 程式、測試、設定都沒有變時，Gradle 不會重跑 pitest，直接沿用 `build/` 裡上一次的報告（`--redo` 也一樣）。結果是對的，但那一批的耗時只有幾秒，不是量測值；執行時與 `summary.md` 都會註明。要重新量耗時，先刪掉 `build/reports/pitest-<輪>__<批>/`。
- 範例的筆數沒有另外記：範例與程式在同一個 commit，版本已經涵蓋。
- `summary.md` 的「資料類別」是依類別名稱猜的。
- `unit` 那一輪的排除名單寫死在 init script 裡（四支放在 `application` 套件的整合測試）；那裡新增整合測試時，
  這一輪會變慢，但結果不會錯。

## 實測紀錄

| 日期 | 範圍 | 機器 | 結果 |
|---|---|---|---|
| 2026-12-11 | `unit`、`examples` 兩輪，`domain` 與 `application` | 雲端容器，4 核 | `unit` 2 分 39 秒；`examples` 三批共 119 分鐘。見草稿 102 |
| 2026-12-12 | `examples`、`others` 兩輪，`reporting` 一批（83 個變異），用本目錄的腳本 | 雲端容器，4 核 | `examples` 2.3 分鐘、殺死 86%；`others` 3.1 分鐘、殺死 88%。整合與 HTTP 測試在 pitest 底下跑得起來；重跑時已完成的批次有跳過；彙整得到 76 筆 |
| 2026-12-12 | `--batch-file`（兩批，其中一批細到類別名稱 `Get*`、`List*`）、`--timeout-const-ms`、`--timeout-factor`、`--threads` | 雲端容器，4 核 | 自訂的兩批跑完（33、222 個變異）；三個選項確認有傳進 pitest 的設定 |
| 2026-12-12 | 續跑前的核對、彙整的變異身分（#395 審查之後的修正） | 雲端容器，4 核 | 條件相同會跳過；改 glob、改逾時、缺 `.meta.json` 都被擋下；彙整對缺 `.meta.json` 的批次印出注意。用試跑的四份結果重算：2019 筆，與 pitest 自己報的相同（修正前是 1903） |
| 2026-12-12 | 報告自己帶來源（commit、量的時間與環境） | 雲端容器，4 核，JDK 17 | `unit × domain` 實跑：`.meta.json` 有 `measured`；條件相同、以及舊格式（沒有 `measured`）的紀錄都照常跳過；`summary.md` 的來源表、`survivors.tsv` 的第一列、`manifest.json`、`timings.tsv` 的五欄都對得上；有未提交的修改時三處都標出來；Gradle 沿用舊結果時（0.1 分鐘）有註明，刪掉報告目錄後重跑是 1.3 分鐘、沒有註明 |
| 2026-12-12 | 負責人的 macOS 開發機第一次執行 | macOS | 預設的 JDK 是 21，Gradle 7.6.4 編譯 init script 就失敗；改用 JDK 17 後 `unit` × `domain` 1.4 分鐘跑完。因此加了 JDK 版本的檢查，`unit` 那一輪改寫到獨立的目錄 |
| 2026-12-14 | 增量（`plan.py`、`merge_report.py --base`、`record.py`） | Windows 11，Python 3 | 自己的測試 27 個通過（新增 11 個，在暫存目錄建 git repo 走完整條路）；拿掉「過期」與「只新增範例不用跑」兩條判斷時各有測試變紅，還原後全綠。對真的 repo 以 `a6d9f062` 為底稿跑 `plan.py`（假的 `state.tsv`，沒有變異的筆數）：改過的類別 4 個，`examples` 輪 142 個類別（`specs/review-case/` 有刪改，整個 `reviewcase` 都列進來，超過 30% 印出建議整輪）、`others` 輪 70 個、相鄰 13 個，約 1 秒。沒有實際跑 pitest |

其餘十個批次的 `others` 輪還沒有在任何機器跑過，耗時未知。

## 常見的訊息

- `Project uses Spring, but the Arcmutate Spring plugin is not present`：pitest 在推銷付費的外掛，可以忽略，不影響結果。
- `tests failing without mutation` 之類的訊息、而且很快就結束：基準不是綠的，先讓 `./gradlew check` 通過。
- 某一批跑很久沒有輸出：正常，pitest 只在一批結束時寫報告。看得到 Java 行程在吃 CPU 就是還在跑。
