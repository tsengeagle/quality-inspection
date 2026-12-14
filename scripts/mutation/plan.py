#!/usr/bin/env python3
"""變異測試的增量計畫：從上一次的紀錄到現在改了什麼、要跑哪些類別，寫出給 run_backend.py 的分批檔。

只計畫、不執行。用法見同目錄的 README.md「增量」。

上一次的紀錄是 record.py 存在 docs/harness/mutation-runs/ 的那一筆（ledger.tsv 最後一列、而且有 state.tsv）。
差異怎麼對到要跑的範圍：

| 改了什麼 | 這次要跑 |
|---|---|
| src/main 的類別（新增、修改） | 那些類別，每一輪 |
| src/main 的類別被刪除 | 不用跑；彙整時從底稿拿掉 |
| specs/<目錄>/ 只有新增的行 | 不用跑：多了範例只會多殺 |
| specs/<目錄>/ 有刪除或修改的行 | examples 輪，那個目錄對應的套件（SPEC_AREAS） |
| src/test 的測試 | others 輪，那支測試所在套件的類別 |
| 範例執行器、init script、建置設定、測試的共用設定 | 建議整輪（量的條件變了） |

另外列出「相鄰」的類別：直接改過的類別引用到的、以及引用它的。它們沒有改，但結果可能因為改過的類別而變
（README「增量」有例子）。相鄰的寫在分批檔裡、預設註解掉，要跑就把那一行的 # 拿掉、刪掉不要的類別。
"""
import argparse
import collections
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_ROOT = os.path.dirname(os.path.dirname(HERE))
SERVICE = "services/quality-inspection-service"
PACKAGE = "com.tzuchi.his.quality.inspection"
MAIN = SERVICE + "/src/main/java/" + PACKAGE.replace(".", "/") + "/"
TEST = SERVICE + "/src/test/java/" + PACKAGE.replace(".", "/") + "/"
RECORDS = "docs/harness/mutation-runs"
ROUNDS = ("examples", "others")

# specs/ 的目錄 → 套件名稱裡的一段。範例走過的路很廣，這只是近似：類別的套件有這一段就算
SPEC_AREAS = {
    "review-case": ("reviewcase", "submission"),
    "review-submission": ("reviewcase", "submission"),
    "review-project": ("project",),
    "sampling-batch": ("sampling",),
    "score-sheet": ("scoresheet",),
}
# 改了就建議整輪的：量的條件或全部測試共用的東西
FULL_ALL = (
    "scripts/mutation/pitest.init.gradle",
    SERVICE + "/build.gradle", SERVICE + "/settings.gradle", SERVICE + "/gradle.properties", SERVICE + "/gradle/",
    SERVICE + "/src/main/resources/", SERVICE + "/src/test/resources/",
)
FULL_EXAMPLES = (TEST + "acceptance/",)
FULL_OTHERS = (TEST + "testfixture/",)
IGNORED_TESTS = (TEST + "architecture/",)   # 結構的檢查，殺不了行為的變異（others 輪也排除它）
FULL_RATIO = 0.3                             # 要跑的類別超過全部的這個比例，就建議整輪


def git(root, *arguments):
    return subprocess.check_output(("git",) + arguments, cwd=root).decode("utf-8")


def latest_record(root, records):
    """ledger.tsv 由下往上第一筆有 state.tsv 的紀錄。沒有就回 None。"""
    ledger = os.path.join(root, records, "ledger.tsv")
    if not os.path.exists(ledger):
        return None
    with open(ledger, encoding="utf-8") as source:
        rows = [line.rstrip("\n").split("\t") for line in source if line.strip() and not line.startswith("#")]
    if not rows:
        return None
    header, rows = rows[0], rows[1:]
    for row in reversed(rows):
        entry = dict(zip(header, row))
        directory = os.path.join(root, records, entry.get("directory", ""))
        if entry.get("directory") and os.path.exists(os.path.join(directory, "state.tsv")):
            entry["path"] = directory
            return entry
    return None


def java_classes(root):
    """src/main 底下全部的類別：全名 → 相對路徑。"""
    found = {}
    base = os.path.join(root, MAIN)
    for directory, _, files in os.walk(base):
        for name in files:
            if name.endswith(".java") and name != "package-info.java":
                path = os.path.relpath(os.path.join(directory, name), root).replace(os.sep, "/")
                found[class_of(path)] = path
    return found


def class_of(path):
    """src/main 或 src/test 的 .java 路徑 → 類別的全名。"""
    for prefix in (MAIN, TEST):
        if path.startswith(prefix):
            return PACKAGE + "." + path[len(prefix):-len(".java")].replace("/", ".")
    return None


def package_of(name):
    return name.rsplit(".", 1)[0]


def group_of(name):
    """分批的方式與 run_backend.py 的預設六批相同。"""
    parts = name[len(PACKAGE) + 1:].split(".")
    if parts[0] == "application":
        return "application-reviewcase" if len(parts) > 2 and parts[1] == "reviewcase" else "application-rest"
    return parts[0]


def references(root, classes):
    """每個類別直接引用到的類別（import 的、同套件裡名稱出現的）。只看文字，不解析 Java。"""
    by_package = collections.defaultdict(set)
    for name in classes:
        by_package[package_of(name)].add(name)
    found = {}
    for name, path in classes.items():
        with open(os.path.join(root, path), encoding="utf-8", errors="replace") as source:
            text = source.read()
        words = set(re.findall(r"[A-Za-z_][A-Za-z0-9_]*", text))
        candidates = set(by_package[package_of(name)])
        for imported in re.findall(r"^import\s+(?:static\s+)?([\w.]+?)(\.\*)?\s*;", text, re.M):
            target, wildcard = imported
            if wildcard:
                candidates |= by_package.get(target, set())
            else:
                # static import 是 類別.成員；一般 import 就是類別
                for candidate in (target, target.rsplit(".", 1)[0]):
                    if candidate in classes:
                        candidates.add(candidate)
        found[name] = {c for c in candidates if c != name and c.rsplit(".", 1)[1] in words}
    return found


def diff(root, base, head):
    """回傳 [(狀態, 路徑, 新增行數, 刪除行數)]。二進位檔的行數記成 None。"""
    status = {}
    for line in git(root, "-c", "core.quotePath=false", "diff", "--no-renames", "--name-status", base, head).splitlines():
        parts = line.split("\t")
        status[parts[-1]] = parts[0][0]
    result = []
    for line in git(root, "-c", "core.quotePath=false", "diff", "--no-renames", "--numstat", base, head).splitlines():
        added, removed, path = line.split("\t", 2)
        result.append((status.get(path, "M"), path,
                       None if added == "-" else int(added), None if removed == "-" else int(removed)))
    return result


def plan(root, base_commit, head, rounds, classes):
    """把差異對到每一輪要跑的類別。回傳 dict，給 main 印出與寫檔，也給測試檢查。"""
    scan = {r: {} for r in rounds}          # 輪 → 類別 → 理由
    full = collections.defaultdict(list)    # 輪 → 建議整輪的理由
    changed, deleted, skipped = set(), [], []

    def add(round_name, name, reason):
        if round_name in scan and name in classes:
            scan[round_name].setdefault(name, reason)

    for state, path, added, removed in diff(root, base_commit, head):
        if any(path == p or (p.endswith("/") and path.startswith(p)) for p in FULL_ALL):
            for r in rounds:
                full[r].append(path)
        elif path.startswith(MAIN) and path.endswith(".java"):
            name = class_of(path)
            if path.endswith("package-info.java"):
                skipped.append((path, "package-info"))
            elif state == "D":
                deleted.append(name)
            else:
                changed.add(name)
                for r in rounds:
                    add(r, name, "改過")
        elif any(path.startswith(p) for p in FULL_EXAMPLES):
            full["examples"].append(path)
        elif any(path.startswith(p) for p in FULL_OTHERS):
            full["others"].append(path)
        elif any(path.startswith(p) for p in IGNORED_TESTS):
            skipped.append((path, "架構測試"))
        elif path.startswith(TEST) and path.endswith(".java"):
            package = package_of(class_of(path))
            hits = [n for n in classes if package_of(n) == package]
            if not hits:
                full["others"].append(path)        # 測試不在任何一個類別的套件裡，對不到
            for n in hits:
                add("others", n, "同套件的測試改過：" + path.rsplit("/", 1)[1])
        elif path.startswith("specs/"):
            parts = path.split("/")
            if path.endswith(".md"):
                skipped.append((path, "說明文件"))
            elif removed == 0:
                skipped.append((path, "只有新增的行"))
            elif len(parts) == 2 and not path.endswith(".yaml"):
                skipped.append((path, "規格檢查用的清單，範例不讀"))
            elif len(parts) > 2 and parts[1] in SPEC_AREAS:
                for n in classes:
                    if set(package_of(n).split(".")) & set(SPEC_AREAS[parts[1]]):
                        add("examples", n, "規格改過：" + path)
            else:
                full["examples"].append(path)
        else:
            skipped.append((path, "與變異測試無關"))

    refs = references(root, classes)
    neighbors = {}
    for name in sorted(changed):
        for other in refs.get(name, ()):
            neighbors.setdefault(other, set()).add("被 %s 引用" % short(name))
        for other, targets in refs.items():
            if name in targets:
                neighbors.setdefault(other, set()).add("引用 %s" % short(name))
    neighbors = {n: sorted(reasons) for n, reasons in neighbors.items() if n not in changed}
    for r in rounds:
        if len(scan[r]) > FULL_RATIO * max(len(classes), 1):
            full[r].append("要跑的類別 %d 個，超過全部 %d 個的 %d%%" % (len(scan[r]), len(classes), FULL_RATIO * 100))
    return {"scan": scan, "full": dict(full), "changed": sorted(changed), "deleted": sorted(deleted),
            "skipped": skipped, "neighbors": neighbors}


def shown(path, root):
    """repo 裡的路徑印相對的，外面的印絕對路徑。"""
    relative = os.path.relpath(path, root)
    return path if relative.startswith("..") else relative.replace(os.sep, "/")


def short(name):
    return name[len(PACKAGE) + 1:]


def globs(name):
    return [name, name + "$*"]


def batch_file(result, round_name):
    lines = ["# plan.py 寫的分批檔：%s 輪。一行一批：「名稱 glob[,glob…]」" % round_name]
    by_group = collections.defaultdict(list)
    for name in sorted(result["scan"][round_name]):
        by_group[group_of(name)].append(name)
    for group in sorted(by_group):
        lines.append("%s %s" % (group, ",".join(g for n in by_group[group] for g in globs(n))))
    extra = collections.defaultdict(list)
    for name in sorted(result["neighbors"]):
        if name not in result["scan"][round_name]:
            extra[group_of(name)].append(name)
    if extra:
        lines += ["", "# 相鄰的類別（沒有改，但直接引用改過的類別或被它引用）。要跑就拿掉 #，刪掉不要的類別"]
        for group in sorted(extra):
            for name in extra[group]:
                lines.append("#   %s：%s" % (short(name), "、".join(result["neighbors"][name])))
            lines.append("# neighbors-%s %s" % (group, ",".join(g for n in extra[group] for g in globs(n))))
    return "\n".join(lines) + "\n"


def estimate(record_path, round_name, names):
    """拿底稿的筆數與耗時估：這些類別上次有幾筆變異 × 那一輪每筆的平均分鐘。新類別沒有筆數，不算在內。"""
    counts = collections.Counter()
    with open(os.path.join(record_path, "state.tsv"), encoding="utf-8") as source:
        for line in source:
            cells = line.split("\t")
            if len(cells) > 2 and cells[0] == round_name:
                counts[cells[1].split("$")[0]] += 1
    minutes = None
    manifest = os.path.join(record_path, "manifest.json")
    if os.path.exists(manifest):
        with open(manifest, encoding="utf-8") as source:
            data = json.load(source)
        spent = [b["measured"]["minutes"] for b in data.get("batches", {}).values()
                 if b.get("round") == round_name and (b.get("measured") or {}).get("minutes") is not None]
        total = sum(counts.values())
        if spent and total:
            minutes = sum(spent) / total
    mutations = sum(counts[n] for n in names)
    unknown = [n for n in names if n not in counts]
    return mutations, (mutations * minutes if minutes is not None else None), unknown


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--rounds", default="", help="要計畫的輪，逗號分隔（預設與上一次的紀錄相同）")
    parser.add_argument("--base", default="", help="上一次的紀錄目錄（預設是 ledger.tsv 最新一筆有 state.tsv 的）")
    parser.add_argument("--write", default="", help="分批檔的前綴；寫出 <前綴>-<輪>.batch（預設只印計畫）")
    parser.add_argument("--out", default="", help="印出的指令裡用的結果目錄（預設 build/reports/mutation-<commit>）")
    parser.add_argument("--root", default=DEFAULT_ROOT, help=argparse.SUPPRESS)
    parser.add_argument("--records", default=RECORDS, help=argparse.SUPPRESS)
    args = parser.parse_args()
    root = args.root

    if args.base:
        path = os.path.abspath(args.base)
        state = os.path.join(path, "state.tsv")
        if not os.path.exists(state):
            sys.exit("%s 裡沒有 state.tsv" % args.base)
        with open(state, encoding="utf-8") as source:
            fields = dict(p.split("=", 1) for p in source.readline()[1:].split() if "=" in p)
        record = {"path": path, "commit": fields.get("commit", ""), "rounds": fields.get("rounds", "")}
    else:
        record = latest_record(root, args.records)
    if git(root, "status", "--porcelain", "--untracked-files=no").strip():
        sys.exit("工作目錄有還沒提交的修改。增量要對到一個 commit：先提交或還原。")
    head = git(root, "rev-parse", "HEAD").strip()
    if record is None:
        print("沒有上一次的紀錄（%s/ledger.tsv 裡沒有附 state.tsv 的紀錄）。第一次要跑整輪：\n" % args.records)
        print("  python3 scripts/mutation/run_backend.py --out <目錄>")
        print("  python3 scripts/mutation/merge_report.py --out <目錄>")
        print("  python3 scripts/mutation/record.py --out <目錄>")
        return 2
    if subprocess.call(["git", "merge-base", "--is-ancestor", record["commit"], head], cwd=root,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) != 0:
        sys.exit("上一次紀錄的 commit %s 不是 HEAD 的祖先（或本機沒有它），算不出差異。改跑整輪。" % record["commit"])
    rounds = [r for r in (args.rounds or record.get("rounds", "") or ",".join(ROUNDS)).split(",") if r]
    for r in rounds:
        if r not in ROUNDS:
            sys.exit("不認得的輪：%s（增量只支援 %s）" % (r, "、".join(ROUNDS)))
    classes = java_classes(root)
    result = plan(root, record["commit"], head, rounds, classes)

    print("上一次的紀錄：%s（commit %s）" % (shown(record["path"], root), record["commit"][:12]))
    print("現在：%s。輪：%s\n" % (head[:12], "、".join(rounds)))
    print("改過的類別 %d 個；刪除的 %d 個（彙整時從底稿拿掉）" % (len(result["changed"]), len(result["deleted"])))
    for r in rounds:
        names = sorted(result["scan"][r])
        mutations, minutes, unknown = estimate(record["path"], r, names)
        print("\n## %s 輪：%d 個類別" % (r, len(names)))
        for name in names:
            print("  %s（%s）" % (short(name), result["scan"][r][name]))
        if names:
            print("  估計：上次這些類別有 %d 筆變異%s%s" % (
                mutations, "，約 %.0f 分鐘（照上次每筆的平均）" % minutes if minutes is not None else "",
                "；%d 個是新類別，沒有算進去" % len(unknown) if unknown else ""))
        for reason in result["full"].get(r, []):
            print("  建議整輪：%s" % reason)
    if result["neighbors"]:
        print("\n## 相鄰的類別 %d 個（分批檔裡預設註解掉）" % len(result["neighbors"]))
        for name in sorted(result["neighbors"]):
            print("  %s：%s" % (short(name), "、".join(result["neighbors"][name])))
    if result["skipped"]:
        print("\n不影響這次範圍的改動 %d 個（例如只新增範例、說明文件）" % len(result["skipped"]))

    out = args.out or "services/quality-inspection-service/build/reports/mutation-%s" % head[:8]
    todo = [r for r in rounds if result["scan"][r]]
    if not todo:
        print("\n沒有要跑的類別。")
        return 0
    if not args.write:
        print("\n加 --write <前綴> 寫出分批檔。")
        return 0
    print("\n## 指令\n")
    for r in todo:
        path = "%s-%s.batch" % (args.write, r)
        with open(path, "w", encoding="utf-8", newline="\n") as target:
            target.write(batch_file(result, r))
        print("python3 scripts/mutation/run_backend.py --rounds %s --batch-file %s --out %s" % (r, path, out))
    print("python3 scripts/mutation/merge_report.py --out %s --base %s" % (out, shown(record["path"], root)))
    print("python3 scripts/mutation/record.py --out %s" % out)
    skipped_rounds = [r for r in rounds if r not in todo]
    if skipped_rounds:
        print("\n%s 輪沒有要跑的類別，彙整時沿用底稿。" % "、".join(skipped_rounds))
    return 0


if __name__ == "__main__":
    sys.exit(main())
