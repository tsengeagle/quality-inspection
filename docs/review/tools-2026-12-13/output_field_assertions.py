#!/usr/bin/env python3
"""草稿 104 的盤點：每支 use case 的輸出欄位表列的葉欄位，有沒有成功的範例斷言過它的值。

只讀規格，不執行測試。借用 harness-core/spec_lint.py 的解析（matrix、fixture、http 步驟、use_expect），
做法是在它記錄「範例執行了哪支 use case」的地方（Aggregate.note_run）多記一份斷言與 save。

用法（在 repo 根目錄）：
    python docs/review/tools-2026-12-13/output_field_assertions.py [--repo <路徑>] [--tsv <輸出檔>]

算法（與草稿 104 第 2.1 節相同，另外多算 save）：
  1. 葉欄位：output.fields（加上 variants 的 fields）照 output_types 展開到最底層。
     output_types 沒有宣告的物件型別當成一個葉欄位。
  2. 斷言：範例的 when 與 observe 裡結果是 SUCCESS 的執行，取 output 的路徑。
     a[k=v].b 這種寫法同時算斷言了 a.k 與 a.b。值是物件或物件清單時往下展開。
     only、absent 不算（只管欄位在不在）。
  3. 一個葉欄位只要有斷言的路徑等於它或在它底下，就算有。只斷言到上層（例如 content: []）不算。
  4. save：另外記一欄。examples.yaml 裡任何有 run 與 save 的步驟（含 fixture 與 given）存下的路徑，
     run 的名稱照 spec_lint 的規則解析（D-065 第 9 點：先在步驟所在的目錄找，<目錄>.<名稱> 才到別的目錄找），
     記在（目錄, use case）上；不同目錄有同名的 use case 也不會混在一起。解析不到的不算。http 步驟的 save 不算。
     沒有檢查存下的變數後面有沒有用到。
"""
import argparse
import os
import re
import sys

BRACKET = re.compile(r"\[([^\]]*)\]")


def norm_paths(path):
    """a[k=v].b[0].c → {a.k, a.b.c}；回傳這個路徑斷言到的欄位路徑（不含索引）。"""
    found = set()
    prefix = []
    for part in re.findall(r"[^.\[\]]+(?:\[[^\]]*\])*", path):
        name = re.match(r"[^\[]+", part).group(0)
        prefix.append(name)
        for cond in BRACKET.findall(part):
            if "=" in cond:
                found.add(".".join(prefix + [cond.split("=", 1)[0].strip()]))
    found.add(".".join(prefix))
    return found


def value_paths(base, value):
    """值是物件或物件清單時，往下展開成路徑。"""
    if isinstance(value, dict) and value:
        out = set()
        for key, inner in value.items():
            for p in norm_paths(str(key)):
                out |= value_paths(base + "." + p if base else p, inner)
        return out
    if isinstance(value, list) and value and all(isinstance(v, dict) for v in value):
        out = set()
        for item in value:
            out |= value_paths(base, item)
        return out
    return {base}


def leaves(fields, types, scalar, prefix="", seen=()):
    out = []
    for field in fields or []:
        if not isinstance(field, dict) or not isinstance(field.get("name"), str):
            continue
        path = prefix + field["name"]
        kind = str(field.get("type", "")).strip()
        many = re.match(r"^(?:list|set)<(.+)>$", kind)
        inner = many.group(1).strip() if many else kind
        if not scalar.match(inner) and inner in types and inner not in seen:
            out += leaves(types[inner], types, scalar, path + ".", seen + (inner,))
        else:
            out.append((path, kind, (not scalar.match(inner)) and inner not in types))
    return out


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--repo", default=".")
    parser.add_argument("--tsv")
    args = parser.parse_args()
    repo = os.path.abspath(args.repo)
    sys.path.insert(0, os.path.join(repo, "harness-core"))
    import spec_lint

    runs = []  # (aggregate 目錄, use case, 範例, 斷言的路徑, save 的路徑)
    original = spec_lint.Aggregate.note_run

    def note_run(self, name, step, target, assertion, actors, expectations):
        original(self, name, step, target, assertion, actors, expectations)
        if target is None or not isinstance(step, dict) or not isinstance(assertion, dict):
            return
        merged = dict(assertion)
        if "use_expect" in merged:
            base = expectations.get(merged.pop("use_expect"))
            if not isinstance(base, dict):
                return
            merged = dict(base, **merged)
        if merged.get("result") != "SUCCESS":
            return
        asserted = set()
        output = merged.get("output")
        if isinstance(output, dict):
            for key, value in output.items():
                for p in norm_paths(str(key)):
                    asserted |= value_paths(p, value)
        saved = set()
        if isinstance(step.get("save"), dict):
            for path in step["save"].values():
                if isinstance(path, str):
                    saved |= norm_paths(path)
        runs.append((target[0].dirname, target[1], name, asserted, saved))

    spec_lint.Aggregate.note_run = note_run
    aggregates = []
    original_load = spec_lint.Aggregate.load

    def load(self):
        aggregates.append(self)
        return original_load(self)

    spec_lint.Aggregate.load = load
    devnull = open(os.devnull, "w")
    stdout, sys.stdout = sys.stdout, devnull
    try:
        spec_lint.lint(repo, "specs", [], design_rel="docs/02-ddd", testing_rel="docs/04-testing")
    finally:
        sys.stdout = stdout

    saved_by_usecase = {}  # (aggregate 目錄, use case) → save 的路徑

    def walk(owner, node):
        if isinstance(node, dict):
            if isinstance(node.get("run"), str) and isinstance(node.get("save"), dict):
                target = owner.resolve(node["run"], "usecases")  # 步驟寫在 owner 的 examples.yaml，就在 owner 解析
                for path in node["save"].values():
                    if target is not None and isinstance(path, str):
                        saved_by_usecase.setdefault((target[0].dirname, target[1]), set()).update(norm_paths(path))
            for value in node.values():
                walk(owner, value)
        elif isinstance(node, list):
            for value in node:
                walk(owner, value)

    for agg in aggregates:
        walk(agg, agg.docs.get("examples.yaml"))

    rows, undeclared = [], {}
    totals = {"query": [0, 0, 0, 0], "command": [0, 0, 0, 0]}
    no_table = []
    for agg in aggregates:
        doc = agg.docs.get("usecases.yaml") or {}
        types = doc.get("output_types") if isinstance(doc.get("output_types"), dict) else {}
        for name, usecase in sorted(agg.usecases.items()):
            output = usecase.get("output") if isinstance(usecase.get("output"), dict) else {}
            tables = [output.get("fields")]
            variants = output.get("variants") if isinstance(output.get("variants"), dict) else {}
            tables += [v.get("fields") for v in variants.values() if isinstance(v, dict)]
            found = {}
            for table in tables:
                for path, kind, unknown in leaves(table if isinstance(table, list) else [], types, spec_lint.SCALAR_TYPE):
                    found.setdefault(path, (kind, unknown))
            if not found:
                no_table.append("%s/%s" % (agg.dirname, name))
                continue
            mine = [r for r in runs if r[0] == agg.dirname and r[1] == name]
            asserted = set().union(*[r[3] for r in mine]) if mine else set()
            saved = saved_by_usecase.get((agg.dirname, name), set())
            kind_of = "query" if usecase.get("kind") == "query" else "command"
            hit = lambda path, pool: any(p == path or p.startswith(path + ".") for p in pool)
            for path, (kind, unknown) in sorted(found.items()):
                a, s = hit(path, asserted), hit(path, saved)
                rows.append((agg.dirname, name, kind_of, len({r[2] for r in mine}), path, kind,
                             "yes" if a else "no", "yes" if s else "no"))
                totals[kind_of][1] += 1
                totals[kind_of][2] += a
                totals[kind_of][3] += (a or s)
                if unknown:
                    undeclared.setdefault(agg.dirname, set()).add(re.sub(r"^(?:list|set)<(.+)>$", r"\1", kind))
            totals[kind_of][0] += 1

    print("種類\tuse case\t葉欄位\t有斷言\t沒有\t斷言或 save\t兩者都沒有")
    grand = [0, 0, 0, 0]
    for kind_of in ("query", "command"):
        n, total, a, both = totals[kind_of]
        grand = [x + y for x, y in zip(grand, totals[kind_of])]
        print("%s\t%d\t%d\t%d\t%d\t%d\t%d" % (kind_of, n, total, a, total - a, both, total - both))
    print("合計\t%d\t%d\t%d\t%d\t%d\t%d" % (grand[0], grand[1], grand[2], grand[1] - grand[2], grand[3], grand[1] - grand[3]))
    print("沒有輸出欄位表的 use case：%d" % len(no_table))
    print("output_types 沒有宣告的型別：%s" % "；".join(
        "%s: %s" % (d, "、".join(sorted(t))) for d, t in sorted(undeclared.items())))
    print()
    print("沒有範例斷言過值的欄位（括號內是只有 save 的）：")
    by = {}
    for d, name, kind_of, examples, path, kind, a, s in rows:
        entry = by.setdefault((d, name, kind_of, examples), [0, 0, []])
        entry[0] += 1
        entry[1] += a == "yes"
        if a == "no":
            entry[2].append("(%s)" % path if s == "yes" else path)
    for (d, name, kind_of, examples), (total, a, missing) in sorted(by.items()):
        if missing:
            print("%s\t%s\t%s\t%d\t%d/%d\t%s" % (d, name, kind_of, examples, a, total, "、".join(missing)))
    if args.tsv:
        with open(args.tsv, "w", encoding="utf-8") as out:
            out.write("aggregate\tusecase\tkind\tsuccess_examples\tleaf\ttype\tasserted\tsaved\n")
            for row in rows:
                out.write("\t".join(map(str, row)) + "\n")


if __name__ == "__main__":
    try:
        main()
    except BrokenPipeError:
        pass
