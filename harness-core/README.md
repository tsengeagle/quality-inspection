# harness-core

修法機制的核心：判斷一次修改有沒有動到律法、有沒有照程序留下修法紀錄。不分程式語言，也不含任何專案專屬的設定。

版本見 `VERSION`。它做兩件事：分類與結構檢查（一定會做），以及核准簽章的驗證（清冊有要求時才做）。

## 這個目錄之後會搬走

它現在放在 `quality-inspection` 這個 repo 裡，目標是拆成獨立的 repo，讓任何專案都能安裝。為了之後拆得乾淨，這個目錄守三條規則：

1. 裡面的程式不得引用目錄外的任何路徑。專案專屬的設定一律從專案的律法清冊讀。
2. 測試只測自己，在暫存的 git repo 裡進行，不依賴所在專案的內容。
3. 所在專案使用它的方式，要和將來從外部安裝時相同，只差在來源位置。

## 內容

| 檔案 | 用途 |
|---|---|
| `law_check.py` | 判決程式。只用 Python 標準函式庫與 git |
| `law_sign.py` | 核准的入口。給它 PR／MR 的編號，它做完同步、顯示全部差異（一次一頁，看完才能簽）、簽章、推上核准檔。只用 Python 標準函式庫與 git |
| `law_approve.py` | 核准工具。核准者在自己的電腦上執行，對修法的內容雜湊簽章。`law_sign.py` 簽章時用的是它 |
| `APPROVING.md` | 核准者指引：準備金鑰（實體金鑰與替代的做法）、登記公鑰、每次怎麼核准 |
| `spec_lint.py` | 規格格式的檢查程式（格式見所在專案的 `specs/README.md`）。需要 PyYAML |
| `tests/` | 判決程式、核准工具、核准入口的測試 |
| `ci/github/law-check.yml` | GitHub Actions 的 workflow 範本 |
| `VERSION` | 版本號 |

GitLab CI 的範本尚未實作。

## 專案要自己準備的東西

| 檔案 | 內容 |
|---|---|
| 律法清冊（預設 `law/manifest.txt`） | 哪些路徑是律法、屬於哪一類；修法紀錄放哪個目錄；裁決紀錄是哪個檔案 |
| 修法紀錄的目錄（清冊裡用 `@amendments` 指定） | 每次修法一個 JSON 檔 |

清冊的格式：

```
@decision-log <裁決紀錄的檔案>
@amendments <修法紀錄的目錄>/
@allowed-with-amendment <修法 PR 可以一起改的路徑樣式>

<路徑樣式>  <類別>
```

- 類別：`ruling`、`spec`、`gate`、`tradition`、`baseline`。只有 `baseline` 的規則不同：只刪除行的修改免修法。
- 路徑樣式：`*` 比對一層目錄內的任意字元，`**` 可跨目錄，結尾是 `/` 表示整個目錄。一個路徑符合多行時以最後一行為準。
- **清冊必須把 `harness-core/`（或安裝後的位置）、CI 設定、清冊自己列為律法。** 否則 PR 可以直接改掉它們。

實際的例子見所在專案的 `law/manifest.txt` 與 `law/README.md`。

## 封閉的範例

`spec-profile.yaml` 有 `closed_output_roles` 時，`spec_lint.py` 要求這些角色讀得到的每一支查詢都有封閉的範例（`only` 封閉輸出的最外層與第一層的物件欄位）。沒有寫這一項就不檢查。規則與限制見所在專案的 `specs/README.md`。

範例斷言的 `output`、`only` 與步驟的 `save` 用到的第一層欄位，必須寫在那支 use case 的 `output.fields` 或 `output.variants`；`absent` 不檢查（D-133）。規則與限制見所在專案的 `specs/README.md`。

查詢有 `output.visible_to`、而目錄的 `http.yaml` 對這支查詢只有一種形狀時，角色看不到的第一層欄位在契約裡必須可以沒有值，否則要用 `variants` 寫出那個角色的形狀（D-147）。規則與限制見所在專案的 `specs/README.md`。

目錄的 `http.yaml` 每個端點 `data` 第一層的欄位，要等於那支 use case 的輸出欄位表；名稱不同時端點寫 `output_names`，`data` 直接是陣列時寫 `output_from`（D-148）。規則與限制見所在專案的 `specs/README.md`。

`spec-profile.yaml` 有 `role_denied_code` 時，每支查詢與命令（`kind: query`、`kind: command`）要有授權的範例（查詢 D-152，命令 D-156）：`guards` 裡錯誤代碼屬於 `denied` 分類的每一條，要有一個範例是這支 use case 被那個代碼拒絕；`actor.roles` 的每個角色，要有一個範例是只有那個角色的操作者成功執行。成功的情形到不了的 use case，在 `examples.yaml` 的 `not_covered` 用 `kind: unreachable` 的項目的 `usecases` 登記，就不要求成功的範例。沒有寫這一項就不檢查。規則與限制見所在專案的 `specs/README.md`。

`spec-profile.yaml` 有 `not_covered_kind_required: true` 時，擋下的 v2 目錄 `not_covered` 每一筆要有 `kind`（D-155）：`gap`（規則存在、範例驗不了）、`unreachable`（照規格的操作到不了）、`note`（說明，不能有 `rules`）。各類的筆數列在報告裡。寫了 `kind` 的項目不論有沒有這一項都檢查值。分類對不對不檢查。

`spec-profile.yaml` 有 `output_values` 時，擋下的 v2 目錄每支 use case 的輸出欄位表（含 `variants`，照 `output_types` 展開到最底層）的每個欄位，至少要有一個成功的範例斷言它的值（D-160）。`list` 只列出，`required` 擋下。`save` 存下而且後面有用到的欄位算斷言；`only`、`absent` 與只斷言到上層的不算。欄位上寫 `unasserted: <理由>` 就不要求；寫了卻有範例斷言它，兩種模式都擋。

## 合併衝突的標記

`spec_lint.py` 每次都會另外掃一次整個專案（不只規格目錄），文字檔裡留著合併衝突的標記時判定未通過，報告列出檔案與行號。

| 項目 | 規則 |
|---|---|
| 掃哪些檔案 | git 追蹤的檔案裡副檔名是 `.md`、`.yaml`、`.yml`、`.json`、`.txt`、`.java`、`.ts`、`.html`、`.scss`、`.gradle`、`.py` 的。不是 git 的工作目錄時掃整個目錄，跳過名稱以 `.` 開頭的資料夾與 `node_modules` |
| 什麼算標記 | 行首七個 `<` 加一個空白、行首七個 `>` 加一個空白；整行剛好七個 `=` 只有同一個檔案也有前兩者之一時才算 |
| 例外 | 沒有例外清單。只認行首，寫在行內（反引號、表格）的不算 |

## 規格檢查要的設定

`spec_lint.py` 不寫死任何專案路徑：

| 設定 | 來源 |
|---|---|
| 裁決紀錄 | 清冊的 `@decision-log`（`--manifest` 指定清冊，預設 `law/manifest.txt`） |
| 設計決策（`design_decision` 出處）所在的目錄 | `--design-docs` |
| 驗收範例與情境（`example`、`scenario` 出處）所在的目錄 | `--testing-docs` |
| 禁用的實作詞彙 | 規格目錄裡的 `forbidden-vocabulary.txt`，缺少時判定無法評估 |
| 操作者的欄位、錯誤分類、guard 順序的說明 | 規格目錄裡的 `spec-profile.yaml`，缺少時判定無法評估 |
| 預設的時鐘起始時間、不帶時區的時間用哪個時區 | `spec-profile.yaml` 的 `clock_start`、`local_time_zone`（`profile_version: 2`）。有 `spec_version: 2` 的規格時才需要 |

沒有設定 `--design-docs` 或 `--testing-docs` 時，用到該類出處的規則一律算問題，不會略過。

## 核准簽章

清冊加上下列指示之後，修法 PR 除了結構檢查，還要有核准者的簽章才會通過：

```
@approval-schemes ssh
@approvers-ssh <核准者清單的檔案>
@approvals-required 1
```

| 指示 | 說明 |
|---|---|
| `@approval-schemes` | 接受哪些簽章方案，用逗號分隔。目前支援 `ssh`。沒有這一行就不檢查簽章，報告會把它列為沒有評估的項目 |
| `@approvers-<方案>` | 那個方案的核准者清單在 repo 裡的路徑。`ssh` 用 OpenSSH 的 allowed_signers 格式 |
| `@approvals-required` | 需要幾個不同核准者的有效簽章，預設 1 |

運作方式：

- 判決程式為每次修法算一個**內容雜湊**：修法紀錄本身，加上每個被改動的律法檔案的內容與檔案模式（一般檔案、可執行檔、符號連結）。修法紀錄宣告夾帶建構時（見下一節），夾帶的程式也算在內。報告會印出這個值。
- 核准者用 `law_approve.py` 對這個值簽章，產生 `<修法紀錄的 id>.<核准者名稱>.approval.json`，和修法紀錄放在同一個目錄。
- 核准檔的欄位：`amendment`（修法紀錄 id）、`scheme`、`signer`、`digest`（被簽的內容雜湊）、`reviewed_commit`（核准者檢查的 commit）、`signature`。
- `reviewed_commit` 不在簽章裡，但必填，判決程式驗證它是存在的 commit（不是 tag）、在這次修改的歷史裡，而且在它上面重新認定的修法內容算出的雜湊等於 `digest`。
- 簽完之後，紀錄或律法檔案再有任何修改，雜湊就不同，簽章失效。
- 核准者清單和清冊一樣，讀的是 base 上的版本。**清冊必須把核准者清單列為律法。**

## 修法 PR 夾帶建構（D-184）

修法 PR 原則上不能夾帶律法與文件以外的修改（P4）。例外：**修改既有的規格**時，規格新寫的列要等程式改了才會通過；律法與程式分兩張 PR 的話，中間那張一定是紅的。這時修法 PR 可以把這次的建構一起帶上。

宣告寫在修法紀錄：

```json
{
  "id": "…",
  "decision": "D-<編號>",
  "reason": "…",
  "paths": ["…"],
  "carries_build": "<為什麼要夾帶：哪些既有的列在程式改之前會紅>"
}
```

宣告之後，P4 換成下面三項檢查，其餘照修法 PR：

| 檢查 | 不通過的情況 |
|---|---|
| 夾帶建構的理由（`carries_build`） | 不是非空的字串（`null`、空白、陣列、布林都不算） |
| 夾帶建構時修改了既有的規格 | 沒有修改任何 base 上已經存在、分類為 `spec` 的檔案（只新增或刪除規格不算：新的範圍照修法、建構、修法三張 PR） |
| 夾帶建構的提交標題以 `law+build:` 開頭並寫出裁決 | 範圍內沒有一個非 merge 提交的標題以 `law+build: ` 開頭並寫出紀錄的裁決編號；`decision` 是 `none` 時一律不通過 |

- 夾帶的程式**算進內容雜湊**：簽完之後程式再改一個字、或多加一個程式檔，簽章就失效。允許和修法放在一起的文件（`@allowed-with-amendment`）照舊不算。
- 報告會另外列出「夾帶的建構」。核准工具（`law_approve.py`、`law_sign.py`）列出的「簽章涵蓋的檔案」也包含它們。
- 問題側涵蓋清單照樣檢查夾帶的程式。
- 標題的規定是讓人在 PR／MR 清單上就看得出這張同時是律法與建構。PR／MR 的標題也用同樣的開頭（判決程式讀不到 PR 標題，這一條由開 PR 的人遵守）。
- 沒有宣告時，雜湊的算法與以前相同，已經簽過的修法不必重簽。

## 問題側涵蓋清單

清冊加上 `@coverage <清單檔案>` 之後，每個 PR（建構 PR 也一樣）都會檢查問題側的修改是否在清單內。清單讀 base 上的版本，所以清單本身要列為律法。

```
@problem-side <路徑樣式>                 問題側的範圍，可以有多行
<路徑樣式>  legislated     <規格>         已立法：規格（目錄或檔案）必須存在於 base
<路徑樣式>  grandfathered  <說明>         未立法但暫准
```

| 修改的檔案 | 判決 |
|---|---|
| 不在 `@problem-side` 範圍內 | 不檢查 |
| 刪除 | 不檢查 |
| 符合 `legislated` | 規格存在就通過。規格可以是目錄（aggregate），也可以是檔案（跨 aggregate 的共用層，例如 `specs/http-common.yaml`，D-061） |
| 符合 `grandfathered` | 通過；報告列出「未立法範圍的修改」，在 GitHub Actions 上另外輸出 `::warning` |
| 不符合任何一行 | 未通過：未立法的新範圍 |

路徑樣式的寫法與清冊相同，一個路徑符合多行時以最後一行為準。樣式是目錄時，目錄裡之後新增的檔案也算符合，不會被擋下；要讓新檔案先經過修法，就一個檔案寫一行（本專案的清單全部逐檔登記，D-127）。清單格式錯誤、缺少 `@problem-side`、或 base 上沒有清單檔案時，判定無法評估。

新增簽章方案的方式：在 `law_check.py` 的 `VERIFIERS` 登記一個驗證函式，輸入是核准者清單、核准者名稱、被簽的訊息、簽章。

`ssh` 方案不限定金鑰的種類：實體金鑰、電腦內建的驗證器、由 agent 保管的金鑰、有密碼保護的私鑰檔都能簽，判決程式只看簽章對不對得上核准者清單裡的公鑰。各種做法的強度與限制見 `APPROVING.md` 第七節。核准工具會拒絕沒有密碼保護的私鑰檔，以及已經載入 ssh-agent 的有密碼私鑰；這是防不小心，判決程式分不出來。

核准者的操作步驟見 `APPROVING.md`。

## 建構依據的裁決

清冊加上 `@build-ruling required` 之後，建構 PR 要宣告它依據的裁決，而且那個裁決已經在 **base** 的決策紀錄（`@decision-log`）裡生效。沒有這一行時不檢查。

修法 PR 還沒合併時，它新增的裁決不在 base，依據它的建構 PR 就過不了；修法合併之後自動放行。這擋的是「依據還沒生效的裁決所做的建構先併進主線」。

宣告寫在提交訊息：

| 寫法 | 意思 |
|---|---|
| 提交的**標題**裡有 `D-<編號>` | 依據這個裁決。可以有好幾個；位數要與決策紀錄裡的編號相同，位數不同的代號（例如批次「D-1」）不算 |
| 提交訊息裡有一行 `Ruling: none — <理由>` | 沒有裁決可指（清理、純重構、升級相依套件）。理由必填；分隔符號可以是 `—`、`-`、`:` |

判決：

| 情況 | 判決 |
|---|---|
| 差異裡沒有程式（只改文件、只縮短基線） | 不檢查 |
| 修法 PR | 不檢查（修法 PR 不能夾帶程式；宣告夾帶建構的，改由「修法 PR 夾帶建構」一節的標題檢查要求寫出裁決） |
| 範圍內的非 merge 提交都沒有宣告 | 未通過 |
| `Ruling: none` 沒有寫理由 | 未通過 |
| 宣告的裁決不在 base 的決策紀錄 | 未通過 |
| 宣告的裁決狀態不是 `accepted`，或讀不到狀態 | 未通過 |
| 有 `Ruling: none` 而且有理由 | 通過；報告列出「沒有對應裁決的建構」，在 GitHub Actions 上另外輸出 `::warning` |

- 以 PR 為單位：`merge-base..head` 之間所有非 merge 提交的宣告合起來看，不要求每一個提交都有。
- 裁決的狀態：決策紀錄裡該裁決的段落中，`Status` 標題之後第一個非空行開頭用反引號括起來的字。
- 這項檢查只看程序。宣告了不相干但存在的裁決、把有依據的建構寫成 `Ruling: none`，判決程式分不出來；後者會出現在提醒裡，由負責人在合併前看。

## 執行

```bash
python3 harness-core/law_check.py --base <合併的目標 commit> --head <要檢查的 commit>
```

| 參數 | 說明 |
|---|---|
| `--base` | 合併的目標。清冊讀這個 commit 上的版本 |
| `--head` | 要檢查的 commit |
| `--repo` | git 工作目錄，預設是目前目錄 |
| `--manifest` | 清冊在 repo 裡的路徑，預設 `law/manifest.txt` |

結束代碼：`0` 通過，`1` 未通過，`2` 無法評估。無法評估不算通過。

需求：Python 3.8 以上、git。清冊要求 SSH 簽章時，另外需要 OpenSSH 8.2 以上的 `ssh-keygen`。

## 安裝到另一個專案（目前的做法）

還沒有拆成獨立的 repo，所以目前只能複製：

1. 把整個 `harness-core/` 複製到專案裡。
2. 寫專案自己的律法清冊。
3. 把 `ci/github/law-check.yml` 複製到專案的 `.github/workflows/`。
4. 在專案的 CI 裡執行 `python3 -m unittest discover -s harness-core/tests`。

複製的做法收不到之後的修正。拆成獨立的 repo 之後，改成用版本號引用。

## CI 上的兩個要點

- **判決程式不能取自被檢查的那一方。** 範本用 `pull_request_target`，再用 `git show` 從 base 的 commit 把判決程式抽出來執行，所以 PR 改不到判決自己的程式。
- **不執行 PR 的任何程式。** 工作目錄裡是 PR 的檔案，job 只用 git 讀它們。

## 測試

```bash
python3 -m unittest discover -s harness-core/tests -v
```
