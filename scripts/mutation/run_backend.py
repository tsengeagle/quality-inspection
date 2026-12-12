#!/usr/bin/env python3
"""後端的變異測試（pitest），分批執行、可以中斷後接著跑。

用法見同目錄的 README.md。每一批是「一輪測試 × 一組被變異的套件」，結果存成
<輸出目錄>/<輪>__<批>.xml；已經有結果的批次會跳過。全部跑完後用 merge_report.py 彙整。
"""
import argparse
import os
import re
import shutil
import subprocess
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SERVICE = os.path.join(ROOT, "services", "quality-inspection-service")
PACKAGE = "com.tzuchi.his.quality.inspection"
MAIN = os.path.join(SERVICE, "src", "main", "java", *PACKAGE.split("."))
ROUNDS = ("unit", "examples", "others")


def batches():
    """被變異的範圍，依套件分批。application 的子套件從目錄讀，新增套件不用改這裡。"""
    subs = sorted(d for d in os.listdir(os.path.join(MAIN, "application"))
                  if os.path.isdir(os.path.join(MAIN, "application", d)))
    result = [("domain", [PACKAGE + ".domain.*"])]
    if "reviewcase" in subs:
        result.append(("application-reviewcase", [PACKAGE + ".application.reviewcase.*"]))
    rest = [PACKAGE + ".application.%s.*" % d for d in subs if d != "reviewcase"]
    if rest:
        result.append(("application-rest", rest))
    for top in ("infrastructure", "interfaces", "reporting"):
        if os.path.isdir(os.path.join(MAIN, top)):
            result.append((top, [PACKAGE + "." + top + ".*"]))
    known = {"domain", "application", "infrastructure", "interfaces", "reporting"}
    extra = sorted(d for d in os.listdir(MAIN) if os.path.isdir(os.path.join(MAIN, d)) and d not in known)
    for top in extra:   # 之後新增的最上層套件也要掃到
        result.append((top, [PACKAGE + "." + top + ".*"]))
    return result


def read_batch_file(path):
    """自訂的分批。一行一批：「名稱 glob[,glob…]」，# 開頭是註解。glob 是 pitest 的 targetClasses 寫法，
    可以細到類別，例如 com.….application.reviewcase.Get*。"""
    result, seen = [], set()
    with open(path, encoding="utf-8") as source:
        for number, line in enumerate(source, 1):
            line = line.split("#", 1)[0].strip()
            if not line:
                continue
            parts = line.split(None, 1)
            if len(parts) != 2 or not re.match(r"^[A-Za-z0-9_.-]+$", parts[0]) or "__" in parts[0]:
                sys.exit("%s 第 %d 行：要寫成「名稱 glob[,glob…]」，名稱只能用英數、底線、點、連字號，不能有連續兩個底線" % (path, number))
            if parts[0] in seen:
                sys.exit("%s 第 %d 行：批次名稱 %s 重複" % (path, number, parts[0]))
            seen.add(parts[0])
            result.append((parts[0], [g.strip() for g in parts[1].split(",") if g.strip()]))
    if not result:
        sys.exit("%s 裡沒有任何批次" % path)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--rounds", default="examples,others",
                        help="要跑的輪，逗號分隔：unit、examples、others（預設 examples,others）")
    parser.add_argument("--batches", default="",
                        help="只跑這幾批，逗號分隔（預設全部）。用 --list 看有哪些")
    parser.add_argument("--threads", default="", help="同時跑幾個變異（預設是核心數）")
    parser.add_argument("--batch-file", default="",
                        help="自訂分批的檔案，取代預設的六批。先用 --list 印出預設的分批當範本")
    parser.add_argument("--timeout-const-ms", default="",
                        help="單一變異的逾時：固定加上的毫秒數（預設 60000）")
    parser.add_argument("--timeout-factor", default="",
                        help="單一變異的逾時：正常耗時的倍數（預設 1.25）")
    parser.add_argument("--out", default=os.path.join(SERVICE, "build", "reports", "mutation"),
                        help="結果的目錄（預設在 build/ 底下，不進版控）")
    parser.add_argument("--redo", action="store_true", help="已經有結果的批次也重跑")
    parser.add_argument("--keep-going", action="store_true", help="一批失敗後繼續跑下一批")
    parser.add_argument("--list", action="store_true", help="列出批次後結束")
    args = parser.parse_args()

    all_batches = read_batch_file(args.batch_file) if args.batch_file else batches()
    if args.list:
        # 輸出就是 --batch-file 的格式，可以存成檔案再改
        for name, classes in all_batches:
            print("%-24s %s" % (name, ",".join(classes)))
        return 0
    rounds = [r for r in args.rounds.split(",") if r]
    for r in rounds:
        if r not in ROUNDS:
            sys.exit("不認得的輪：%s（可用的是 %s）" % (r, "、".join(ROUNDS)))
    wanted = [b for b in args.batches.split(",") if b]
    names = [name for name, _ in all_batches]
    for b in wanted:
        if b not in names:
            sys.exit("不認得的批次：%s（可用的是 %s）" % (b, "、".join(names)))
    todo = [(r, name, classes) for r in rounds for name, classes in all_batches if not wanted or name in wanted]

    os.makedirs(args.out, exist_ok=True)
    gradlew = os.path.join(SERVICE, "gradlew.bat" if os.name == "nt" else "gradlew")
    init = os.path.join(os.path.dirname(os.path.abspath(__file__)), "pitest.init.gradle")
    timings = os.path.join(args.out, "timings.tsv")
    failed = []
    for index, (round_name, name, classes) in enumerate(todo, 1):
        tag = "%s__%s" % (round_name, name)
        result = os.path.join(args.out, tag + ".xml")
        log = os.path.join(args.out, tag + ".log")
        if os.path.exists(result) and not args.redo:
            print("[%d/%d] %s：已經有結果，跳過" % (index, len(todo), tag), flush=True)
            continue
        command = [gradlew, "--no-daemon", "-I", init, "-DpitRound=" + round_name, "-DpitTag=" + tag,
                   "-DpitClasses=" + ",".join(classes)]
        if args.threads:
            command.append("-DpitThreads=" + args.threads)
        if args.timeout_const_ms:
            command.append("-DpitTimeoutConst=" + args.timeout_const_ms)
        if args.timeout_factor:
            command.append("-DpitTimeoutFactor=" + args.timeout_factor)
        command.append("pitest")
        print("[%d/%d] %s：開始（紀錄在 %s）" % (index, len(todo), tag, log), flush=True)
        started = time.time()
        with open(log, "w", encoding="utf-8", errors="replace") as out:
            code = subprocess.call(command, cwd=SERVICE, stdout=out, stderr=subprocess.STDOUT)
        minutes = (time.time() - started) / 60
        report = os.path.join(SERVICE, "build", "reports", "pitest-" + tag, "mutations.xml")
        if code == 0 and os.path.exists(report):
            shutil.copyfile(report, result)
            with open(timings, "a", encoding="utf-8") as out:
                out.write("%s\t%s\t%.1f\n" % (round_name, name, minutes))
            print("[%d/%d] %s：完成，%.1f 分鐘" % (index, len(todo), tag, minutes), flush=True)
        else:
            failed.append(tag)
            print("[%d/%d] %s：失敗（結束代碼 %d，%.1f 分鐘）。看 %s 的最後幾十行"
                  % (index, len(todo), tag, code, minutes, log), flush=True)
            if not args.keep_going:
                break
    if failed:
        print("沒有完成的批次：%s。修好後重跑同一個指令，已完成的會跳過" % "、".join(failed))
        return 1
    print("全部完成。彙整：python3 scripts/mutation/merge_report.py --out %s" % args.out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
