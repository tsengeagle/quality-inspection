# 草稿 78：`frontend-check` 判斷 PR 有沒有動到前端的那一段

狀態：**已裁決（D-129，2026-12-05）**。F-1～F-5 照建議；F-4 的位置後來改成 `.github/workflows/`（見該列）。題目清單第 3 題剩下的一項；負責人 2026-12-05 決定要驗 D-105 的跳過條件，驗的結果在 `docs/review/gate-experiments-2026-12-05.md` 第九節。本文件不是律法。

## 起因

D-105：PR 沒有動到 `frontends/` 也沒有動到 `frontend-check.yml` 時，`frontend-check` 跳過「安裝 Playwright」與「E2E」兩步。判斷是 workflow 裡的一段 shell：

```sh
e2e=true
if [ "$EVENT_NAME" = "pull_request" ] && files=$(git diff --name-only HEAD^1 HEAD); then
  if ! printf '%s\n' "$files" | grep -qE '^(frontends/|\.github/workflows/frontend-check\.yml$)'; then
    e2e=false
  fi
fi
```

驗的結果（實驗紀錄第九節）：

| 項目 | 結果 |
|---|---|
| GitHub 上實際的執行 | 三條路都查得到：沒動到前端的 PR 跳過（#294、#295）、動到前端的 PR 全跑（#287、#282）、`main` 的 push 全跑（`11e7ebb`） |
| 取出來對 14 種 PR 跑 | 12 個相符；**2 個動到前端卻判成跳過**（S12、S13） |
| 把判斷弄壞 | 沒有任何檢查會失敗（這一段沒有測試） |
| D-105 的前提（E2E 不讀前端以外的檔案） | 仍然成立；讀 `specs/` 的契約工具不在被跳過的兩步裡 |

判錯的兩種：

| # | PR 的內容 | 為什麼判錯 |
|---|---|---|
| S12 | 把前端的檔案搬到 `frontends/` 以外（內容不變），前端沒有別的修改 | `git diff --name-only` 預設偵測改名，改名的檔案只列新路徑 |
| S13 | 前端只新增（或只修改）中文檔名的檔案 | git 預設把非 ASCII 的路徑加引號並跳脫，開頭多一個 `"`，`^frontends/` 比不到 |

影響的大小：兩種都要「整個 PR 在前端只有這種修改」才會發生；前端目前沒有中文檔名的檔案；判錯的 PR 合併之後，`main` 的 push 仍然全跑，錯會在合併之後被看到。所以是「晚一步發現」，不是「永遠看不到」。

## 題目與裁決

| 題號 | 題目 | 選項 | 建議 |
|---|---|---|---|
| F-1 | 兩種判錯要不要修 | (a) 修：指令改成 `git -c core.quotePath=false diff --no-renames --name-only HEAD^1 HEAD`；(b) 不修，記為已知的限制 | **(a)**。改動只有一行；在 14 個情境上試過，全部相符（實驗紀錄第九節） |
| F-2 | 判斷要不要有測試 | (a) 把情境腳本放進 CI：每次從 workflow 取出那一段，對 14 個情境跑，有不符就失敗；(b) 把判斷抽成獨立的腳本檔再加測試；(c) 不加，情境腳本留在 `docs/review/` 供人手動重跑 | **(a)**。腳本本來就是「從 workflow 取出原文」來跑，測到的是真正在用的那一段，不必為了測試搬動它；(b) 多一個檔案、多一層呼叫，換不到更多保護 |
| F-3 | （F-2 選 a 時）這一步放在哪個 job | (a) `frontend-check`，放在判斷那一步之後；(b) `law-selftest`（它本來就是「閘門自己的測試」，Linux 與 Windows 各跑一次） | **(a)**。判斷只在 Linux 的 `frontend-check` 執行，測試跟著它最直接；腳本用到 `bash` 與 `git`，在 Windows 上跑沒有對應的實際用途。跑一次約 2 秒 |
| F-4 | （F-2 選 a 時）情境腳本放在哪裡 | (a) `harness-core/tests/` 旁邊另立 `harness-core/ci/frontend_scope_cases.py`；(b) `.github/workflows/` 底下；(c) 留在 `docs/review/tools-2026-12-05/` | 起草時建議 (a)，**裁決是 (b)**：`.github/workflows/frontend_scope_cases.py`。起草修法時發現 (a) 違反 `harness-core/README.md` 的規則（那個目錄不含專案專屬的內容，裡面的程式不得引用目錄外的路徑），負責人同日改選 (b)。(b) 同樣是律法路徑，不必改 `law/manifest.txt`；GitHub 只把 `.yml`、`.yaml` 當 workflow |
| F-5 | 測試不符時怎麼處理 E2E | (a) 測試那一步失敗，job 失敗；(b) 只警告，並強制全跑 | **(a)**。與其他閘門的自我測試一致（D-125、D-126） |

## 不做的

- 不改 D-105 的範圍（哪些路徑算動到前端）。
- 不把判斷改成呼叫 GitHub API 取 PR 的檔案清單（D-105 第 4 點：不需要額外的權限）。
- 子模組、符號連結、只改檔案權限等沒有試過的情境不在這次處理；之後遇到再補情境。

## 裁決之後的 PR

一張修法 PR：`.github/workflows/frontend-check.yml`（F-1 的一行、F-2 的一步）、情境腳本（F-4 的位置）、裁決與修法紀錄。動到的全是律法路徑，沒有建構 PR。

驗證的方式（寫進 PR 的描述）：

1. 改指令之前，情境腳本的 S12、S13 不符（紅）；改之後 14 個全部相符（綠）。
2. 把判斷弄壞三種（預設改成 `e2e=false`、樣式拿掉 `frontends/`、條件反過來），情境腳本每一種都要失敗。（實際做了七種，全部失敗；表在 D-129 的 Evidence。）
3. 修法 PR 自己改了 `frontend-check.yml`，會全跑；新的那一步在 GitHub 上的結果要看得到。

## 沒有確認的

- 情境是在本機的 git 上跑的；runner 的 git 版本不同時結果是否相同，要等 F-2 的那一步在 CI 上跑過才知道。
- `--no-renames` 與 `core.quotePath=false` 對效能的影響沒有量（預期可以忽略：只列檔名）。
