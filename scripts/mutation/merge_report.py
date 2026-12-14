#!/usr/bin/env python3
"""彙整 run_backend.py 的結果：比對每個變異在各輪殺不殺得掉，寫出 summary.md、survivors.tsv、manifest.json。

一個變異的身分是：類別、方法、行號、改法、說明，加上 pitest 記的指令位置（indexes、blocks）。
同一行可以有好幾個不同的變異，所以指令位置不能省。同一個變異出現在兩批時（分批重疊）才合併。

逾時、記憶體不足、執行錯誤照 pitest 的算法算殺死，但它們不是「測試變紅」：機器忙的時候，一個其實存活的變異
也會逾時。所以另外列出來（summary.md 的一節、unreliable.tsv），並寫出只含那些類別的分批檔
（recheck-<輪>.batch），讓 run_backend.py 單獨重跑；重跑的結果用 --recheck 併回來，以重跑的為準。

增量（--base）：這次只跑了 plan.py 列出的類別時，疊在上一次的紀錄（record.py 存的 state.tsv）上，
寫出完整的現況。這一輪這次掃到的類別以這次為準；原始碼從底稿到現在改過、這一輪這次卻沒有掃的，
舊結果作廢（過期，行號已經對不上）；原始碼已經不在的類別拿掉；其餘沿用底稿，每一筆記著它是在哪個 commit 量的。
"""
import argparse
import collections
import fnmatch
import glob
import json
import os
import re
import subprocess
import sys
import xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SOURCES = "services/quality-inspection-service/src/main/java"
PACKAGE = "com.tzuchi.his.quality.inspection."
STATE_COLUMNS = ["round", "class", "method", "method_description", "line", "mutator", "description", "indexes",
                 "blocks", "status", "killing_test", "commit"]
UNRELIABLE = ("TIMED_OUT", "MEMORY_ERROR", "RUN_ERROR")          # 算殺死，但不是測試變紅
KILLED = {"KILLED"} | set(UNRELIABLE)                            # 與 pitest 的算法相同
DATA_CLASS = re.compile(r"(View|Summary|Ref|Snapshot|Record|Result|Item|Entry|Criteria|Page|Command|Input|Response|Request|Entity)$")


def rank(status):
    """同一筆出現在兩批時留哪一個：測試變紅的殺死最優先，其次是逾時與錯誤，最後是沒殺死。"""
    return 2 if status == "KILLED" else 1 if status in KILLED else 0


def load(paths):
    """回傳兩個表：變異 → 狀態、變異 → 殺死它的測試（沒有就是空字串）。"""
    found, killers = {}, {}
    for path in paths:
        for node in ET.parse(path).getroot():
            # 指令位置在 <indexes><index>、<blocks><block> 底下；少了它，同一行的不同變異會被併成一筆
            key = tuple(node.findtext(tag) or "" for tag in
                        ("mutatedClass", "mutatedMethod", "methodDescription", "lineNumber", "mutator",
                         "description")) + (
                ",".join(i.text or "" for i in node.findall("indexes/index")),
                ",".join(b.text or "" for b in node.findall("blocks/block")))
            status = node.get("status")
            if key not in found or rank(status) > rank(found[key]):
                found[key] = status
                killers[key] = node.findtext("killingTest") or ""
    return found, killers


def by_round(directory):
    paths = {}
    for path in sorted(glob.glob(os.path.join(directory, "*__*.xml"))):
        paths.setdefault(os.path.basename(path).split("__")[0], []).append(path)
    return paths


def commits_of(paths):
    """這些結果各是在哪個 commit 量的；沒有 .meta.json 的記成 None。"""
    found = set()
    for path in paths:
        meta = path[:-len(".xml")] + ".meta.json"
        if not os.path.exists(meta):
            found.add(None)
            continue
        with open(meta, encoding="utf-8") as source:
            found.add(json.load(source).get("commit"))
    return found


def write_state(path, results, killers, commits, header):
    """完整的狀態，一輪一筆變異一列，變異的身分不省略任何欄位。下一次增量（--base）讀的就是這個檔。"""
    with open(path, "w", encoding="utf-8", newline="\n") as out:
        out.write(header)
        out.write("\t".join(STATE_COLUMNS) + "\n")
        for name in sorted(results):
            for key in sorted(results[name]):
                out.write("\t".join([name] + list(key) + [results[name][key],
                                     killers[name].get(key, "").replace("\t", " "),
                                     commits[name].get(key, "")]) + "\n")


def read_state(path):
    """回傳 (header 的欄位, {輪: {變異: (狀態, 殺死它的測試, commit)}})。"""
    fields, found = {}, collections.defaultdict(dict)
    with open(path, encoding="utf-8") as source:
        lines = source.read().split("\n")
    if lines and lines[0].startswith("#"):
        fields = dict(part.split("=", 1) for part in lines[0][1:].split() if "=" in part)
        lines = lines[1:]
    if not lines or lines[0].split("\t") != STATE_COLUMNS:
        sys.exit("%s 不是 state.tsv 的格式（欄位應該是 %s）" % (path, "、".join(STATE_COLUMNS)))
    for line in lines[1:]:
        if not line:
            continue
        cells = line.split("\t")
        found[cells[0]][tuple(cells[1:9])] = (cells[9], cells[10], cells[11])
    return fields, found


def is_ancestor(root, older, newer):
    """older 是不是 newer 本身或它的祖先。看不出來（不是 git、commit 不在本機）回 None。"""
    try:
        code = subprocess.call(["git", "merge-base", "--is-ancestor", older, newer], cwd=root,
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except OSError:
        return None
    return True if code == 0 else False if code == 1 else None


def changed_files(root, older, newer):
    output = subprocess.check_output(["git", "-c", "core.quotePath=false", "diff", "--no-renames", "--name-only",
                                      older, newer], cwd=root)
    return set(output.decode("utf-8").splitlines())


def matches(class_name, globs):
    """pitest 的 targetClasses 寫法：* 可以跨套件。內部類別（Outer$Inner）跟著外層類別。"""
    outer = class_name.split("$")[0]
    return any(fnmatch.fnmatchcase(class_name, g) or fnmatch.fnmatchcase(outer, g) for g in globs)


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
    parser.add_argument("--recheck", default="",
                        help="重跑結果的目錄（run_backend.py --batch-file <out>/recheck-<輪>.batch --out 這個目錄）。"
                             "同一輪同一個變異以重跑的為準")
    parser.add_argument("--base", default="",
                        help="增量：上一次紀錄的目錄（record.py 存的，裡面要有 state.tsv）。這次的結果疊在它上面")
    parser.add_argument("--root", default=ROOT, help=argparse.SUPPRESS)   # 測試用：另一個 git repo
    args = parser.parse_args()

    rounds = by_round(args.out)
    if not rounds:
        sys.exit("%s 裡沒有結果（<輪>__<批>.xml）" % args.out)
    results, killers, measured_at = {}, {}, {}
    for name, paths in rounds.items():
        results[name], killers[name] = load(paths)
        # 同一輪的各批在不同 commit 量的，下面的「注意」會指出來；這裡照實記下全部
        measured_in = "、".join(sorted(str(c) for c in commits_of(paths)))
        measured_at[name] = {key: measured_in for key in results[name]}
    names = sorted(results)
    keys = sorted(set().union(*[set(r) for r in results.values()]))
    law = args.law if args.law in results else None
    others = [n for n in names if n != law]

    # 重跑的結果蓋掉原本的。只蓋同一輪、原本就掃到的變異；量的版本不同就不能混
    changed, not_in_main, rechecked = [], 0, 0
    if args.recheck:
        again = by_round(args.recheck)
        if not again:
            sys.exit("%s 裡沒有重跑的結果（<輪>__<批>.xml）" % args.recheck)
        main_commits = commits_of([p for paths in rounds.values() for p in paths])
        again_commits = commits_of([p for paths in again.values() for p in paths])
        if None in again_commits:
            sys.exit("%s 裡有結果沒有 .meta.json，不知道是在哪個 commit 重跑的，不併入。" % args.recheck)
        if again_commits != main_commits:
            sys.exit("重跑的結果與原本的不是同一個 commit，不併入：原本是 %s，重跑是 %s。"
                     % ("、".join(sorted(str(c) for c in main_commits)), "、".join(sorted(again_commits))))
        for name, paths in sorted(again.items()):
            if name not in results:
                sys.exit("%s 裡有 `%s` 那一輪的結果，但 %s 沒有這一輪。" % (args.recheck, name, args.out))
            statuses, again_killers = load(paths)
            for key in sorted(statuses):
                if key not in results[name]:
                    not_in_main += 1
                    continue
                rechecked += 1
                if statuses[key] != results[name][key]:
                    changed.append((name, key, results[name][key], statuses[key], killers[name].get(key, "")))
                results[name][key] = statuses[key]
                killers[name][key] = again_killers.get(key, "")

    # 增量：疊在上一次的紀錄上
    base_info = None
    if args.base:
        state = os.path.join(args.base, "state.tsv")
        if not os.path.exists(state):
            sys.exit("%s 裡沒有 state.tsv，不能當底稿（要用 record.py 存的紀錄）" % args.base)
        fields, base = read_state(state)
        new_commits = commits_of([p for paths in rounds.values() for p in paths])
        if None in new_commits or len(new_commits) != 1:
            sys.exit("增量的結果要在同一個 commit 量、每一批都有 .meta.json；現在是 %s"
                     % "、".join(sorted(str(c) for c in new_commits)))
        head = next(iter(new_commits))
        base_commit = fields.get("commit", "")
        if is_ancestor(args.root, base_commit, head) is not True:
            sys.exit("底稿的 commit %s 不是這次 %s 的祖先（或看不出來），不能疊。改跑整輪。" % (base_commit or "不明", head))
        globs = {}
        for name, paths in rounds.items():
            globs[name] = []
            for path in paths:
                with open(path[:-len(".xml")] + ".meta.json", encoding="utf-8") as source:
                    classes = json.load(source).get("classes")
                if not classes:
                    sys.exit("%s 的 .meta.json 沒有 classes，不知道這一批掃了哪些類別，不能疊" % path)
                globs[name] += classes
        touched = changed_files(args.root, base_commit, head)
        kept, replaced, stale, deleted = collections.Counter(), collections.Counter(), collections.Counter(), set()
        for name in sorted(base):
            results.setdefault(name, {})
            killers.setdefault(name, {})
            measured_at.setdefault(name, {})
            for key, (status, killer, commit) in base[name].items():
                outer = key[0].split("$")[0]
                source_file = SOURCES + "/" + outer.replace(".", "/") + ".java"
                if not os.path.exists(os.path.join(args.root, source_file)):
                    deleted.add(outer)
                elif name in globs and matches(key[0], globs[name]):
                    replaced[name] += 1
                elif source_file in touched:
                    stale[name] += 1          # 類別改了，這一輪這次沒有掃它：舊的結果對不上新的程式
                elif key not in results[name]:
                    results[name][key], killers[name][key], measured_at[name][key] = status, killer, commit
                    kept[name] += 1
        base_info = {"directory": args.base, "commit": base_commit, "kept": dict(kept), "replaced": dict(replaced),
                     "stale": dict(stale), "deleted_classes": sorted(deleted)}
        names = sorted(results)
        keys = sorted(set().union(*[set(r) for r in results.values()]))
        law = args.law if args.law in results else None
        others = [n for n in names if n != law]

    def category(key, strict=False):
        """律法（範例）與其他測試各自殺不殺得掉。只有一輪時只分殺死與存活。
        strict：逾時與執行錯誤不算殺死，只算測試變紅的。"""
        def kills(name):
            status = results[name].get(key)
            return status == "KILLED" if strict else verdict(status) == "K"
        by_law = law is not None and kills(law)
        by_other = any(kills(n) for n in others)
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
             % ("、".join("`%s`（%d 批）" % (n, len(rounds.get(n, []))) for n in names), law or "（沒有）", len(keys)), ""]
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
    if base_info:
        lines += ["## 增量：疊在上一次的紀錄上", "",
                  "這次只跑了一部分類別。上面的版本是這次量的；下面各表是「這次的結果 ＋ 沿用底稿的結果」，"
                  "每一筆是在哪個 commit 量的記在 `mutations.tsv`、`state.tsv` 的 commit 欄。", "",
                  "| 項目 | 內容 |", "|---|---|",
                  "| 底稿 | `%s`（commit `%s`） |" % (base_info["directory"], base_info["commit"]),
                  "| 沿用 | %s |" % ("、".join("`%s` %d 筆" % kv for kv in sorted(base_info["kept"].items())) or "沒有"),
                  "| 這次重跑、取代底稿 | %s |" % ("、".join("`%s` %d 筆" % kv for kv in sorted(base_info["replaced"].items())) or "沒有"),
                  "| 過期（類別改過，這一輪這次沒有掃它） | %s |" % ("、".join("`%s` %d 筆" % kv for kv in sorted(base_info["stale"].items())) or "沒有"),
                  "| 原始碼已經不在、拿掉的類別 | %s |" % ("、".join("`%s`" % c.replace(PACKAGE, "") for c in base_info["deleted_classes"]) or "沒有"),
                  ""]
        if base_info["stale"]:
            lines.append("注意：有 %d 筆過期的結果被拿掉，那些類別在那一輪算成沒有掃到。要補就對那一輪跑那些類別。"
                         % sum(base_info["stale"].values()))
        lines.append("注意：沒有重跑的類別，結果是在它自己的 commit 量的；別的類別改了也可能影響它（README「增量」）。")
        lines.append("")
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
    if args.recheck:
        lines.append("注意：併入了 %s 的重跑結果（%d 筆，其中 %d 筆與原本不同）。見「重跑後改判」。"
                     % (args.recheck, rechecked, len(changed)))
        if not_in_main:
            lines.append("注意：重跑的結果裡有 %d 筆是原本沒有掃到的變異，沒有併入。" % not_in_main)
    statuses = {n: collections.Counter(results[n][k] for k in keys if k in results[n]) for n in names}
    unreliable = {n: [k for k in keys if results[n].get(k) in UNRELIABLE] for n in names}
    lines += ["", "## 各輪", "", "「殺死」含逾時與執行錯誤（pitest 的算法）；最後一欄是其中有幾筆。", "",
              "| 輪 | 殺死 | 存活 | 沒有執行到 | 殺死的比例 | 其中逾時或執行錯誤 |", "|---|---|---|---|---|---|"]
    for n in names:
        count = collections.Counter(verdict(results[n].get(k)) for k in keys)
        scanned = count["K"] + count["S"] + count["N"]
        lines.append("| `%s` | %d | %d | %d | %d%% | %d |" % (n, count["K"], count["S"], count["N"],
                                                            100 * count["K"] // max(scanned, 1), len(unreliable[n])))
    total = collections.Counter(category(k) for k in keys)
    strict_total = collections.Counter(category(k, strict=True) for k in keys)

    def outer_glob(key):
        """重跑用的 glob：外層類別加 *，內部類別（Outer$Inner）一起掃。"""
        return key[0].split("$")[0] + "*"

    lines += ["", "## 靠逾時或執行錯誤算成殺死的", ""]
    if not any(unreliable.values()):
        lines.append("沒有。每一筆「殺死」都是測試變紅。")
    else:
        lines += ["這幾筆不是測試變紅：機器忙的時候，其實存活的變異也會逾時。逐筆在 `unreliable.tsv`。", "",
                  "| 輪 | " + " | ".join(UNRELIABLE) + " | 類別數 |", "|---|" + "---|" * (len(UNRELIABLE) + 1)]
        for n in names:
            if unreliable[n]:
                lines.append("| `%s` | %s | %d |" % (n, " | ".join(str(statuses[n][u]) for u in UNRELIABLE),
                                                    len({outer_glob(k) for k in unreliable[n]})))
        lines += ["", "如果這些都不算殺死，四類會是：" + "、".join("%s %d" % (c, strict_total[c]) for c in
                                                       ["兩邊都殺得掉", "只有範例殺得掉", "只有其他測試殺得掉", "都殺不掉"])
                  + "。真正的數字在這個與下面那張表之間。", "",
                  "要確認就用少一點的執行緒單獨重跑那些類別，再併回來（`scripts/mutation/README.md` 的「逾時的複查」）："]
        lines += ["", "```"]
        for n in names:
            if unreliable[n]:
                lines.append("python3 scripts/mutation/run_backend.py --rounds %s --batch-file %s --threads 2 --out %s"
                             % (n, os.path.join(args.out, "recheck-%s.batch" % n), os.path.join(args.out, "recheck")))
        lines += ["python3 scripts/mutation/merge_report.py --out %s --recheck %s"
                  % (args.out, os.path.join(args.out, "recheck")), "```"]
    if args.recheck:
        lines += ["", "## 重跑後改判", ""]
        if not changed:
            lines.append("重跑的 %d 筆與原本的結果都相同。" % rechecked)
        else:
            lines += ["重跑的 %d 筆裡有 %d 筆與原本不同，下面各表用的是重跑的結果。原本是 `KILLED` 卻改判的，"
                      "代表那個測試不是每次都變紅，最後一欄是它。" % (rechecked, len(changed)), "",
                      "| 輪 | 類別 | 方法 | 行 | 改法 | 原本 | 重跑 | 原本殺死它的測試 |", "|---|---|---|---|---|---|---|---|"]
            for name, key, before, after, killer in changed:
                lines.append("| `%s` | `%s` | %s | %s | %s | %s | %s | %s |"
                             % (name, key[0].replace(PACKAGE, ""), key[1], key[3],
                                key[4].split(".")[-1].replace("Mutator", ""), before, after, killer or "—"))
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

    manifest = dict(source_of, rounds={n: len(rounds.get(n, [])) for n in names}, law_round=law, mutations=len(keys),
                    categories={c: total[c] for c in order}, batches=batches,
                    batches_without_meta=sorted(unknown),
                    statuses={n: dict(statuses[n]) for n in names},
                    unreliable_kills={n: len(unreliable[n]) for n in names},
                    categories_if_unreliable_not_killed={c: strict_total[c] for c in order})
    if args.recheck:
        manifest["recheck"] = {"directory": args.recheck, "rechecked": rechecked, "changed": len(changed),
                               "not_in_main_run": not_in_main}
    if base_info:
        manifest["base"] = base_info
    with open(os.path.join(args.out, "manifest.json"), "w", encoding="utf-8") as out:
        json.dump(manifest, out, ensure_ascii=False, indent=2, sort_keys=True)
        out.write("\n")

    header = ("# commit=%s uncommitted_changes=%s measured=%s..%s rounds=%s mutations=%d%s\n"
              % (source_of["commit"], str(bool(dirty)).lower(), source_of["started_at"] or "unknown",
                 source_of["finished_at"] or "unknown", ",".join(names), len(keys),
                 " recheck=%d changed=%d" % (rechecked, len(changed)) if args.recheck else "")
              ).replace("\n", (" base=%s" % base_info["commit"] if base_info else "") + "\n")
    write_state(os.path.join(args.out, "state.tsv"), results, killers, measured_at, header)
    with open(os.path.join(args.out, "survivors.tsv"), "w", encoding="utf-8") as out:
        # 這個檔常被單獨拿去判讀，行號跟版本綁在一起，所以自己帶來源。讀的程式要跳過 # 開頭的列
        out.write(header)
        out.write("\t".join(["category", "kind", "class", "method", "line", "mutator", "description", "indexes"] + names) + "\n")
        for k in keys:
            c = category(k)
            if c in ("都殺不掉", "只有其他測試殺得掉"):
                out.write("\t".join([c, "data" if is_data(k) else "logic", k[0].replace(PACKAGE, ""), k[1], k[3],
                                     k[4].split(".")[-1].replace("Mutator", ""),
                                     k[5].replace(PACKAGE.replace(".", "/"), ""), k[6]]
                                    + [results[n].get(k, "NOT_SCANNED") for n in names]) + "\n")
    # 全部的變異，每一輪的原始狀態與殺死它的測試。survivors.tsv 不列範例殺得掉的，
    # 所以「這一筆上次為什麼算殺死」只有這個檔答得出來
    with open(os.path.join(args.out, "mutations.tsv"), "w", encoding="utf-8") as out:
        out.write(header)
        out.write("\t".join(["category", "kind", "class", "method", "line", "mutator", "description", "indexes"]
                            + names + ["%s_killing_test" % n for n in names] + ["%s_commit" % n for n in names]) + "\n")
        for k in keys:
            out.write("\t".join([category(k), "data" if is_data(k) else "logic", k[0].replace(PACKAGE, ""), k[1], k[3],
                                 k[4].split(".")[-1].replace("Mutator", ""),
                                 k[5].replace(PACKAGE.replace(".", "/"), ""), k[6]]
                                + [results[n].get(k, "NOT_SCANNED") for n in names]
                                + [killers[n].get(k, "").replace("\t", " ") for n in names]
                                + [measured_at[n].get(k, "") for n in names]) + "\n")
    # 逾時與執行錯誤的逐筆清單，以及給 run_backend.py 重跑用的分批檔（一輪一個；沒有就把舊的刪掉）
    suspects = sorted({k for n in names for k in unreliable[n]})
    with open(os.path.join(args.out, "unreliable.tsv"), "w", encoding="utf-8") as out:
        out.write(header)
        out.write("\t".join(["class", "method", "line", "mutator", "description", "indexes"] + names) + "\n")
        for k in suspects:
            out.write("\t".join([k[0].replace(PACKAGE, ""), k[1], k[3], k[4].split(".")[-1].replace("Mutator", ""),
                                 k[5].replace(PACKAGE.replace(".", "/"), ""), k[6]]
                                + [results[n].get(k, "NOT_SCANNED") for n in names]) + "\n")
    for n in names:
        batch = os.path.join(args.out, "recheck-%s.batch" % n)
        if unreliable[n]:
            with open(batch, "w", encoding="utf-8") as out:
                out.write("# `%s` 那一輪逾時或執行錯誤的變異所在的類別（%d 筆）。merge_report.py 寫的，每次彙整會重寫。\n"
                          % (n, len(unreliable[n])))
                out.write("recheck %s\n" % ",".join(sorted({outer_glob(k) for k in unreliable[n]})))
        elif os.path.exists(batch):
            os.remove(batch)
    print("寫出 %s、survivors.tsv、mutations.tsv、state.tsv、unreliable.tsv、manifest.json（%d 筆變異）"
          % (os.path.join(args.out, "summary.md"), len(keys)))
    for n in names:
        if unreliable[n]:
            print("注意：`%s` 有 %d 筆是靠逾時或執行錯誤算成殺死的，見 summary.md 的說明。" % (n, len(unreliable[n])))
    for line in lines:
        if line.startswith("注意："):
            print(line)
    return 0


if __name__ == "__main__":
    sys.exit(main())
