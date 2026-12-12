#!/usr/bin/env python3
"""彙整 run_backend.py 的結果：比對每個變異在各輪殺不殺得掉，寫出 summary.md、survivors.tsv、manifest.json。

一個變異的身分是：類別、方法、行號、改法、說明，加上 pitest 記的指令位置（indexes、blocks）。
同一行可以有好幾個不同的變異，所以指令位置不能省。同一個變異出現在兩批時（分批重疊）才合併。
"""
import argparse
import collections
import glob
import json
import os
import re
import sys
import xml.etree.ElementTree as ET

PACKAGE = "com.tzuchi.his.quality.inspection."
KILLED = {"KILLED", "TIMED_OUT", "MEMORY_ERROR", "RUN_ERROR"}   # 逾時與記憶體不足算殺死，與 pitest 的算法相同
DATA_CLASS = re.compile(r"(View|Summary|Ref|Snapshot|Record|Result|Item|Entry|Criteria|Page|Command|Input|Response|Request|Entity)$")


def load(paths):
    found = {}
    for path in paths:
        for node in ET.parse(path).getroot():
            # 指令位置在 <indexes><index>、<blocks><block> 底下；少了它，同一行的不同變異會被併成一筆
            key = tuple(node.findtext(tag) or "" for tag in
                        ("mutatedClass", "mutatedMethod", "methodDescription", "lineNumber", "mutator",
                         "description")) + (
                ",".join(i.text or "" for i in node.findall("indexes/index")),
                ",".join(b.text or "" for b in node.findall("blocks/block")))
            status = node.get("status")
            # 同一筆在兩批都出現時，殺死的優先
            if key not in found or status in KILLED:
                found[key] = status
    return found


def verdict(status):
    if status is None:
        return "-"                       # 這一輪沒有掃到這個變異
    if status in KILLED:
        return "K"
    return "S" if status == "SURVIVED" else "N"   # N：沒有測試執行到那一行


def package_of(key):
    parts = key[0][len(PACKAGE):].split(".") if key[0].startswith(PACKAGE) else key[0].split(".")
    return ".".join(parts[:2]) if parts[0] in ("domain", "application") and len(parts) > 2 else parts[0]


def is_data(key):
    simple = key[0].split(".")[-1].split("$")[0]
    return any(part in key[0] for part in (".query.", ".dto.", ".input.")) or bool(DATA_CLASS.search(simple))


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--out", required=True, help="run_backend.py 的輸出目錄")
    parser.add_argument("--law", default="examples", help="算作律法的那一輪（預設 examples）")
    args = parser.parse_args()

    rounds = {}
    for path in sorted(glob.glob(os.path.join(args.out, "*__*.xml"))):
        rounds.setdefault(os.path.basename(path).split("__")[0], []).append(path)
    if not rounds:
        sys.exit("%s 裡沒有結果（<輪>__<批>.xml）" % args.out)
    results = {name: load(paths) for name, paths in rounds.items()}
    names = sorted(results)
    keys = sorted(set().union(*[set(r) for r in results.values()]))
    law = args.law if args.law in results else None
    others = [n for n in names if n != law]

    def category(key):
        """律法（範例）與其他測試各自殺不殺得掉。只有一輪時只分殺死與存活。"""
        by_law = law is not None and verdict(results[law].get(key)) == "K"
        by_other = any(verdict(results[n].get(key)) == "K" for n in others)
        if by_law and by_other:
            return "兩邊都殺得掉"
        if by_law:
            return "只有範例殺得掉"
        if by_other:
            return "只有其他測試殺得掉"
        return "都殺不掉"

    order = ["兩邊都殺得掉", "只有範例殺得掉", "只有其他測試殺得掉", "都殺不掉"]
    lines = ["# 變異測試彙整", "",
             "輪：%s。算作律法的是 `%s`。變異共 %d 筆。"
             % ("、".join("`%s`（%d 批）" % (n, len(rounds[n])) for n in names), law or "（沒有）", len(keys)), ""]
    # 每一批是在哪個 commit、什麼設定下量的（run_backend.py 寫的 .meta.json）
    commits, unknown, dirty, batches = set(), [], [], {}
    for paths in rounds.values():
        for path in paths:
            meta = path[:-len(".xml")] + ".meta.json"
            if not os.path.exists(meta):
                unknown.append(os.path.basename(path))
                continue
            with open(meta, encoding="utf-8") as source:
                info = json.load(source)
            batches[os.path.basename(path)[:-len(".xml")]] = info
            commits.add(info.get("commit"))
            if info.get("uncommitted_changes"):
                dirty.append(os.path.basename(path))
    # 量的時間與環境（舊版 run_backend.py 寫的 .meta.json 沒有 measured）
    measured = [info["measured"] for info in batches.values() if info.get("measured")]

    def distinct(key):
        return sorted({str(m.get(key)) for m in measured if m.get(key) is not None})

    commit = next(iter(commits)) if len(commits) == 1 and not unknown else None
    source_of = {
        "commit": commit or "、".join(sorted(str(c) for c in commits)) or "不明",
        "uncommitted_changes": bool(dirty),
        "started_at": min(distinct("started_at"), default=None),
        "finished_at": max(distinct("finished_at"), default=None),
        "java": distinct("java"), "pitest": distinct("pitest"), "os": distinct("os"),
        "cpu_count": distinct("cpu_count"),
    }

    def shown(values):
        return "、".join(values) if values else "沒有紀錄"

    lines += ["## 這份報告量的是什麼", "", "| 項目 | 內容 |", "|---|---|",
              "| 版本（commit） | %s |" % ("`%s`" % commit if commit else "**不是單一版本**，見下面的注意"),
              "| 未提交的修改 | %s |" % ("**有**，見下面的注意" if dirty else "不明" if unknown else "沒有"),
              "| 量的時間（UTC） | %s |" % ("%s ～ %s" % (source_of["started_at"], source_of["finished_at"])
                                        if source_of["started_at"] else "沒有紀錄"),
              "| JDK | %s |" % shown(source_of["java"]),
              "| pitest | %s |" % shown(source_of["pitest"]),
              "| 機器 | %s |" % ("%s；%s 核" % (shown(source_of["os"]), shown(source_of["cpu_count"]))
                                 if source_of["os"] else "沒有紀錄"),
              ""]
    reused = sorted(tag for tag, info in batches.items() if (info.get("measured") or {}).get("gradle_reused"))
    if reused:
        lines.append("注意：這幾批是 Gradle 沿用上一次的結果、沒有重跑的，耗時與量的時間不是量測值：%s。" % "、".join(reused))
    if batches and len(measured) < len(batches):
        lines.append("注意：有 %d 批的 .meta.json 沒有量的時間與環境（舊版腳本跑的）。" % (len(batches) - len(measured)))
    if len(commits) > 1:
        lines.append("注意：各批不是在同一個 commit 量的（%s），不能放在一起比。" % "、".join(sorted(str(c) for c in commits)))
    if unknown:
        lines.append("注意：這幾批沒有 .meta.json，不知道是在什麼條件下量的：%s。" % "、".join(sorted(unknown)))
    if dirty:
        lines.append("注意：這幾批是在工作目錄有未提交的修改時量的：%s。" % "、".join(sorted(dirty)))
    missing = {n: sum(1 for k in keys if k not in results[n]) for n in names}
    for n in names:
        if missing[n]:
            lines.append("注意：`%s` 有 %d 筆沒有掃到（那幾批還沒跑完？），下面把它們當作沒有殺死。" % (n, missing[n]))
    lines += ["", "## 各輪", "", "| 輪 | 殺死 | 存活 | 沒有執行到 | 殺死的比例 |", "|---|---|---|---|---|"]
    for n in names:
        count = collections.Counter(verdict(results[n].get(k)) for k in keys)
        scanned = count["K"] + count["S"] + count["N"]
        lines.append("| `%s` | %d | %d | %d | %d%% |" % (n, count["K"], count["S"], count["N"],
                                                       100 * count["K"] // max(scanned, 1)))
    total = collections.Counter(category(k) for k in keys)
    lines += ["", "## 範例與其他測試的比對", "", "| 類別 | 筆數 |", "|---|---|"]
    lines += ["| %s | %d |" % (c, total[c]) for c in order]
    per_package = collections.defaultdict(collections.Counter)
    for k in keys:
        per_package[package_of(k)][category(k)] += 1
    lines += ["", "## 依套件", "", "| 套件 | 筆數 | " + " | ".join(order) + " |", "|---|---|" + "---|" * len(order)]
    for name in sorted(per_package):
        c = per_package[name]
        lines.append("| `%s` | %d | %s |" % (name, sum(c.values()), " | ".join(str(c[o]) for o in order)))
    removed = collections.defaultdict(collections.Counter)
    for k in keys:
        if k[4].endswith("VoidMethodCallMutator"):
            target = k[5].replace("removed call to ", "").split("/")[-1]
            group = ("授權（ActorContext::require…）" if target.startswith("ActorContext::require")
                     else "寫入（Repository::save…）" if "Repository::save" in target
                     else "發事件（::publish）" if target.endswith("::publish") else "其他")
            removed[group][category(k)] += 1
    lines += ["", "## 拿掉呼叫的變異", "", "| 被拿掉的呼叫 | " + " | ".join(order) + " |", "|---|" + "---|" * len(order)]
    for group in sorted(removed):
        lines.append("| %s | %s |" % (group, " | ".join(str(removed[group][o]) for o in order)))
    split = collections.defaultdict(collections.Counter)
    for k in keys:
        split["資料類別" if is_data(k) else "邏輯類別"][category(k)] += 1
    lines += ["", "## 資料類別與邏輯類別", "",
              "資料類別是依名稱猜的（輸出、輸入、entity 這一類只有欄位的類別），只是幫忙排優先順序。", "",
              "| | " + " | ".join(order) + " |", "|---|" + "---|" * len(order)]
    for name in sorted(split):
        lines.append("| %s | %s |" % (name, " | ".join(str(split[name][o]) for o in order)))
    timings = os.path.join(args.out, "timings.tsv")
    if os.path.exists(timings):
        lines += ["", "## 耗時（分鐘）", "", "| 輪 | 批 | 分鐘 |", "|---|---|---|"]
        with open(timings, encoding="utf-8") as source:
            # 第四、五欄（commit、完成時間）是後來加的；舊的列只有三欄
            lines += ["| `%s` | %s | %s |" % tuple(row.rstrip("\n").split("\t")[:3])
                      for row in source if row.strip() and not row.startswith("#")]
    with open(os.path.join(args.out, "summary.md"), "w", encoding="utf-8") as out:
        out.write("\n".join(lines) + "\n")

    manifest = dict(source_of, rounds={n: len(rounds[n]) for n in names}, law_round=law, mutations=len(keys),
                    categories={c: total[c] for c in order}, batches=batches,
                    batches_without_meta=sorted(unknown))
    with open(os.path.join(args.out, "manifest.json"), "w", encoding="utf-8") as out:
        json.dump(manifest, out, ensure_ascii=False, indent=2, sort_keys=True)
        out.write("\n")

    with open(os.path.join(args.out, "survivors.tsv"), "w", encoding="utf-8") as out:
        # 這個檔常被單獨拿去判讀，行號跟版本綁在一起，所以自己帶來源。讀的程式要跳過 # 開頭的列
        out.write("# commit=%s uncommitted_changes=%s measured=%s..%s rounds=%s mutations=%d\n"
                  % (source_of["commit"], str(bool(dirty)).lower(), source_of["started_at"] or "unknown",
                     source_of["finished_at"] or "unknown", ",".join(names), len(keys)))
        out.write("\t".join(["category", "kind", "class", "method", "line", "mutator", "description", "indexes"] + names) + "\n")
        for k in keys:
            c = category(k)
            if c in ("都殺不掉", "只有其他測試殺得掉"):
                out.write("\t".join([c, "data" if is_data(k) else "logic", k[0].replace(PACKAGE, ""), k[1], k[3],
                                     k[4].split(".")[-1].replace("Mutator", ""),
                                     k[5].replace(PACKAGE.replace(".", "/"), ""), k[6]]
                                    + [results[n].get(k, "NOT_SCANNED") for n in names]) + "\n")
    print("寫出 %s、survivors.tsv、manifest.json（%d 筆變異）" % (os.path.join(args.out, "summary.md"), len(keys)))
    for line in lines:
        if line.startswith("注意："):
            print(line)
    return 0


if __name__ == "__main__":
    sys.exit(main())
