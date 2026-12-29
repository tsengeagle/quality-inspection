#!/usr/bin/env python3
"""law_approve.py — 核准一次修法：對它的內容雜湊簽章，產生核准檔。

由核准者本人在自己的電腦上執行。簽章用的私鑰不會離開那台電腦（或實體金鑰）。

**一定要從受信任的版本執行，不要簽出修法的分支再執行。** 修法可以改到這支程式；
被改過的版本可以顯示一個雜湊，卻讓金鑰簽另一個。所以做法是：工作目錄停在合併目標（例如 main、dev），
用 --head 指定要核准的分支。程式只用 git 讀那個分支的內容，不執行其中任何檔案。
工作目錄停在修法的分支上時，程式會拒絕執行。

用法（SSH 簽章）：
    git switch main && git pull && git fetch origin
    python3 -I harness-core/law_approve.py --head origin/<修法的分支> --signer <核准者名稱> --key <金鑰把手檔>

平常用 law_sign.py：給它 PR／MR 編號，它做完同步、顯示差異、簽章、推上核准檔，簽章這一步用的是這支程式。

--key 可以是三種：實體金鑰或平台驗證器的把手檔（sk- 類型）、有密碼保護的私鑰檔、公鑰檔（由 ssh-agent 簽章）。
沒有密碼保護的私鑰檔會被拒絕：同一台電腦上的任何程式都能拿它簽章。

流程：
    1. 找出 --head 相對於 --base 的那一筆新增的修法紀錄。
    2. 列出這次修法改了哪些律法檔案，以及內容雜湊。請先看過這些修改再簽。
    3. 呼叫 ssh-keygen 簽章。使用實體金鑰時，這一步要碰一下金鑰。
    4. 把核准檔寫到 .git/law-approvals/，並印出把它放進修法分支的指令。

簽的是 --head 那個 commit 的內容。簽完之後律法檔案或修法紀錄再改，簽章就失效，要重簽。
"""
import argparse
import base64
import importlib.util
import json
import os
import re
import struct
import subprocess
import sys
import tempfile

# 不在工具目錄留下 Python 的快取檔：這個目錄要保持和 git 裡的內容完全相同
sys.dont_write_bytecode = True

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("law_check", os.path.join(HERE, "law_check.py"))
law_check = importlib.util.module_from_spec(spec)
spec.loader.exec_module(law_check)


def find_amendment(repo, base, head, manifest_path):
    """回傳 (修法紀錄的路徑, id, 需要修法的律法路徑, 內容雜湊)。"""
    text = law_check.show(repo, base, manifest_path)
    if text is None:
        raise law_check.NotEvaluated("base（%s）上沒有 %s" % (base, manifest_path))
    manifest = law_check.Manifest(text)
    # 和判決程式用同一個函式認定修法內容
    records, law_paths = law_check.amendment_content(repo, manifest, base, head)
    if len(records) != 1:
        raise law_check.NotEvaluated("要有且只有一筆新增的修法紀錄，找到 %d 筆" % len(records))
    record_id = records[0][len(manifest.amendments_dir):-len(".json")]
    digest = law_check.amendment_digest(repo, head, records[0], law_paths)
    return records[0], record_id, law_paths, digest


def tool_dir_in_repo(repo):
    """這支程式所在的目錄在 repo 裡的相對路徑（用 /）；不在 repo 裡時回傳 None。"""
    top = os.path.realpath(law_check.git(repo, "rev-parse", "--show-toplevel").stdout.decode().strip())
    here = os.path.realpath(HERE)
    try:
        inside = os.path.commonpath([top, here]) == top
    except ValueError:
        inside = False      # Windows：兩者在不同的磁碟機
    return os.path.relpath(here, top).replace(os.sep, "/") if inside else None


DEFAULT_BASE_BRANCH = "main"


def default_base_branch(repo, remote="origin"):
    """沒有指定合併目標時用哪一條分支。依序：

    1. 這個 repo 的 git 設定 law.baseBranch（例如預設分支是 master、修法合併進 develop 的專案）
    2. 遠端的預設分支（refs/remotes/<遠端>/HEAD，git clone 時建立；GitLab、GitHub 的預設分支通常就是合併目標）
    3. main

    合併目標不能寫在律法清冊裡：清冊要從合併目標讀出來，先要知道是哪一條分支。
    這裡選錯分支不會放寬判決：CI 用自己的 base 判決與驗章，選錯只會讓核准工具拒絕執行或簽不到正確的內容。
    """
    configured = law_check.git(repo, "config", "--get", "law.baseBranch", check=False).stdout.decode().strip()
    if configured:
        return configured
    head = law_check.git(repo, "symbolic-ref", "--quiet", "--short", "refs/remotes/%s/HEAD" % remote,
                         check=False).stdout.decode().strip()
    prefix = remote + "/"
    if head.startswith(prefix) and len(head) > len(prefix):
        return head[len(prefix):]
    return DEFAULT_BASE_BRANCH


def refuse_untrusted_copy(repo, base):
    """這支程式若位在被檢查的 repo 裡，工作目錄簽出的必須是 base 已經包含的 commit。

    否則執行中的這份程式可能來自待核准的修改，不能信任它顯示的內容。
    """
    if tool_dir_in_repo(repo) is None:
        return
    # 只看 git 追蹤的檔案有沒有被改過。沒被追蹤的檔案（例如快取）不會被這支程式載入
    if law_check.git(repo, "status", "--porcelain", "--untracked-files=no", "--", HERE).stdout.strip():
        raise law_check.NotEvaluated("核准工具所在的目錄有還沒 commit 的修改，不能信任。請用乾淨的 %s 執行" % base)
    trusted = law_check.git(repo, "merge-base", "--is-ancestor", "HEAD", base, check=False).returncode == 0
    if not trusted:
        raise law_check.NotEvaluated(
            "工作目錄簽出的不是 %s 已經包含的版本，這份核准工具可能來自待核准的修改。"
            "請先 git switch --detach %s（或切到本機的合併目標分支）再執行" % (base, base))


def key_protection(key):
    """金鑰檔靠什麼保護。回傳 (種類, 公鑰的 base64；讀不出來時是 None)。

    種類：
      sk           實體金鑰或平台驗證器的把手檔（sk- 類型）。簽章要本人在場
      encrypted    有密碼保護的私鑰檔。簽章要輸入密碼
      unprotected  沒有密碼保護的私鑰檔
      agent        不是私鑰檔（通常是公鑰檔）。ssh-keygen 會請 ssh-agent 簽章
    """
    try:
        with open(key, "rb") as f:
            text = f.read().decode("ascii", "replace")
    except OSError as error:
        raise law_check.NotEvaluated("讀不到金鑰檔 %s：%s" % (key, error.strerror or error))
    if "PRIVATE KEY-----" not in text:
        return "agent", None
    if "BEGIN OPENSSH PRIVATE KEY" not in text:
        # 舊的 PEM 與 PKCS#8 格式：有加密時檔頭會寫明
        return ("encrypted" if "ENCRYPTED" in text else "unprotected"), None
    try:
        body = base64.b64decode("".join(line for line in text.splitlines() if line and not line.startswith("-----")))
        magic = b"openssh-key-v1\0"
        if not body.startswith(magic):
            raise ValueError("magic")
        fields, pos = [], len(magic)
        for index in range(4):          # 加密方式、金鑰衍生方式、衍生參數、（金鑰數量）、公鑰
            if index == 3:
                pos += 4
            size = struct.unpack(">I", body[pos:pos + 4])[0]
            fields.append(body[pos + 4:pos + 4 + size])
            if len(fields[-1]) != size:
                raise ValueError("truncated")
            pos += 4 + size
        cipher, public = fields[0], fields[3]
        kind = public[4:4 + struct.unpack(">I", public[:4])[0]].decode("ascii")
    except (ValueError, struct.error, UnicodeDecodeError):
        raise law_check.NotEvaluated("看不懂金鑰檔 %s 的格式" % key)
    blob = base64.b64encode(public).decode("ascii")
    if kind.startswith("sk-"):
        return "sk", blob
    return ("unprotected" if cipher == b"none" else "encrypted"), blob


def check_key(key, allow_unprotected=False):
    """簽章之前檢查金鑰檔。回傳給人看的說明。

    這是防止核准者不小心用了沒有保護的金鑰，不是判決的一部分：CI 只看得到公鑰，
    分不出私鑰有沒有密碼。sk- 類型是例外，公鑰的類型就寫著。
    """
    kind, blob = key_protection(key)
    if kind == "sk":
        return "實體金鑰或平台驗證器（sk- 類型），簽章要本人在場"
    if kind == "agent":
        return "不是私鑰檔，由 ssh-agent 簽章。要確認 agent 每次簽章都會要求本人同意"
    if kind == "unprotected":
        if allow_unprotected:
            return "沒有密碼保護的私鑰檔（已用 --allow-unprotected-key 放行）"
        raise law_check.NotEvaluated(
            "金鑰檔 %s 沒有密碼保護，同一台電腦上的任何程式都能拿它簽章。"
            "請用 ssh-keygen -p -f <金鑰檔> 加上密碼，或改用實體金鑰" % key)
    # 有密碼的私鑰：載入 ssh-agent 之後，ssh-keygen 會直接請 agent 簽，不再問密碼
    if blob:
        try:
            listed = subprocess.run(["ssh-add", "-L"], capture_output=True, timeout=10, stdin=subprocess.DEVNULL)
        except (OSError, subprocess.TimeoutExpired):
            listed = None
        if listed is not None and blob.encode("ascii") in listed.stdout:
            raise law_check.NotEvaluated(
                "這把金鑰已經載入 ssh-agent，簽章不會再問密碼。請先 ssh-add -d <金鑰檔> 把它移出 agent")
    return "有密碼保護的私鑰檔，簽章要輸入密碼"


def sign_ssh(key, digest):
    with tempfile.TemporaryDirectory() as tmp:
        message = os.path.join(tmp, "message")
        with open(message, "wb") as f:
            f.write(law_check.signed_message(digest))
        result = subprocess.run(["ssh-keygen", "-Y", "sign", "-f", key, "-n", law_check.SIGNATURE_NAMESPACE, message])
        if result.returncode != 0:
            raise law_check.NotEvaluated("ssh-keygen 簽章失敗")
        with open(message + ".sig", encoding="utf-8", newline="") as f:
            return f.read().replace("\r\n", "\n")


def main(argv=None):
    # 要在 argparse 之前：--help 與參數錯誤的訊息是在解析時印出的
    law_check.use_utf8_output()
    parser = argparse.ArgumentParser(description="核准一次修法")
    parser.add_argument("--signer", required=True, help="核准者名稱，要和核准者清單裡的名稱相同")
    parser.add_argument("--key", required=True, help="SSH 私鑰或實體金鑰把手檔的路徑")
    parser.add_argument("--base", help="合併的目標，例如 origin/dev（預設：origin/ 加上 git config law.baseBranch、"
                        "遠端的預設分支或 main，依序取第一個有的）")
    parser.add_argument("--head", required=True, help="要核准的 commit，例如 origin/<修法的分支>")
    parser.add_argument("--repo", default=".", help="git 工作目錄（預設：目前目錄）")
    parser.add_argument("--manifest", default=law_check.DEFAULT_MANIFEST_PATH)
    parser.add_argument("--allow-unprotected-key", action="store_true",
                        help="接受沒有密碼保護的私鑰檔。只給測試用；核准修法不要用")
    args = parser.parse_args(argv)
    args.key = os.path.expanduser(args.key)
    if not args.base:
        args.base = "origin/" + default_base_branch(args.repo, "origin")
    if not re.match(r"^[A-Za-z0-9._@+-]+$", args.signer):
        print("無法核准：核准者名稱只能用英數字與 . _ @ + -", file=sys.stderr)
        return 2
    try:
        refuse_untrusted_copy(args.repo, args.base)
        key_note = check_key(args.key, args.allow_unprotected_key)
        head = law_check.git(args.repo, "rev-parse", "--verify", args.head + "^{commit}").stdout.decode().strip()
        record_path, record_id, law_paths, digest = find_amendment(args.repo, args.base, head, args.manifest)
        print("修法紀錄：%s" % record_path)
        print("簽章涵蓋的檔案（律法；宣告夾帶建構時含程式）（%d）：" % len(law_paths))
        for path in law_paths:
            print("  - %s" % path)
        print("內容雜湊：%s" % digest)
        print("核准的 commit：%s" % head)
        print("金鑰：%s" % key_note)
        signature = sign_ssh(args.key, digest)
        target, destination = write_approval(args.repo, record_path, record_id, args.signer, digest, head, signature)
    except law_check.NotEvaluated as error:
        print("無法核准：%s" % error, file=sys.stderr)
        return 2
    print("已寫入核准檔：%s" % target)
    # --base 可以是 commit；這時簽完要切回的分支用預設的合併目標
    base_branch = (args.base[len("origin/"):] if args.base.startswith("origin/")
                   else default_base_branch(args.repo, "origin"))
    for line in next_steps(args.head, target, destination, record_id, head, base_branch):
        print(line)
    return 0


def write_approval(repo, record_path, record_id, signer, digest, head, signature):
    """把核准檔寫到 .git/law-approvals/。回傳 (寫到哪裡, 它在 repo 裡該放的路徑)。

    每位核准者一個檔案，檔名帶核准者名稱；多位核准者依序簽章時不會互相覆蓋。
    先寫到 .git 底下：不受切換分支影響，也不會被誤 commit 到別的分支。
    """
    name = "%s.%s%s" % (os.path.basename(record_path)[:-len(".json")], signer, law_check.APPROVAL_SUFFIX)
    git_dir = law_check.git(repo, "rev-parse", "--absolute-git-dir").stdout.decode().strip()
    out_dir = os.path.join(git_dir, "law-approvals")
    os.makedirs(out_dir, exist_ok=True)
    target = os.path.join(out_dir, name)
    with open(target, "w", encoding="utf-8", newline="\n") as f:
        # reviewed_commit 不在簽章裡；判決程式會驗證它存在、在修改的歷史裡、內容就是簽的那一份
        json.dump({"amendment": record_id, "scheme": "ssh", "signer": signer, "digest": digest,
                   "reviewed_commit": head, "signature": signature}, f, ensure_ascii=False, indent=2)
        f.write("\n")
    return target, os.path.join(os.path.dirname(record_path), name)


def next_steps(head, target, destination, record_id, reviewed_commit, base_branch=DEFAULT_BASE_BRANCH):
    """簽完之後要執行的指令，填好實際的分支與檔名，一行一個指令。

    不用 && 串起來：串起來時前一個指令失敗（例如沒有東西可以 commit），後面的會被略過，畫面上卻不明顯。
    """
    branch = head[len("origin/"):] if head.startswith("origin/") else "<修法的分支>"
    return [
        "",
        "接著把核准檔放進修法的分支並推送。請一行一行複製執行，每一行都確認沒有錯誤再執行下一行：",
        "",
        "  git switch %s" % branch,
        "  git pull",
        '  cp "%s" "%s"' % (target, destination),
        '  git add "%s"' % destination,
        '  git commit -m "approve: %s @ %s"' % (record_id, reviewed_commit[:12]),
        "  git push",
        "  git switch %s" % base_branch,
        "",
        "git commit 若顯示 nothing to commit，代表複製的核准檔和分支上的一模一樣，通常是複製錯了檔案。",
    ]


if __name__ == "__main__":
    sys.exit(main())
