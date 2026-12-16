#!/usr/bin/env python3
"""law_check.py — 修法檢查。

判斷 base 到 head 之間的修改有沒有動到律法；動到的話，是否附了合格的修法紀錄，
以及（清冊有要求時）是否有核准者對這次修改的內容簽章。
判決是確定性的：只用 git 讀取兩個 commit 的內容，不執行被檢查的那一方的任何程式。

用法：
    python3 law_check.py --base <commit> --head <commit> [--manifest law/manifest.txt]

律法清冊與核准者清單一律讀 base 上的版本。在 CI 上，這支程式本身也必須取自 base，或取自專案之外。

這支程式屬於 harness 的核心，不含任何專案專屬的設定；專案的設定全部寫在清冊裡。
它刻意維持單一檔案：CI 用 git show 從 base 把它抽出來執行，不能依賴旁邊的其他檔案。

結束代碼：0 通過；1 未通過；2 無法評估（例如 base 上沒有清冊、需要驗章卻沒有 ssh-keygen）。
無法評估不算通過。只使用 Python 標準函式庫；驗證 SSH 簽章時另外需要 OpenSSH 的 ssh-keygen。
"""
import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile

DEFAULT_MANIFEST_PATH = "law/manifest.txt"
CLASSES = {"ruling", "spec", "gate", "tradition", "baseline"}
EXIT_PASS, EXIT_FAIL, EXIT_NOT_EVALUATED = 0, 1, 2
APPROVAL_SUFFIX = ".approval.json"
SIGNATURE_NAMESPACE = "law-amendment"       # 簽章的用途標記，避免拿別處的簽章來充當
DIGEST_HEADER = b"law-amendment-v2\n"


class NotEvaluated(Exception):
    pass


def git(repo, *args, check=True):
    result = subprocess.run(["git", "-C", repo, *args], capture_output=True)
    if check and result.returncode != 0:
        raise NotEvaluated("git %s 失敗：%s" % (" ".join(args), result.stderr.decode("utf-8", "replace").strip()))
    return result


def show(repo, commit, path):
    """檔案在某個 commit 的內容；不存在時回傳 None。"""
    result = git(repo, "show", "%s:%s" % (commit, path), check=False)
    return result.stdout.decode("utf-8", "replace") if result.returncode == 0 else None


def glob_to_regex(pattern):
    if pattern.endswith("/"):
        pattern += "**"
    out, i = [], 0
    while i < len(pattern):
        if pattern.startswith("**/", i):
            out.append("(?:.*/)?")
            i += 3
        elif pattern.startswith("**", i):
            out.append(".*")
            i += 2
        elif pattern[i] == "*":
            out.append("[^/]*")
            i += 1
        else:
            out.append(re.escape(pattern[i]))
            i += 1
    return re.compile("^" + "".join(out) + "$")


class Manifest:
    def __init__(self, text):
        self.rules = []                 # (樣式, regex, 類別)，依出現順序
        self.decision_log = None
        self.amendments_dir = None
        self.allowed_with_amendment = []
        self.approval_schemes = []      # 接受哪些簽章方案；空的代表不要求核准簽章
        self.approvers = {}             # 方案 -> 核准者清單在 repo 裡的路徑
        self.approvals_required = 1
        self.coverage = None            # 問題側涵蓋清單在 repo 裡的路徑；None 代表不檢查
        self.build_ruling = False       # 建構 PR 是否要宣告依據的裁決
        for number, raw in enumerate(text.splitlines(), 1):
            line = raw.strip()
            if not line or line.startswith("#"):
                continue
            parts = line.split()
            if len(parts) != 2:
                raise NotEvaluated("清冊第 %d 行格式錯誤：%s" % (number, raw))
            key, value = parts
            if key == "@decision-log":
                self.decision_log = value
            elif key == "@amendments":
                self.amendments_dir = value if value.endswith("/") else value + "/"
            elif key == "@allowed-with-amendment":
                self.allowed_with_amendment.append(glob_to_regex(value))
            elif key == "@approval-schemes":
                self.approval_schemes = [scheme for scheme in value.split(",") if scheme]
            elif key.startswith("@approvers-") and len(key) > len("@approvers-"):
                self.approvers[key[len("@approvers-"):]] = value
            elif key == "@approvals-required":
                if not value.isdigit() or int(value) < 1:
                    raise NotEvaluated("清冊第 %d 行：@approvals-required 必須是正整數" % number)
                self.approvals_required = int(value)
            elif key == "@coverage":
                self.coverage = value
            elif key == "@build-ruling":
                if value != "required":
                    raise NotEvaluated("清冊第 %d 行：@build-ruling 只接受 required" % number)
                self.build_ruling = True
            elif key.startswith("@"):
                raise NotEvaluated("清冊第 %d 行有不認得的指示：%s" % (number, key))
            elif value not in CLASSES:
                raise NotEvaluated("清冊第 %d 行有不認得的類別：%s" % (number, value))
            else:
                self.rules.append((key, glob_to_regex(key), value))
        if not self.rules:
            raise NotEvaluated("清冊沒有列出任何律法路徑")
        if not self.amendments_dir:
            raise NotEvaluated("清冊沒有 @amendments 指示")
        if self.build_ruling and not self.decision_log:
            raise NotEvaluated("清冊有 @build-ruling，卻沒有 @decision-log 指出決策紀錄")
        for scheme in self.approval_schemes:
            if scheme not in VERIFIERS:
                raise NotEvaluated("清冊要求的簽章方案 %s 這個版本不支援" % scheme)
            if scheme not in self.approvers:
                raise NotEvaluated("清冊接受 %s 簽章，卻沒有 @approvers-%s 指出核准者清單" % (scheme, scheme))

    def classify(self, path):
        found = None
        for _, regex, law_class in self.rules:
            if regex.match(path):
                found = law_class
        return found

    def allowed_alongside(self, path):
        return any(regex.match(path) for regex in self.allowed_with_amendment)


COVERAGE_STATUSES = {"legislated", "grandfathered"}


class Coverage:
    """問題側涵蓋清單：哪些程式路徑是問題側，各自已立法或暫准。

    格式（# 開頭是註解）：
        @problem-side <路徑樣式>                 問題側的範圍，可以有多行
        <路徑樣式>  legislated     <規格>         已立法：規格（目錄或檔案）必須存在於 base
        <路徑樣式>  grandfathered  <說明>         未立法但暫准：照常通過，報告列為提醒
    路徑樣式的寫法與律法清冊相同；一個路徑符合多行時以最後一行為準。
    問題側裡新增或修改的檔案，若不符合任何一行，判為未通過：要先立法，或以修法把它列進清單。
    """

    def __init__(self, text):
        self.roots = []
        self.entries = []               # (樣式, regex, 狀態, 規格目錄或說明)
        for number, raw in enumerate(text.splitlines(), 1):
            line = raw.strip()
            if not line or line.startswith("#"):
                continue
            if line.startswith("@"):
                parts = line.split()
                if len(parts) != 2 or parts[0] != "@problem-side":
                    raise NotEvaluated("涵蓋清單第 %d 行有不認得的指示：%s" % (number, raw))
                self.roots.append(glob_to_regex(parts[1]))
                continue
            parts = line.split(None, 2)
            if len(parts) != 3 or parts[1] not in COVERAGE_STATUSES:
                raise NotEvaluated("涵蓋清單第 %d 行格式錯誤（應為：路徑樣式 legislated|grandfathered 規格目錄或說明）：%s"
                                   % (number, raw))
            self.entries.append((parts[0], glob_to_regex(parts[0]), parts[1], parts[2].strip()))
        if not self.roots:
            raise NotEvaluated("涵蓋清單沒有 @problem-side 指示，無從判斷哪些是問題側")

    def is_problem_side(self, path):
        return any(regex.match(path) for regex in self.roots)

    def lookup(self, path):
        found = None
        for entry in self.entries:
            if entry[1].match(path):
                found = entry
        return found


def judge_coverage(repo, base, start, head, coverage_path):
    """回傳 (檢查項目清單, 提醒清單)。檢查項目是 (名稱, 是否成立, 說明)；提醒是 (說明, 路徑)。

    清單讀 base 上的版本：PR 不能在同一個 PR 裡替自己的新範圍開門。
    只看新增與修改的檔案；刪除程式不擋。
    """
    text = show(repo, base, coverage_path)
    if text is None:
        raise NotEvaluated("清冊指定了涵蓋清單 %s，但 base（%s）上沒有這個檔案" % (coverage_path, base[:12]))
    coverage = Coverage(text)
    outside, missing_specs, reminders = [], [], []
    for status, path in changed_files(repo, start, head):
        if status == "D" or not coverage.is_problem_side(path):
            continue
        entry = coverage.lookup(path)
        if entry is None:
            outside.append(path)
        elif entry[2] == "grandfathered":
            reminders.append((entry[3], path))
        else:
            spec = entry[3].rstrip("/")
            # 規格可以是目錄（aggregate 的規格），也可以是檔案（D-061：跨 aggregate 的共用層契約）
            if not git(repo, "ls-tree", base, "--", spec).stdout.strip():
                missing_specs.append("%s（%s）" % (path, entry[3]))
    checks = [("問題側的修改都在涵蓋清單內", not outside,
               "不在清單內：%s。這是未立法的新範圍：先立法，或以修法把它列進 %s" % ("、".join(outside), coverage_path)),
              ("已立法範圍指向的規格存在", not missing_specs, "base 上沒有：" + "、".join(missing_specs))]
    return checks, reminders


RULING_ID = re.compile(r"(?<![A-Za-z0-9-])D-\d+(?![A-Za-z0-9])")
RULING_NONE = re.compile(r"(?im)^Ruling:[ \t]*none\b(.*)$")
RULING_IN_EFFECT = "accepted"


def decision_status(log_text, decision):
    """決策紀錄裡某個裁決的狀態。找不到裁決回傳 None；有裁決但讀不到狀態回傳空字串。

    裁決是一個標題（#、## …）開頭含編號的段落，到下一個同層或更高層的標題為止。
    狀態是段落裡「Status」標題之後第一個非空行開頭、用反引號括起來的那個字。
    """
    heading = re.search(r"(?m)^(#+)[ \t]*%s\b.*$" % re.escape(decision), log_text)
    if heading is None:
        return None
    rest = log_text[heading.end():]
    following = re.search(r"(?m)^#{1,%d}[ \t]" % len(heading.group(1)), rest)
    section = rest[:following.start()] if following else rest
    status = re.search(r"(?m)^#+[ \t]*Status[ \t]*$\s*^`([^`\n]+)`", section)
    return status.group(1).strip() if status else ""


def judge_build_ruling(repo, base, start, head, decision_log_path):
    """建構 PR 依據的裁決。回傳 (檢查項目清單, 提醒清單)；提醒是 (標題, 內容)。

    宣告寫在提交訊息：標題裡的 D-<編號> 都算；沒有裁決可指時，訊息裡寫一行「Ruling: none — 理由」。
    以 PR 為單位：範圍內所有非 merge 提交的宣告合起來看。
    決策紀錄讀 base 上的版本：修法還沒合併時，它新增的裁決不在 base，依據它的建構就過不了。
    """
    log_text = show(repo, base, decision_log_path)
    if log_text is None:
        raise NotEvaluated("base（%s）上沒有 %s" % (base[:12], decision_log_path))
    # 只有長得像本專案裁決編號的才算宣告：位數要與決策紀錄裡的編號相同。
    # 標題裡常有別的代號（例如批次「D-1」），位數不同就不是裁決。
    widths = {len(known) for known in re.findall(r"(?m)^#+[ \t]*(D-\d+)\b", log_text)}
    out = git(repo, "log", "--no-merges", "--format=%H%x00%s%x00%B%x1e", "%s..%s" % (start, head))
    decisions, nones, problems = [], [], []
    for entry in out.stdout.decode("utf-8", "replace").split("\x1e"):
        entry = entry.strip("\n")
        if not entry:
            continue
        sha, subject, body = entry.split("\x00", 2)
        for decision in RULING_ID.findall(subject):
            if len(decision) in widths and decision not in decisions:
                decisions.append(decision)
        for match in RULING_NONE.finditer(body):
            reason = match.group(1).strip().lstrip("—–-:：").strip()
            if reason:
                nones.append((sha, reason))
            else:
                problems.append("%s 的 Ruling: none 沒有寫理由" % sha[:12])
    declared = bool(decisions or nones)
    if not declared and not problems:
        problems.append("範圍內的提交都沒有宣告。在提交的標題寫出依據的裁決（D-<編號>）；"
                        "沒有裁決可指時，在提交訊息寫一行「Ruling: none — 理由」")
    checks = [("建構宣告了依據的裁決", declared and not problems, "；".join(problems))]

    not_in_effect = []
    for decision in decisions:
        status = decision_status(log_text, decision)
        if status is None:
            not_in_effect.append("%s 不在 base 的 %s（依據的修法還沒合併？）" % (decision, decision_log_path))
        elif status == "":
            not_in_effect.append("%s 讀不到狀態" % decision)
        elif status != RULING_IN_EFFECT:
            not_in_effect.append("%s 的狀態是 %s" % (decision, status))
    checks.append(("宣告的裁決已在 base 生效", not not_in_effect, "；".join(not_in_effect)))
    notices = [("沒有對應裁決的建構", "%s：%s" % (sha[:12], reason)) for sha, reason in nones]
    return checks, notices


def changed_files(repo, start, head):
    """[(狀態, 路徑)]，狀態是 A / M / D。更名視為刪除加新增。"""
    out = git(repo, "diff", "--name-status", "--no-renames", "-z", start, head).stdout.decode("utf-8", "replace")
    fields = [f for f in out.split("\0") if f]
    return [(fields[i][0], fields[i + 1]) for i in range(0, len(fields) - 1, 2)]


def line_counts(repo, start, head, path):
    """(新增行數, 刪除行數)；二進位檔回傳 None。"""
    out = git(repo, "diff", "--numstat", "--no-renames", start, head, "--", path).stdout.decode("utf-8", "replace")
    if not out.strip():
        return (0, 0)
    added, deleted = out.split("\t")[:2]
    if added == "-" or deleted == "-":
        return None
    return (int(added), int(deleted))


def blob(repo, commit, path):
    """檔案在某個 commit 的原始內容（bytes）；不存在時回傳 None。"""
    result = git(repo, "cat-file", "blob", "%s:%s" % (commit, path), check=False)
    return result.stdout if result.returncode == 0 else None


def file_mode(repo, commit, path):
    """檔案在某個 commit 的 git 模式，例如 100644、100755（可執行）、120000（符號連結）。"""
    out = git(repo, "ls-tree", commit, "--", path).stdout.decode("utf-8", "replace")
    return out.split(None, 1)[0] if out.strip() else "missing"


def amendment_digest(repo, head, record_path, law_paths):
    """這次修法的內容雜湊：修法紀錄本身，加上每個被改動的律法檔案在 head 的內容。

    核准者簽的就是這個值。簽完之後，紀錄或任何一個律法檔案再改一個字，值就不同，簽章失效。
    核准檔本身不算在內，所以加上核准檔不會改變這個值。
    """
    digest = hashlib.sha256(DIGEST_HEADER)
    for path in sorted(set(law_paths) | {record_path}):
        content = blob(repo, head, path)
        if content is None:
            state = "deleted"
        else:
            # 模式也算在內：一般檔案、可執行檔、符號連結的內容可以相同，意義卻不同
            state = "%s %s" % (file_mode(repo, head, path), hashlib.sha256(content).hexdigest())
        digest.update(("%s\t%s\n" % (path, state)).encode("utf-8"))
    return "sha256:" + digest.hexdigest()


def signed_message(digest):
    return (digest + "\n").encode("ascii")


def verify_ssh(approvers_text, signer, message, signature):
    """用 OpenSSH 驗證簽章。回傳 (是否有效, 說明)。核准者清單是 allowed_signers 格式。"""
    with tempfile.TemporaryDirectory() as tmp:
        allowed = os.path.join(tmp, "allowed_signers")
        sig = os.path.join(tmp, "message.sig")
        # newline="\n"：不讓 Windows 把換行改成 CRLF
        with open(allowed, "w", encoding="utf-8", newline="\n") as f:
            f.write(approvers_text.replace("\r\n", "\n"))
        with open(sig, "w", encoding="utf-8", newline="\n") as f:
            signature = signature.replace("\r\n", "\n")
            f.write(signature if signature.endswith("\n") else signature + "\n")
        try:
            result = subprocess.run(
                ["ssh-keygen", "-Y", "verify", "-f", allowed, "-I", signer, "-n", SIGNATURE_NAMESPACE, "-s", sig],
                input=message, capture_output=True, timeout=30)
        except FileNotFoundError:
            raise NotEvaluated("需要驗證 SSH 簽章，但找不到 ssh-keygen")
        except subprocess.TimeoutExpired:
            raise NotEvaluated("ssh-keygen 驗章逾時")
    if result.returncode == 0:
        return True, ""
    detail = (result.stderr or result.stdout).decode("utf-8", "replace").strip().splitlines()
    return False, detail[-1] if detail else "ssh-keygen 回報驗章失敗"


# 簽章方案 -> 驗證函式。新增方案（OpenPGP、X.509）時在這裡登記。
VERIFIERS = {"ssh": verify_ssh}


COMMIT_PATTERN = re.compile(r"^[0-9a-f]{40}(?:[0-9a-f]{24})?$")


# 夾帶建構的修法，提交標題的開頭（D-184）
LAW_AND_BUILD_PREFIX = "law+build: "


def carries_build(repo, commit, record_path):
    """修法紀錄有沒有宣告夾帶建構（D-184）。

    回傳 (是否宣告, 宣告的內容)。宣告寫在紀錄的 carries_build 欄位；有這個欄位就算宣告，
    內容是不是非空的字串由判決另外檢查。紀錄讀不到或不是 JSON 物件時算沒有宣告。
    """
    try:
        parsed = json.loads(show(repo, commit, record_path) or "")
    except ValueError:
        return False, None
    if not isinstance(parsed, dict) or "carries_build" not in parsed:
        return False, None
    return True, parsed["carries_build"]


def amendment_content(repo, manifest, base, commit):
    """一個 commit 相對於 base 的修法內容：(新增的修法紀錄清單, 簽章涵蓋的路徑清單)。

    簽章涵蓋需要修法的律法路徑；紀錄宣告夾帶建構（D-184）時，再加上夾帶的程式。
    分類規則和 evaluate 相同：核准檔不算；只刪除行的基線修改免修法；允許和修法放在一起的文件不算。
    核准工具與 reviewed_commit 的驗證都用這個函式，三者對「修法內容」的認定一致。
    """
    start = git(repo, "merge-base", base, commit).stdout.decode().strip()
    records, law_paths, program = [], [], []
    for status, path in changed_files(repo, start, commit):
        if path.startswith(manifest.amendments_dir) and path.endswith(APPROVAL_SUFFIX):
            continue
        if path.startswith(manifest.amendments_dir) and path.endswith(".json"):
            if status == "A":
                records.append(path)
            continue
        law_class = manifest.classify(path)
        if law_class is None:
            if not manifest.allowed_alongside(path):
                program.append(path)
            continue
        counts = line_counts(repo, start, commit, path)
        if law_class == "baseline" and status == "M" and counts is not None and counts[0] == 0:
            continue
        law_paths.append(path)
    if len(records) == 1 and carries_build(repo, commit, records[0])[0]:
        law_paths += program
    return records, sorted(law_paths)


def reviewed_commit_problem(repo, manifest, base, head, reviewed, digest, record_path):
    """核准檔的 reviewed_commit 有問題時回傳說明，沒問題回傳 None。

    reviewed_commit 是核准者檢查與簽章時，修法分支最新的 commit。它不在簽章裡，
    簽章只綁內容；但這裡驗證它確實存在、在這次修改的歷史裡，而且它的內容就是簽章簽的那一份。
    所以這個欄位被改掉的話，只能改成另一個內容完全相同的 commit，不能用來偽造「看過什麼」。
    """
    if reviewed is None:
        return "沒有 reviewed_commit（核准者檢查的是哪個 commit）。請用核准工具 0.3.0 以上重新核准"
    if not isinstance(reviewed, str) or not COMMIT_PATTERN.match(reviewed):
        return "reviewed_commit 必須是完整的 commit id（40 或 64 個小寫十六進位字元），實際是 %r" % (reviewed,)
    # squash 與 rebase 合併會產生新的 commit，被核准的 commit 不會進入目標分支的歷史，
    # 合併後的檢查因此失敗。修法 PR 一律用 merge commit 合併（APPROVING.md 第五節）。
    hint = "。若這是合併後的檢查，修法 PR 可能是用 squash 或 rebase 合併的；修法 PR 必須用 merge commit 合併"
    kind = git(repo, "cat-file", "-t", reviewed, check=False)
    if kind.returncode != 0:
        return "reviewed_commit %s 不存在%s" % (reviewed[:12], hint)
    if kind.stdout.decode().strip() != "commit":
        # 不能用 ^{commit}：它會把 tag 解開成 commit，tag 的 id 就能冒充 commit 的 id
        return "reviewed_commit %s 不是 commit（是 %s）" % (reviewed[:12], kind.stdout.decode().strip())
    if git(repo, "merge-base", "--is-ancestor", reviewed, head, check=False).returncode != 0:
        return "reviewed_commit %s 不在這次修改的歷史裡%s" % (reviewed[:12], hint)
    # 律法檔案的範圍要在 reviewed_commit 上重算，不能沿用 head 的：
    # 否則一個多改了某個律法檔（後來又還原）的較早 commit，也會被當成「內容相同」
    records, law_paths = amendment_content(repo, manifest, base, reviewed)
    if records != [record_path] or amendment_digest(repo, reviewed, record_path, law_paths) != digest:
        return "reviewed_commit %s 的內容不是簽章簽的那一份" % reviewed[:12]
    return None


def check_approvals(repo, base, head, manifest, record_id, digest, approval_paths, record_path=None):
    """回傳 (有效的核准者集合, 無效核准的說明清單)。核准者清單讀 base 上的版本。"""
    valid, problems = set(), []
    message = signed_message(digest)
    for path in approval_paths:
        try:
            approval = json.loads(show(repo, head, path) or "")
        except ValueError:
            approval = None
        if not isinstance(approval, dict):
            problems.append("%s：不是 JSON 物件" % path)
            continue
        scheme, signer, signature = approval.get("scheme"), approval.get("signer"), approval.get("signature")
        if approval.get("amendment") != record_id:
            problems.append("%s：核准的是另一筆修法（%r）" % (path, approval.get("amendment")))
        elif scheme not in manifest.approval_schemes:
            problems.append("%s：清冊不接受 %r 這種簽章" % (path, scheme))
        elif not isinstance(signer, str) or not re.match(r"^[A-Za-z0-9._@+-]+$", signer):
            problems.append("%s：signer 欄位不合格" % path)
        elif not isinstance(signature, str) or not signature.strip():
            problems.append("%s：沒有 signature" % path)
        elif approval.get("digest") != digest:
            problems.append("%s：簽的是另一份內容（核准之後律法或紀錄被改過）" % path)
        else:
            approvers_text = show(repo, base, manifest.approvers[scheme])
            if approvers_text is None:
                raise NotEvaluated("base 上沒有核准者清單 %s" % manifest.approvers[scheme])
            ok, detail = VERIFIERS[scheme](approvers_text, signer, message, signature)
            reviewed = reviewed_commit_problem(repo, manifest, base, head, approval.get("reviewed_commit"),
                                               digest, record_path) if ok else None
            if not ok:
                problems.append("%s：簽章無效（%s）" % (path, detail))
            elif reviewed:
                problems.append("%s：%s" % (path, reviewed))
            else:
                valid.add((scheme, signer))
    return valid, problems


def evaluate(repo, base, head, manifest_path=DEFAULT_MANIFEST_PATH):
    """回傳 (是否通過, 報告行的清單)。"""
    passed, report, _ = evaluate_with_reminders(repo, base, head, manifest_path)
    return passed, report


def evaluate_with_reminders(repo, base, head, manifest_path=DEFAULT_MANIFEST_PATH):
    """回傳 (是否通過, 報告行的清單, 未立法範圍的提醒清單 [(說明, 路徑)])。"""
    passed, report, reminders, _ = evaluate_details(repo, base, head, manifest_path)
    return passed, report, reminders


def evaluate_details(repo, base, head, manifest_path=DEFAULT_MANIFEST_PATH):
    """回傳 (是否通過, 報告行的清單, 未立法範圍的提醒清單 [(說明, 路徑)], 其他提醒 [(標題, 內容)])。"""
    report = []
    manifest_text = show(repo, base, manifest_path)
    if manifest_text is None:
        raise NotEvaluated("base（%s）上沒有 %s" % (base, manifest_path))
    manifest = Manifest(manifest_text)
    start = git(repo, "merge-base", base, head).stdout.decode().strip()
    head_sha = git(repo, "rev-parse", head).stdout.decode().strip()

    needs_amendment = []    # (路徑, 類別, 說明)
    exempt = []             # 只縮短的基線
    records = []            # 修法紀錄檔 (狀態, 路徑)
    approvals = []          # 核准檔 (狀態, 路徑)
    alongside = []          # 非律法、但允許和修法放在一起
    program = []            # 非律法的其他修改
    modified_specs = []     # 修改到的既有規格檔（D-184：夾帶建構的前提）

    for status, path in changed_files(repo, start, head):
        if path.startswith(manifest.amendments_dir) and path.endswith(APPROVAL_SUFFIX):
            approvals.append((status, path))
            continue
        if path.startswith(manifest.amendments_dir) and path.endswith(".json"):
            records.append((status, path))
            continue
        law_class = manifest.classify(path)
        if law_class is None:
            (alongside if manifest.allowed_alongside(path) else program).append(path)
            continue
        counts = line_counts(repo, start, head, path)
        if law_class == "baseline" and status == "M" and counts is not None and counts[0] == 0:
            exempt.append(path)
            continue
        if law_class == "spec" and status == "M":
            modified_specs.append(path)
        note = ""
        if law_class == "baseline":
            note = "刪除整個檔案" if status == "D" else "新增或改寫了行"
        elif law_class == "ruling" and status != "A" and (counts is None or counts[1] > 0):
            note = "刪除或改寫了既有內容，核准時請特別檢視"
        needs_amendment.append((path, law_class, note))

    report.append("比較範圍：%s..%s（清冊取自 %s）" % (start[:12], head_sha[:12], base[:12]))
    report.append("")

    coverage_checks, reminders = [], []
    if manifest.coverage:
        coverage_checks, reminders = judge_coverage(repo, base, start, head_sha, manifest.coverage)
    if reminders:
        report.append("未立法範圍的修改（提醒：這些範圍沒有可執行的律法，閘門只擋得住測試寫到的部分）：")
        for label, path in reminders:
            report.append("  - [%s] %s" % (label, path))
        report.append("")
    if exempt:
        report.append("免修法的基線修改（只刪除行）：")
        report.extend("  - %s" % p for p in exempt)
    changed_records = [p for s, p in records if s != "A"]

    if not needs_amendment and not records and not approvals:
        report.append("分類：建構 PR（沒有需要修法紀錄的律法修改）")
        build_checks, notices = list(coverage_checks), []
        if manifest.build_ruling and program:
            # 只改文件、只縮短基線的 PR 沒有程式修改，不需要宣告
            ruling_checks, notices = judge_build_ruling(repo, base, start, head_sha, manifest.decision_log)
            build_checks += ruling_checks
        if notices:
            report.append("沒有對應裁決的建構（提醒：這些修改沒有裁決可以對照，合併前請確認）：")
            report.extend("  - %s" % content for _, content in notices)
        failed = [(name, detail) for name, ok, detail in build_checks if not ok]
        if build_checks:
            report.append("")
            report.append("檢查項目：")
            for name, ok, detail in build_checks:
                report.append("  [%s] %s%s" % ("通過" if ok else "未通過", name, "" if ok else "　— " + detail))
            report.append("")
        report.append("結果：%s" % ("未通過" if failed else "通過"))
        return not failed, report, reminders, notices

    report.append("分類：修法 PR")
    if needs_amendment:
        report.append("需要修法紀錄的律法修改：")
        for path, law_class, note in needs_amendment:
            report.append("  - [%s] %s%s" % (law_class, path, "　← " + note if note else ""))

    checks = list(coverage_checks)     # (名稱, 是否成立, 說明)

    added_records = [p for s, p in records if s == "A"]
    changed_records += [p for st, p in approvals if st != "A"]
    checks.append(("既有的修法紀錄與核准檔沒有被修改或刪除", not changed_records, "、".join(changed_records)))
    one_record = len(added_records) == 1
    checks.append(("有且只有一筆新增的修法紀錄", one_record,
                   "找到 %d 筆：%s" % (len(added_records), "、".join(added_records) or "無")))

    record = None
    if one_record:
        path = added_records[0]
        try:
            parsed = json.loads(show(repo, head, path) or "")
        except ValueError as error:
            checks.append(("修法紀錄是合法的 JSON", False, str(error)))
        else:
            # null、陣列、字串、數字都是合法的 JSON，但都不是一筆紀錄
            if isinstance(parsed, dict):
                record = parsed
            else:
                checks.append(("修法紀錄是 JSON 物件", False, "實際是 %s" % type(parsed).__name__))

    if record is not None:
        path = added_records[0]
        stem = path[len(manifest.amendments_dir):-len(".json")]
        checks.append(("紀錄的 id 與檔名一致", record.get("id") == stem,
                       "id=%r，檔名=%r" % (record.get("id"), stem)))
        reason = record.get("reason")
        checks.append(("紀錄有理由（reason）", isinstance(reason, str) and bool(reason.strip()), ""))

        paths = record.get("paths")
        paths_ok = isinstance(paths, list) and bool(paths) and all(isinstance(p, str) and p for p in paths)
        checks.append(("紀錄列出涵蓋的路徑（paths）", paths_ok, ""))
        if paths_ok:
            regexes = [glob_to_regex(p) for p in paths]
            outside = [p for p, _, _ in needs_amendment if not any(r.match(p) for r in regexes)]
            checks.append(("改動的律法路徑都在紀錄的範圍內", not outside, "超出範圍：" + "、".join(outside)))

        decision = record.get("decision")
        if decision == "none":
            checks.append(("紀錄指向的裁決存在", True, "decision 為 none"))
        elif not isinstance(decision, str) or not re.match(r"^D-\d+$", decision):
            checks.append(("紀錄指向的裁決存在", False, "decision 必須是 D-<編號> 或 none，實際是 %r" % (decision,)))
        elif not manifest.decision_log:
            checks.append(("紀錄指向的裁決存在", False, "清冊沒有 @decision-log 指示"))
        else:
            log = show(repo, head, manifest.decision_log) or ""
            exists = re.search(r"(?m)^#+\s*%s\b" % re.escape(decision), log) is not None
            checks.append(("紀錄指向的裁決存在", exists, "%s 在 %s" % (decision, manifest.decision_log)))

    declared, build_reason = (carries_build(repo, head, added_records[0]) if one_record and record is not None
                              else (False, None))
    if not declared:
        checks.append(("修法 PR 沒有夾帶律法與文件以外的修改（P4）", not program, "夾帶：" + "、".join(program)))
    else:
        # D-184：修改既有的規格時，修法 PR 可以夾帶這次的建構；夾帶的程式也算進內容雜湊
        report.append("夾帶的建構（D-184，算進內容雜湊）：")
        report.extend("  - %s" % p for p in program or ["（沒有）"])
        checks.append(("夾帶建構的理由（carries_build）", isinstance(build_reason, str) and bool(build_reason.strip()),
                       "carries_build 必須是非空的字串"))
        checks.append(("夾帶建構時修改了既有的規格（D-184）", bool(modified_specs),
                       "這次沒有修改任何已經存在的規格檔；新增的規格照修法、建構、修法三張 PR 的順序"))
        # 標題要看得出這是律法加建構，並寫出依據的裁決（D-184 第 3 點）
        decision = record.get("decision")
        subjects = git(repo, "log", "--no-merges", "--format=%s", "%s..%s" % (start, head)).stdout.decode(
            "utf-8", "replace").splitlines()
        titled = isinstance(decision, str) and re.match(r"^D-\d+$", decision) is not None and any(
            subject.startswith(LAW_AND_BUILD_PREFIX) and re.search(r"\b%s\b" % re.escape(decision), subject)
            for subject in subjects)
        checks.append(("夾帶建構的提交標題以「%s」開頭並寫出裁決（D-184）" % LAW_AND_BUILD_PREFIX.strip(), titled,
                       "要有一個標題像「%s%s …」的提交；夾帶建構不能用 decision: none"
                       % (LAW_AND_BUILD_PREFIX, decision if isinstance(decision, str) else "D-<編號>")))

    # 核准簽章。內容雜湊只在紀錄本身合格時才有意義。
    digest = None
    record_id = record.get("id") if record is not None else None
    if record is not None and isinstance(record_id, str):
        signed = [p for p, _, _ in needs_amendment] + (program if declared else [])
        digest = amendment_digest(repo, head_sha, added_records[0], signed)
    added_approvals = [p for st, p in approvals if st == "A"]
    prefix = added_records[0][:-len(".json")] if one_record else None
    stray = [p for p in added_approvals if prefix is None or not p.startswith(prefix + ".")]
    checks.append(("核准檔都對應到這次新增的修法紀錄", not stray, "、".join(stray)))

    not_evaluated = []
    if not manifest.approval_schemes:
        not_evaluated.append("核准簽章。清冊沒有設定 @approval-schemes，所以修法紀錄不代表有人核准。")
    elif digest is None:
        checks.append(("有 %d 個有效的核准簽章" % manifest.approvals_required, False, "修法紀錄不合格，無從核對"))
    else:
        mine = [p for p in added_approvals if p not in stray]
        valid, problems = check_approvals(repo, base, head_sha, manifest, record_id, digest, mine,
                                          added_records[0])
        detail = "有效 %d 個" % len(valid)
        if problems:
            detail += "；" + "；".join(problems)
        if not mine:
            detail += "；還沒有核准檔。核准者請對下面的內容雜湊簽章"
        checks.append(("有 %d 個有效的核准簽章" % manifest.approvals_required,
                       len(valid) >= manifest.approvals_required, detail))
        if valid:
            report.append("核准者：" + "、".join("%s（%s）" % (signer, scheme) for scheme, signer in sorted(valid)))
    if digest is not None:
        report.append("內容雜湊：%s" % digest)

    report.append("")
    report.append("檢查項目：")
    for name, ok, detail in checks:
        report.append("  [%s] %s%s" % ("通過" if ok else "未通過", name, "" if ok or not detail else "　— " + detail))
    report.append("")
    if not_evaluated:
        report.append("沒有評估的項目（%d）：" % len(not_evaluated))
        report.extend("  - %s" % item for item in not_evaluated)
        report.append("")
    passed = all(ok for _, ok, _ in checks)
    report.append("結果：%s" % ("未通過" if not passed else "通過（結構檢查）" if not_evaluated else "通過"))
    return passed, report, reminders, []


def use_utf8_output():
    """輸出一律用 UTF-8。Windows 的主控台與 CI 預設不是 UTF-8，中文訊息會讓 print 直接出錯。

    用 python -I 執行時環境變數不生效，所以要在程式裡設定。
    """
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")


def main(argv=None):
    use_utf8_output()
    parser = argparse.ArgumentParser(description="修法檢查")
    parser.add_argument("--base", required=True, help="合併的目標 commit；清冊讀這個 commit 上的版本")
    parser.add_argument("--head", required=True, help="要檢查的 commit")
    parser.add_argument("--repo", default=".", help="git 工作目錄（預設：目前目錄）")
    parser.add_argument("--manifest", default=DEFAULT_MANIFEST_PATH,
                        help="律法清冊在 repo 裡的路徑（預設：%s）" % DEFAULT_MANIFEST_PATH)
    args = parser.parse_args(argv)
    try:
        passed, report, reminders, notices = evaluate_details(args.repo, args.base, args.head, args.manifest)
    except NotEvaluated as error:
        print("修法檢查：無法評估 — %s" % error)
        print("無法評估不算通過。")
        return EXIT_NOT_EVALUATED
    print("修法檢查")
    print("\n".join(report))
    if os.environ.get("GITHUB_ACTIONS") == "true":
        # 讓提醒出現在 PR 的檢查結果頁，不必打開記錄才看得到
        for label, path in reminders:
            print("::warning title=未立法範圍::%s：%s" % (label, path))
        for title, content in notices:
            print("::warning title=%s::%s" % (title, content))
    return EXIT_PASS if passed else EXIT_FAIL


if __name__ == "__main__":
    sys.exit(main())
