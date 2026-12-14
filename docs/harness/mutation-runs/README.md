# 變異測試的紀錄

`scripts/mutation/record.py` 存的。一次一個目錄（`<日期>-<commit 前 8 碼>`），`ledger.tsv` 一次一列。
怎麼跑、怎麼存見 `scripts/mutation/README.md`「增量」。這裡不是律法，也不是閘門。

| 檔案 | 內容 |
|---|---|
| `ledger.tsv` | 每一次：存的時間、目錄、commit、整輪或增量（`full`、`incremental`）、底稿的 commit、輪、變異筆數、四類的筆數、逾時或執行錯誤的筆數、過期的筆數、分鐘、量的時間、說明 |
| `<目錄>/summary.md` | 給人看的報告 |
| `<目錄>/manifest.json` | 給程式讀的來源與數字 |
| `<目錄>/unreliable.tsv`、`timings.tsv` | 逾時與執行錯誤的逐筆清單、各批耗時 |
| `<目錄>/state.tsv`、`mutations.tsv` | 每一筆變異的狀態。**只有最新的一筆紀錄留著**，下一次增量以它為底稿；比較舊的在 git 歷史裡 |

增量的紀錄是「這次跑的 ＋ 沿用底稿的」完整現況，每一筆變異在哪個 commit 量的記在 `mutations.tsv`、`state.tsv`。
不同次的數字要比較時，先看 `ledger.tsv` 的 `kind` 與 `base_commit`。
