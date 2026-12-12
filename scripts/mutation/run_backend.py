#!/usr/bin/env python3
"""後端的變異測試（pitest），分批執行、可以中斷後接著跑。

用法見同目錄的 README.md。每一批是「一輪測試 × 一組被變異的套件」，結果存成
<輸出目錄>/<輪>__<批>.xml；已經有結果的批次會跳過。全部跑完後用 merge_report.py 彙整。
"""
import argparse
import hashlib
import json
import os
import platform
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


def git(*arguments):
    try:
        return subprocess.check_output(("git",) + arguments, cwd=ROOT, stderr=subprocess.DEVNULL).decode().strip()
    except (OSError, subprocess.CalledProcessError):
        return None


def java_major():
    """Gradle 會用的那個 java 的主版本；找不到或看不懂回 None。找法與 gradlew 相同：先 JAVA_HOME，再 PATH。"""
    home = os.environ.get("JAVA_HOME")
    java = os.path.join(home, "bin", "java") if home else "java"
    try:
        text = subprocess.run([java, "-version"], stdout=subprocess.PIPE, stderr=subprocess.STDOUT).stdout.decode(errors="replace")
    except OSError:
        return None
    found = re.search(r'version "(\d+)(?:\.(\d+))?', text)
    if not found:
        return None
    major = int(found.group(1))
    return int(found.group(2)) if major == 1 and found.group(2) else major   # 1.8 是 Java 8


def check_java():
    """這個專案的 Gradle 不支援比較新的 JDK，錯誤訊息又看不出原因，所以開跑前先擋。"""
    major = java_major()
    where = "JAVA_HOME（%s）" % os.environ["JAVA_HOME"] if os.environ.get("JAVA_HOME") else "PATH 上的 java"
    if major is None:
        sys.exit("找不到可用的 Java（看的是 %s）。需要 JDK 17，並把 JAVA_HOME 指向它。" % where)
    if major != 17:
        sys.exit("需要 JDK 17，現在 %s 是 JDK %d。\n"
                 "把 JAVA_HOME 指向 JDK 17 再跑，例如 macOS：export JAVA_HOME=$(/usr/libexec/java_home -v 17)" % (where, major))


def experiment(round_name, classes, args, init):
    """一批結果是在什麼條件下量的。續跑時拿它核對，不同就不沿用舊的結果。執行緒數不影響結果，不算在內。"""
    with open(init, "rb") as source:
        init_digest = hashlib.sha256(source.read()).hexdigest()
    status = git("status", "--porcelain", "--untracked-files=no")
    return {
        "commit": git("rev-parse", "HEAD") or "unknown",
        "uncommitted_changes": bool(status) if status is not None else None,
        "round": round_name,
        "classes": sorted(classes),
        "timeout_const_ms": args.timeout_const_ms or "60000",
        "timeout_factor": args.timeout_factor or "1.25",
        "init_script_sha256": init_digest,
    }


def environment(init, threads):
    """量的時候的環境。只是紀錄，不拿來核對：換一台機器續跑是允許的，但耗時就不能放在一起比。"""
    home = os.environ.get("JAVA_HOME")
    try:
        text = subprocess.run([os.path.join(home, "bin", "java") if home else "java", "-version"],
                              stdout=subprocess.PIPE, stderr=subprocess.STDOUT).stdout.decode(errors="replace")
        java = next((line.strip() for line in text.splitlines() if "version" in line), "unknown")
    except OSError:
        java = "unknown"
    with open(init, encoding="utf-8") as source:
        found = re.search(r"pitestVersion\s*=\s*'([^']+)'", source.read())
    return {
        "java": java,
        "pitest": found.group(1) if found else "unknown",
        "os": "%s %s" % (platform.system(), platform.release()),
        "cpu_count": os.cpu_count(),
        "threads": threads or "預設",
    }


def utc(seconds):
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(seconds))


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
    parser.add_argument("--out", default="",
                        help="結果的目錄（預設是 build/reports/mutation，不進版控；"
                             "只跑 unit 那一輪時是 build/reports/mutation-check，不與正式的結果混在一起）")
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

    if not args.out:
        # unit 那一輪只用來確認環境；它的結果留在正式的目錄裡，彙整時會被當成一輪算進去
        args.out = os.path.join(SERVICE, "build", "reports", "mutation-check" if rounds == ["unit"] else "mutation")
    check_java()
    os.makedirs(args.out, exist_ok=True)
    gradlew = os.path.join(SERVICE, "gradlew.bat" if os.name == "nt" else "gradlew")
    init = os.path.join(os.path.dirname(os.path.abspath(__file__)), "pitest.init.gradle")
    timings = os.path.join(args.out, "timings.tsv")
    if git("status", "--porcelain", "--untracked-files=no"):
        print("注意：工作目錄有還沒提交的修改，這次的結果對不到一個 commit", flush=True)
    failed = []
    for index, (round_name, name, classes) in enumerate(todo, 1):
        tag = "%s__%s" % (round_name, name)
        result = os.path.join(args.out, tag + ".xml")
        log = os.path.join(args.out, tag + ".log")
        meta = os.path.join(args.out, tag + ".meta.json")
        current = experiment(round_name, classes, args, init)
        if os.path.exists(result) and not args.redo:
            previous = None
            if os.path.exists(meta):
                with open(meta, encoding="utf-8") as source:
                    previous = json.load(source)
            # measured 是量的時間與環境，只是紀錄，不算條件
            if previous is not None:
                previous = {key: value for key, value in previous.items() if key != "measured"}
            if previous != current:
                # 只看檔名就沿用，會把不同版本、不同範圍、不同設定的結果混在一起
                if previous is None:
                    reason = "沒有 %s，不知道它是在什麼條件下量的" % os.path.basename(meta)
                else:
                    reason = "；".join("%s 原本是 %s，現在是 %s" % (key, previous.get(key), current[key])
                                      for key in current if previous.get(key) != current[key])
                sys.exit("[%d/%d] %s：輸出目錄裡已經有這一批的結果，但條件與這次不同（%s）。\n"
                         "換一個 --out 目錄，或加 --redo 重跑。" % (index, len(todo), tag, reason))
            if current["uncommitted_changes"]:
                sys.exit("[%d/%d] %s：工作目錄有還沒提交的修改，無法確認舊的結果量的是同一份程式。\n"
                         "先提交或還原，或換一個 --out 目錄，或加 --redo 重跑。" % (index, len(todo), tag))
            print("[%d/%d] %s：已經有結果，條件相同，跳過" % (index, len(todo), tag), flush=True)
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
            with open(meta, "w", encoding="utf-8") as out:
                # 輸入沒有變時 Gradle 不會重跑 pitest，直接沿用 build/ 裡上一次的報告：結果是對的，但耗時不是量測值
                with open(log, encoding="utf-8", errors="replace") as source:
                    reused = "> Task :pitest UP-TO-DATE" in source.read()
                measured = dict(environment(init, args.threads), started_at=utc(started),
                                finished_at=utc(time.time()), minutes=round(minutes, 1), gradle_reused=reused)
                json.dump(dict(current, measured=measured), out, ensure_ascii=False, indent=2, sort_keys=True)
                out.write("\n")
            with open(timings, "a", encoding="utf-8") as out:
                # 每一列自己帶版本與完成時間：這個檔會被單獨拿去看，--redo 之後也會有不同版本的列
                out.write("%s\t%s\t%.1f\t%s\t%s\n" % (round_name, name, minutes, current["commit"], utc(time.time())))
            print("[%d/%d] %s：完成，%.1f 分鐘%s" % (index, len(todo), tag, minutes,
                                                 "（Gradle 沿用了上一次的結果，沒有重跑；耗時不是量測值）" if reused else ""), flush=True)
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
