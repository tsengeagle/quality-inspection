#!/usr/bin/env python3
"""把一次變異測試的結果存進 repo（docs/harness/mutation-runs/），並在 ledger.tsv 加一列。

先用 merge_report.py 彙整（增量的話加 --base），再執行這支。存下來的：

| 檔案 | 用途 |
|---|---|
| summary.md、manifest.json、unreliable.tsv、timings.tsv | 給人看、給程式讀的報告 |
| state.tsv、mutations.tsv | 每一筆變異的狀態。下一次增量（plan.py、merge_report.py --base）以 state.tsv 為底稿 |

state.tsv 與 mutations.tsv 只有最新一筆紀錄留著，比較舊的紀錄會被刪掉這兩個檔（還在 git 的歷史裡），
免得 repo 每跑一次多一份幾 MB 的檔案。
"""
import argparse
import datetime
import json
import os
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_ROOT = os.path.dirname(os.path.dirname(HERE))
RECORDS = "docs/harness/mutation-runs"
COPIED = ("summary.md", "manifest.json", "unreliable.tsv", "timings.tsv", "state.tsv", "mutations.tsv")
LATEST_ONLY = ("state.tsv", "mutations.tsv")
ORDER = ["兩邊都殺得掉", "只有範例殺得掉", "只有其他測試殺得掉", "都殺不掉"]
LEDGER_COLUMNS = ["recorded_at", "directory", "commit", "kind", "base_commit", "rounds", "mutations"] + ORDER + [
    "unreliable_kills", "stale", "minutes", "measured", "note"]


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--out", required=True, help="merge_report.py 彙整過的目錄")
    parser.add_argument("--note", default="", help="寫進 ledger.tsv 的一句說明（例如為什麼跑、跑了哪些範圍）")
    parser.add_argument("--root", default=DEFAULT_ROOT, help=argparse.SUPPRESS)
    parser.add_argument("--records", default=RECORDS, help=argparse.SUPPRESS)
    args = parser.parse_args()

    for name in ("manifest.json", "state.tsv"):
        if not os.path.exists(os.path.join(args.out, name)):
            sys.exit("%s 裡沒有 %s：先用 merge_report.py 彙整（這個版本的彙整才會寫 state.tsv）" % (args.out, name))
    with open(os.path.join(args.out, "manifest.json"), encoding="utf-8") as source:
        manifest = json.load(source)
    commit = manifest.get("commit") or ""
    if not commit or "、" in commit or commit == "不明" or manifest.get("batches_without_meta"):
        sys.exit("這次的結果不是單一個 commit（%s），或有批次沒有 .meta.json，不存。" % (commit or "不明"))
    if manifest.get("uncommitted_changes"):
        sys.exit("這次的結果有批次是在工作目錄有未提交的修改時量的，對不到一個 commit，不存。")
    if "\t" in args.note or "\n" in args.note:
        sys.exit("--note 不能有 tab 或換行")

    records = os.path.join(args.root, args.records)
    finished = (manifest.get("finished_at") or datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"))
    name = "%s-%s" % (finished[:10], commit[:8])
    target = os.path.join(records, name)
    if os.path.exists(target):
        sys.exit("%s 已經存在：同一天、同一個 commit 已經存過一次。" % os.path.relpath(target, args.root))
    os.makedirs(target)
    for file_name in COPIED:
        source = os.path.join(args.out, file_name)
        if os.path.exists(source):
            shutil.copyfile(source, os.path.join(target, file_name))
    # 舊紀錄的大檔案拿掉，只留最新的一份當底稿
    removed = []
    for other in sorted(os.listdir(records)):
        if other == name or not os.path.isdir(os.path.join(records, other)):
            continue
        for file_name in LATEST_ONLY:
            path = os.path.join(records, other, file_name)
            if os.path.exists(path):
                os.remove(path)
                removed.append(os.path.relpath(path, args.root).replace(os.sep, "/"))

    base = manifest.get("base") or {}
    minutes = sum((b.get("measured") or {}).get("minutes") or 0 for b in manifest.get("batches", {}).values())
    row = {
        "recorded_at": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "directory": name,
        "commit": commit,
        "kind": "incremental" if base else "full",
        "base_commit": base.get("commit", ""),
        "rounds": ",".join(sorted(manifest.get("rounds", {}))),
        "mutations": str(manifest.get("mutations", "")),
        "unreliable_kills": ",".join("%s=%s" % kv for kv in sorted(manifest.get("unreliable_kills", {}).items())),
        "stale": str(sum((base.get("stale") or {}).values())),
        "minutes": "%.1f" % minutes,
        "measured": "%s..%s" % (manifest.get("started_at") or "", manifest.get("finished_at") or ""),
        "note": args.note,
    }
    for category in ORDER:
        row[category] = str(manifest.get("categories", {}).get(category, ""))
    ledger = os.path.join(records, "ledger.tsv")
    new_file = not os.path.exists(ledger)
    with open(ledger, "a", encoding="utf-8", newline="\n") as out:
        if new_file:
            out.write("\t".join(LEDGER_COLUMNS) + "\n")
        out.write("\t".join(row[c] for c in LEDGER_COLUMNS) + "\n")
    print("存到 %s，ledger.tsv 加了一列（%s）。" % (os.path.relpath(target, args.root), row["kind"]))
    if removed:
        print("較舊紀錄的 state.tsv、mutations.tsv 已刪除（%d 個檔，還在 git 歷史裡）。" % len(removed))
    print("提交這些檔案（文件 PR，提交訊息寫 Ruling: none）。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
