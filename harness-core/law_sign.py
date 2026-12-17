#!/usr/bin/env python3
"""law_sign.py — 由 PR／MR 編號核准一次修法：同步、顯示差異、確認看完、簽章、推上核准檔。

由核准者本人在自己的電腦、在終端機裡執行。它把 APPROVING.md 第四節的指令合成一個：

    python3 -I harness-core/law_sign.py <GitHub 的 PR 編號或 GitLab 的 MR 編號>

核准者名稱與金鑰只設定一次：

    git config --global law.signer <核准者名稱>
    git config --global law.key <金鑰檔的路徑>

流程：
    1. git fetch；工作目錄停在合併目標的分支時把它快轉到遠端的最新版本。合併目標依序取
       --base-branch、git config law.baseBranch、遠端的預設分支（origin/HEAD）、main。
       快轉之後用新的版本重新執行自己。
    2. 用 git 由編號找出 PR／MR 的最新 commit 與分支（GitHub：refs/pull/<編號>/head；
       GitLab：refs/merge-requests/<編號>/head）。不需要 gh 或 glab。
    3. 這位核准者對目前這份內容的有效核准檔已經在分支上時，說明之後結束，不再簽一次。
       核准之後律法或紀錄被改過的，不算核准過，照常往下。
    4. 顯示提交、改了哪些檔案、全部差異。一次一頁，按空白鍵才往下；沒有翻到最後一頁不能簽章。
    5. 印出修法紀錄、內容雜湊、核准的 commit，輸入 yes 之後簽章。
    6. 在 PR 的最新 commit 上加一個只含核准檔的 commit，在本機跑一次判決，輸入 yes 之後推送。

**和 law_approve.py 一樣，要從受信任的版本執行。** 這支程式只用 git 讀修法分支的內容，不簽出它，
也不執行其中任何檔案。差異裡的控制字元會改成看得見的 <U+XXXX>，不會被終端機執行。

它擋不了「按空白鍵卻沒有讀」。簽章只證明持有金鑰的人同意。
"""
import argparse
import importlib.util
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unicodedata

# 不在工具目錄留下 Python 的快取檔：這個目錄要保持和 git 裡的內容完全相同
sys.dont_write_bytecode = True

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("law_approve", os.path.join(HERE, "law_approve.py"))
law_approve = importlib.util.module_from_spec(spec)
spec.loader.exec_module(law_approve)
law_check = law_approve.law_check

EXIT_DONE, EXIT_ABORTED, EXIT_NOT_EVALUATED = 0, 1, 2
RESTART = "restart"         # 工具自己被更新了，要用新的版本重新執行
REQUEST_REFS = (("GitHub PR", "refs/pull/%d/head"), ("GitLab MR", "refs/merge-requests/%d/head"))
LOCAL_REF = "refs/law-sign/%d"

RESET, BOLD, RED, GREEN, CYAN, REVERSE = "\x1b[0m", "\x1b[1m", "\x1b[31m", "\x1b[32m", "\x1b[36m", "\x1b[7m"


class Aborted(Exception):
    """核准者自己中止。"""


def text(result):
    return result.stdout.decode("utf-8", "replace").strip()


def git(repo, *args, env=None):
    """執行 git；失敗時說明原因。env 用來指定暫存的 index。"""
    result = subprocess.run(["git", "-C", repo, *args], capture_output=True, env=env)
    if result.returncode != 0:
        raise law_check.NotEvaluated(
            "git %s 失敗：%s" % (" ".join(args), result.stderr.decode("utf-8", "replace").strip()))
    return result


# --- 同步 ---

def sync(repo, remote, base_branch):
    """git fetch，並在工作目錄停在合併目標的分支時把它快轉。回傳 (base 的名稱, HEAD 移動前的 commit)；沒有移動時後者是 None。"""
    git(repo, "fetch", "--quiet", remote)
    base = "%s/%s" % (remote, base_branch)
    git(repo, "rev-parse", "--verify", "--quiet", base + "^{commit}")
    before = text(git(repo, "rev-parse", "HEAD"))
    current = text(law_check.git(repo, "symbolic-ref", "--quiet", "--short", "HEAD", check=False))
    if current == base_branch:
        # 等於 git pull --ff-only；上面已經 fetch 過
        result = law_check.git(repo, "merge", "--ff-only", "--quiet", base, check=False)
        if result.returncode != 0:
            raise law_check.NotEvaluated(
                "本機的 %s 不能快轉到 %s：%s" % (base_branch, base, result.stderr.decode("utf-8", "replace").strip()))
    return base, (before if text(git(repo, "rev-parse", "HEAD")) != before else None)


def tool_updated(repo, previous):
    """同步把 HEAD 從 previous 移走之後，repo 裡的核准工具有沒有跟著變。

    看的是工具所在的目錄，不是 HEAD：合併目標常常前進，多數時候工具並沒有變，
    那時執行中的這一份就是最新的，不需要重新執行。"""
    tool_dir = law_approve.tool_dir_in_repo(repo)
    if previous is None or tool_dir is None:
        return False
    return law_check.git(repo, "diff", "--quiet", previous, "HEAD", "--", tool_dir, check=False).returncode != 0


def require_current_tool(repo, base):
    """工具在被檢查的 repo 裡時，它必須是 base 上的那一份：不是待核准的版本，也不是舊的版本。"""
    law_approve.refuse_untrusted_copy(repo, base)
    tool_dir = law_approve.tool_dir_in_repo(repo)
    if tool_dir is None:
        return
    if law_check.git(repo, "diff", "--quiet", "HEAD", base, "--", tool_dir, check=False).returncode != 0:
        raise law_check.NotEvaluated(
            "工作目錄裡的核准工具和 %s 上的不同（通常是比較舊）。"
            "請切到合併目標的分支再執行，或先 git merge --ff-only %s" % (base, base))


# --- 由編號找出 PR／MR ---

class Request(object):
    def __init__(self, platform, number, ref, sha, branch):
        self.platform, self.number, self.ref, self.sha, self.branch = platform, number, ref, sha, branch


def remote_refs(repo, remote, *patterns):
    refs = {}
    for line in text(git(repo, "ls-remote", remote, *patterns)).splitlines():
        sha, _, ref = line.partition("\t")
        refs[ref.strip()] = sha.strip()
    return refs


def resolve_request(repo, remote, number, base_branch, branch=None):
    """由編號找出 PR／MR 的最新 commit 與分支，並把那個 commit 抓到本機。只用 git。"""
    candidates = [(platform, pattern % number) for platform, pattern in REQUEST_REFS]
    refs = remote_refs(repo, remote, "refs/heads/*", *[ref for _, ref in candidates])
    found = [(platform, ref) for platform, ref in candidates if ref in refs]
    if not found:
        raise law_check.NotEvaluated("遠端 %s 上找不到編號 %d 的 PR 或 MR" % (remote, number))
    platform, ref = found[0]
    sha = refs[ref]
    heads = dict((name[len("refs/heads/"):], value) for name, value in refs.items() if name.startswith("refs/heads/"))
    if branch is not None:
        if heads.get(branch) != sha:
            raise law_check.NotEvaluated(
                "遠端 %s 的分支 %s 的最新 commit 不是 %s #%d 的最新 commit（%s）" % (remote, branch, platform, number, sha[:12]))
    else:
        matching = sorted(name for name, value in heads.items() if value == sha and name != base_branch)
        if not matching:
            raise law_check.NotEvaluated(
                "遠端 %s 上沒有分支停在 %s #%d 的最新 commit（%s）。它可能已經合併、來自 fork，或剛好有新的推送。"
                "分支在這個遠端上時，用 --branch 指定" % (remote, platform, number, sha[:12]))
        if len(matching) > 1:
            raise law_check.NotEvaluated(
                "遠端 %s 上有好幾個分支停在同一個 commit：%s。用 --branch 指定是哪一個" % (remote, "、".join(matching)))
        branch = matching[0]
    local = LOCAL_REF % number
    git(repo, "fetch", "--quiet", remote, "+%s:%s" % (ref, local))
    if text(git(repo, "rev-parse", local)) != sha:
        raise law_check.NotEvaluated("%s #%d 剛好有新的推送，請再執行一次" % (platform, number))
    return Request(platform, number, ref, sha, branch)


# --- 已經核准過 ---

def already_approved(repo, base, head, manifest_path, record_path, record_id, digest, signer):
    """這位核准者對目前這份內容的核准檔已經在分支上、而且判決認定有效時，回傳核准檔的路徑；否則 None。

    用判決程式的同一個函式認定：簽章對得上 base 的核准者清單、簽的是目前的內容雜湊、
    reviewed_commit 合格。核准之後律法或紀錄被改過時，雜湊不同，不算核准過。
    """
    manifest = law_check.Manifest(law_check.show(repo, base, manifest_path) or "")
    if not manifest.approval_schemes:
        return None
    path = "%s.%s%s" % (record_path[:-len(".json")], signer, law_check.APPROVAL_SUFFIX)
    if law_check.show(repo, head, path) is None:
        return None
    valid, _ = law_check.check_approvals(repo, base, head, manifest, record_id, digest, [path], record_path)
    return path if signer in [name for _, name in valid] else None


# --- 顯示差異 ---

def sanitize(line):
    """把一行差異變成可以安全顯示的文字。

    差異來自待核准的分支，內容不受信任：終端機的控制序列能清掉畫面、改寫已經顯示的行；
    雙向文字的控制字元能讓顯示的順序和實際的不同。這些字元一律改成看得見的 <U+XXXX>。
    """
    out = []
    for ch in line.rstrip("\r").expandtabs(8):
        if unicodedata.category(ch) in ("Cc", "Cf", "Cs", "Co", "Cn", "Zl", "Zp"):
            out.append("<U+%04X>" % ord(ch))
        else:
            out.append(ch)
    return "".join(out)


def display_width(line):
    width = 0
    for ch in line:
        if unicodedata.combining(ch):
            continue
        width += 2 if unicodedata.east_asian_width(ch) in ("W", "F") else 1
    return width


def colour_of(line, in_diff):
    if not in_diff:
        return ""
    if line.startswith(("diff --git ", "index ", "--- ", "+++ ", "new file mode", "deleted file mode", "rename ",
                        "similarity index", "old mode", "new mode", "Binary files ")):
        return BOLD
    if line.startswith("@@"):
        return CYAN
    if line.startswith("+"):
        return GREEN
    if line.startswith("-"):
        return RED
    return ""


def review_lines(repo, base, head):
    """要給核准者看的全部內容：[(文字, 顏色)]。三段：提交、改了哪些檔案、差異。"""
    quiet = ("-c", "core.quotepath=false")     # 檔名裡的中文照原樣顯示
    plain = ("--no-color", "--no-ext-diff", "--no-textconv")
    span = "%s...%s" % (base, head)
    sections = [
        ("提交（%s..%s）" % (base, head[:12]),
         git(repo, *quiet, "log", "--no-color", "--no-decorate", "--format=%h %an %ad%n    %s", "--date=short",
             "%s..%s" % (base, head)), False),
        ("改了哪些檔案", git(repo, *quiet, "diff", *plain, "--stat=200", span), False),
        ("差異", git(repo, *quiet, "diff", *plain, span), True),
    ]
    lines = []
    for title, result, in_diff in sections:
        lines.append(("", ""))
        lines.append(("==== %s ====" % title, BOLD))
        for raw in result.stdout.decode("utf-8", "replace").split("\n"):
            line = sanitize(raw)
            lines.append((line, colour_of(line, in_diff)))
        while lines and lines[-1][0] == "":
            lines.pop()
    return lines


def page(lines, ui):
    """一次顯示一頁，按空白鍵才往下。顯示完全部才回來；中途按 q 或 Ctrl+C 就是中止。"""
    total, index = len(lines), 0
    while index < total:
        columns, rows = ui.size()
        budget, used = max(rows - 2, 3), 0
        while index < total:
            line, colour = lines[index]
            need = max(1, -(-display_width(line) // max(columns, 20)))
            if used and used + need > budget:
                break
            ui.write((colour + line + RESET if colour and ui.colour else line) + "\n")
            used += need
            index += 1
        if index >= total:
            break
        prompt = "-- 第 %d／%d 行。空白鍵：下一頁　q：中止，不簽章 --" % (index, total)
        ui.write(REVERSE + prompt + RESET if ui.colour else prompt)
        while True:
            key = ui.read_key()
            if key == " ":
                break
            if key in ("q", "Q", "\x03", "\x04", ""):
                ui.write("\n")
                raise Aborted("沒有看完差異")
        ui.write("\r\x1b[K" if ui.colour else "\n")


# --- 推上核准檔 ---

def approval_commit(repo, head, target, destination, message):
    """在 head 上做一個只多了核准檔的 commit，不動工作目錄與 index。核准檔已經在 head 上時回傳 None。"""
    with tempfile.TemporaryDirectory() as tmp:
        env = dict(os.environ, GIT_INDEX_FILE=os.path.join(tmp, "index"))
        git(repo, "read-tree", head, env=env)
        blob = text(git(repo, "hash-object", "-w", "--no-filters", "--", target))
        git(repo, "update-index", "--add", "--cacheinfo", "100644,%s,%s" % (blob, destination), env=env)
        tree = text(git(repo, "write-tree", env=env))
    if tree == text(git(repo, "rev-parse", head + "^{tree}")):
        return None
    return text(git(repo, "commit-tree", tree, "-p", head, "-m", message))


# --- 流程 ---

def setting(repo, value, name, flag):
    if value:
        return value
    value = text(law_check.git(repo, "config", "--get", name, check=False))
    if not value:
        raise law_check.NotEvaluated(
            "沒有設定%s。用 %s 指定，或設定一次：git config --global %s <值>" % (
                "核准者名稱" if name == "law.signer" else "金鑰檔", flag, name))
    return value


def run(args, ui):
    """整個流程。回傳結束代碼，或 RESTART（工具自己被更新了）。"""
    repo = args.repo
    signer = setting(repo, args.signer, "law.signer", "--signer")
    key = os.path.expanduser(setting(repo, args.key, "law.key", "--key"))
    if not re.match(r"^[A-Za-z0-9._@+-]+$", signer):
        raise law_check.NotEvaluated("核准者名稱只能用英數字與 . _ @ + -")

    base_branch = args.base_branch or law_approve.default_base_branch(repo, args.remote)
    ui.write("同步 %s（合併目標 %s）…\n" % (args.remote, base_branch))
    base, previous = sync(repo, args.remote, base_branch)
    if tool_updated(repo, previous):
        return RESTART
    require_current_tool(repo, base)
    key_note = law_approve.check_key(key, args.allow_unprotected_key)

    request = resolve_request(repo, args.remote, args.number, base_branch, args.branch)
    record_path, record_id, law_paths, digest = law_approve.find_amendment(repo, base, request.sha, args.manifest)
    approved = already_approved(repo, base, request.sha, args.manifest, record_path, record_id, digest, signer)
    if approved:
        ui.write("\n%s #%d　分支 %s\n" % (request.platform, request.number, request.branch))
        ui.write("內容雜湊：%s\n" % digest)
        ui.write("%s 已經核准過這份內容，核准檔在分支上：%s\n" % (signer, approved))
        ui.write("核准之後內容沒有變，不需要再簽。\n")
        return EXIT_DONE
    lines = review_lines(repo, base, request.sha)

    def summary():
        ui.write("\n%s #%d　分支 %s\n" % (request.platform, request.number, request.branch))
        ui.write("修法紀錄：%s\n" % record_path)
        ui.write("簽章涵蓋的檔案（律法；宣告夾帶建構時含程式）（%d）：\n" % len(law_paths))
        for path in law_paths:
            ui.write("  - %s\n" % sanitize(path))
        ui.write("內容雜湊：%s\n" % digest)
        ui.write("核准的 commit：%s\n" % request.sha)
        ui.write("核准者：%s\n" % signer)
        ui.write("金鑰：%s（%s）\n" % (key, key_note))

    summary()
    ui.write("\n接著顯示全部修改，共 %d 行。一次一頁，要翻到最後一頁才能簽章。\n" % len(lines))
    ui.write("按空白鍵開始；q 中止。")
    while True:
        first = ui.read_key()
        if first == " ":
            break
        if first in ("q", "Q", "\x03", "\x04", ""):
            ui.write("\n")
            raise Aborted("沒有看差異")
    ui.write("\n")
    page(lines, ui)
    ui.write("\n-- 全部 %d 行都顯示過了 --\n" % len(lines))

    summary()
    ui.write("\n簽章之前請確認：\n")
    ui.write("  1. %s 上除了 law-check 以外的檢查都通過了，審查意見都處理完了。之後再改，這次的簽章就作廢。\n" % request.platform)
    ui.write("  2. 上面的內容雜湊和 %s 上 law-check 報告的相同。\n" % request.platform)
    ui.write("  3. 你同意剛才看到的全部修改。\n")
    if ui.ask("同意並簽章請輸入 yes（其他輸入都是中止）：").strip().lower() != "yes":
        raise Aborted("沒有簽章")

    # 看差異要時間；這段時間裡 PR 有新的推送的話，簽的就不是最新的內容
    if remote_refs(repo, args.remote, request.ref).get(request.ref) != request.sha:
        raise law_check.NotEvaluated("你在看差異的時候，%s #%d 有新的推送。請重新執行，看新的內容" % (
            request.platform, request.number))

    ui.write("簽章中。用實體金鑰時請碰一下金鑰；用有密碼的金鑰時請輸入密碼。\n")
    signature = law_approve.sign_ssh(key, digest)
    target, _ = law_approve.write_approval(repo, record_path, record_id, signer, digest, request.sha, signature)
    destination = "%s/%s" % (record_path.rsplit("/", 1)[0], os.path.basename(target))
    message = "approve: %s @ %s" % (record_id, request.sha[:12])
    ui.write("已簽章，核准檔：%s\n" % target)

    manual = law_approve.next_steps("origin/" + request.branch,
                                    target, destination, record_id, request.sha)
    commit = approval_commit(repo, request.sha, target, destination, message)
    if commit is None:
        ui.write("分支上已經有一模一樣的核准檔，沒有東西要推送。\n")
        return EXIT_DONE
    passed, report = law_check.evaluate(repo, base, commit, args.manifest)
    if passed:
        ui.write("本機判決（加上核准檔之後）：通過\n")
    else:
        ui.write("本機判決（加上核准檔之後）：未通過。報告如下：\n")
        for line in report:
            ui.write("  %s\n" % sanitize(line))
        ui.write("推送之後 %s 上的 law-check 也會是未通過。\n" % request.platform)
    question = "把核准檔推送到 %s 的分支 %s 請輸入 yes：" % (args.remote, request.branch)
    if ui.ask(question).strip().lower() != "yes":
        ui.write("沒有推送。核准檔留在 %s。\n" % target)
        for line in manual:
            ui.write(line + "\n")
        return EXIT_DONE
    # 帶條件的推送：遠端的分支還停在簽過的那個 commit 才推。分支被移動過（即使是往回移）就失敗
    pushed = subprocess.run(["git", "-C", repo, "push", "--quiet",
                             "--force-with-lease=refs/heads/%s:%s" % (request.branch, request.sha), args.remote,
                             "%s:refs/heads/%s" % (commit, request.branch)], capture_output=True)
    if pushed.returncode != 0:
        ui.write("推送失敗：%s\n" % sanitize(pushed.stderr.decode("utf-8", "replace").strip()))
        ui.write("分支在簽章之後有新的推送時，內容可能已經不同：請重新執行，看新的內容。\n")
        ui.write("其他原因（例如沒有權限）時，核准檔留在 %s，可以手動推送：\n" % target)
        for line in manual:
            ui.write(line + "\n")
        return EXIT_NOT_EVALUATED
    ui.write("已推送 %s（%s）。%s 上的 law-check 會自動重跑。\n" % (commit[:12], message, request.platform))
    return EXIT_DONE


class Console(object):
    """真的終端機。測試用假的取代。"""

    def __init__(self):
        if os.name == "nt":
            os.system("")       # 讓 Windows 的主控台認得顏色的控制序列
        self.colour = True

    def write(self, value):
        sys.stdout.write(value)
        sys.stdout.flush()

    def size(self):
        return shutil.get_terminal_size((80, 24))

    def ask(self, prompt):
        try:
            return input(prompt)
        except EOFError:
            return ""

    def read_key(self):
        if os.name == "nt":
            import msvcrt
            key = msvcrt.getwch()
            if key in ("\x00", "\xe0"):     # 方向鍵、功能鍵：後面還有一個字元
                msvcrt.getwch()
                return "?"
            return key
        import termios
        import tty
        fd = sys.stdin.fileno()
        saved = termios.tcgetattr(fd)
        try:
            tty.setcbreak(fd)
            return os.read(fd, 1).decode("ascii", "replace")
        finally:
            termios.tcsetattr(fd, termios.TCSADRAIN, saved)


def parse(argv):
    parser = argparse.ArgumentParser(description="由 PR／MR 編號核准一次修法：同步、顯示差異、簽章、推上核准檔")
    parser.add_argument("number", type=int, help="GitHub 的 PR 編號，或 GitLab 的 MR 編號")
    parser.add_argument("--signer", help="核准者名稱，要和核准者清單裡的名稱相同（預設：git config law.signer）")
    parser.add_argument("--key", help="金鑰檔的路徑（預設：git config law.key）")
    parser.add_argument("--remote", default="origin", help="遠端的名稱（預設 origin）")
    parser.add_argument("--base-branch", help="合併的目標分支（預設：git config law.baseBranch、"
                        "遠端的預設分支或 main，依序取第一個有的）")
    parser.add_argument("--branch", help="修法的分支。只有工具自己找不出來時才需要")
    parser.add_argument("--repo", default=".", help="git 工作目錄（預設：目前目錄）")
    parser.add_argument("--manifest", default=law_check.DEFAULT_MANIFEST_PATH)
    parser.add_argument("--allow-unprotected-key", action="store_true",
                        help="接受沒有密碼保護的私鑰檔。只給測試用；核准修法不要用")
    return parser.parse_args(argv)


def main(argv=None):
    law_check.use_utf8_output()
    argv = sys.argv[1:] if argv is None else argv
    args = parse(argv)
    if not (sys.stdin.isatty() and sys.stdout.isatty()):
        print("無法核准：這支程式要在終端機裡由核准者本人操作，輸入與輸出不能轉向。"
              "Windows 上請用 PowerShell 或 Windows Terminal，不要用 Git Bash 的視窗", file=sys.stderr)
        return EXIT_NOT_EVALUATED
    try:
        result = run(args, Console())
    except law_check.NotEvaluated as error:
        print("\n無法核准：%s" % error, file=sys.stderr)
        return EXIT_NOT_EVALUATED
    except (Aborted, KeyboardInterrupt) as error:
        print("\n已中止：%s。沒有推送任何東西" % (error if str(error) else "按了 Ctrl+C"), file=sys.stderr)
        return EXIT_ABORTED
    if result == RESTART:
        print("核准工具更新了，用新的版本重新執行。")
        sys.stdout.flush()
        return subprocess.run([sys.executable, "-I", os.path.abspath(__file__)] + list(argv)).returncode
    return result


if __name__ == "__main__":
    sys.exit(main())
