#!/usr/bin/env python3
"""law_sign.py 的測試：暫存的 git repo 加一個暫存的遠端，終端機用假的。

測試只用自己建立的暫存 repo，不依賴所在專案的內容，也不連到任何網路上的遠端。

執行：python3 -m unittest discover -s harness-core/tests -v
"""
import argparse
import importlib.util
import json
import os
import subprocess
import sys
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))


def load(name, *parts):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, *parts))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


# 只借用共用的準備工作。用模組而不是把類別匯入這裡，否則那邊的測試會在這裡再跑一次
base_tests = load("law_check_tests", "test_law_check.py")
sign = load("law_sign", "..", "law_sign.py")
approve = sign.law_approve
check = sign.law_check

NUMBER = 7


class FakeConsole(object):
    """假的終端機：照給定的按鍵與回答進行，記下所有輸出。"""

    colour = False

    def __init__(self, keys=None, answers=("yes", "yes"), rows=12, on_ask=None):
        self.keys = keys            # None：一直按空白鍵
        self.answers = list(answers)
        self.rows = rows
        self.on_ask = on_ask
        self.output = []
        self.pressed = 0
        self.questions = []

    def write(self, value):
        self.output.append(value)

    def size(self):
        return 80, self.rows

    def read_key(self):
        self.pressed += 1
        if self.keys is None:
            return " "
        return self.keys.pop(0) if self.keys else ""

    def ask(self, prompt):
        self.questions.append(prompt)
        if self.on_ask:
            self.on_ask(prompt)
        return self.answers.pop(0) if self.answers else ""

    def text(self):
        return "".join(self.output)


class SignCase(base_tests.RepoCase):
    """一個要求核准簽章的 repo、一個遠端、遠端上一張修法的 PR（編號 7，分支 fix-rule）。"""

    REQUEST_REF = "refs/pull/%d/head" % NUMBER

    def setUp(self):
        # 不讀這台電腦的全域 git 設定：核准者自己的 law.signer、law.key 不該影響測試
        saved = os.environ.get("GIT_CONFIG_GLOBAL")
        os.environ["GIT_CONFIG_GLOBAL"] = os.devnull
        self.addCleanup(lambda: os.environ.pop("GIT_CONFIG_GLOBAL") if saved is None
                        else os.environ.__setitem__("GIT_CONFIG_GLOBAL", saved))
        super().setUp()
        self.keys = base_tests.temporary_directory()
        self.remote = base_tests.temporary_directory()
        subprocess.run(["git", "init", "-q", "--bare", "-b", "main", self.remote.name], check=True)
        self.owner_key = self.new_key("owner")
        self.git("remote", "add", "origin", self.remote.name)
        self.git("checkout", "-q", "main")
        self.write({"law/manifest.txt": base_tests.ApprovalTest.SIGNED_MANIFEST,
                    "law/allowed_signers": self.allowed_line("owner", self.owner_key)})
        self.base = self.commit("base that requires signed approval")
        self.git("push", "-q", "origin", "main")
        self.git("checkout", "-q", "-B", "fix-rule")
        path, content = base_tests.record()
        self.write({"rules/Rule.java": "class Rule { boolean strict = false; }\n", path: content,
                    "docs/guide.md": "".join("第 %d 行說明\n" % n for n in range(1, 41))})
        self.head = self.commit("amend")
        self.git("push", "-q", "origin", "fix-rule", "HEAD:" + self.REQUEST_REF)
        self.git("checkout", "-q", "main")

    def tearDown(self):
        self.remote.cleanup()
        self.keys.cleanup()
        super().tearDown()

    def new_key(self, name, passphrase=""):
        path = os.path.join(self.keys.name, name)
        subprocess.run(["ssh-keygen", "-q", "-t", "ed25519", "-N", passphrase, "-C", name, "-f", path], check=True)
        return path

    def allowed_line(self, principal, key):
        with open(key + ".pub", encoding="utf-8") as f:
            kind, material = f.read().split()[:2]
        return '%s namespaces="law-amendment" %s %s\n' % (principal, kind, material)

    def args(self, **changes):
        values = dict(number=NUMBER, signer="owner", key=self.owner_key, remote="origin", base_branch="main",
                      branch=None, repo=self.repo, manifest=check.DEFAULT_MANIFEST_PATH, allow_unprotected_key=True)
        values.update(changes)
        return argparse.Namespace(**values)

    def remote_git(self, *args):
        return subprocess.run(["git", "-C", self.remote.name, *args], check=True, capture_output=True, text=True,
                              encoding="utf-8", errors="replace").stdout

    def approvals_dir(self):
        return os.path.join(self.repo, ".git", "law-approvals")


class ResolveTest(SignCase):
    def test_github_number_gives_the_commit_and_the_branch(self):
        request = sign.resolve_request(self.repo, "origin", NUMBER, "main")
        self.assertEqual(("GitHub PR", self.head, "fix-rule"), (request.platform, request.sha, request.branch))
        self.assertEqual(self.head, self.git("rev-parse", "refs/law-sign/%d" % NUMBER).strip())

    def test_gitlab_number_gives_the_commit_and_the_branch(self):
        self.remote_git("update-ref", "refs/merge-requests/12/head", self.head)
        request = sign.resolve_request(self.repo, "origin", 12, "main")
        self.assertEqual(("GitLab MR", self.head, "fix-rule"), (request.platform, request.sha, request.branch))

    def test_unknown_number_is_refused(self):
        with self.assertRaises(check.NotEvaluated) as raised:
            sign.resolve_request(self.repo, "origin", 99, "main")
        self.assertIn("找不到編號 99", str(raised.exception))

    def test_request_without_a_branch_on_the_remote_is_refused(self):
        # 例如來自 fork：遠端有 PR 的 commit，沒有對應的分支
        self.remote_git("update-ref", "-d", "refs/heads/fix-rule")
        with self.assertRaises(check.NotEvaluated) as raised:
            sign.resolve_request(self.repo, "origin", NUMBER, "main")
        self.assertIn("--branch", str(raised.exception))

    def test_two_branches_on_the_same_commit_need_the_branch_named(self):
        self.remote_git("update-ref", "refs/heads/copy", self.head)
        with self.assertRaises(check.NotEvaluated) as raised:
            sign.resolve_request(self.repo, "origin", NUMBER, "main")
        self.assertIn("copy、fix-rule", str(raised.exception))
        self.assertEqual("copy", sign.resolve_request(self.repo, "origin", NUMBER, "main", "copy").branch)

    def test_named_branch_that_is_not_the_request_is_refused(self):
        with self.assertRaises(check.NotEvaluated):
            sign.resolve_request(self.repo, "origin", NUMBER, "main", "main")


class DisplayTest(unittest.TestCase):
    def lines(self, count):
        return [("line %d" % n, "") for n in range(1, count + 1)]

    def test_every_page_waits_for_the_space_key(self):
        ui = FakeConsole(rows=7)        # 一頁 5 行
        sign.page(self.lines(23), ui)
        shown = ui.text()
        for n in range(1, 24):
            self.assertIn("line %d\n" % n, shown)
        self.assertEqual(4, ui.pressed)         # 5 頁，前 4 頁各等一次

    def test_other_keys_do_not_turn_the_page(self):
        ui = FakeConsole(keys=["\r", "x", "?", " "], rows=7)
        sign.page(self.lines(8), ui)
        self.assertEqual(4, ui.pressed)
        self.assertIn("line 8\n", ui.text())

    def test_quitting_stops_before_the_rest_is_shown(self):
        for key in ("q", "\x03", ""):
            ui = FakeConsole(keys=[" ", key], rows=7)
            with self.assertRaises(sign.Aborted):
                sign.page(self.lines(23), ui)
            self.assertIn("line 10\n", ui.text())
            self.assertNotIn("line 11\n", ui.text())

    def test_long_lines_take_the_rows_they_wrap_to(self):
        ui = FakeConsole(rows=7)
        sign.page([("x" * 200, "")] * 4, ui)    # 每行折成 3 列，一頁放不下兩行
        self.assertEqual(3, ui.pressed)
        self.assertEqual(2, sign.display_width("中"))

    def test_control_characters_are_made_visible(self):
        hostile = "+ok\x1b[2J\x1b[1A\rreplaced ‮ reversed ⁦x\x07"
        shown = sign.sanitize(hostile)
        self.assertNotIn("\x1b", shown)
        self.assertNotIn("\r", shown)
        self.assertNotIn("‮", shown)
        self.assertIn("<U+001B>[2J", shown)
        self.assertIn("<U+000D>replaced", shown)
        self.assertIn("<U+202E>", shown)
        self.assertIn("<U+2066>", shown)
        self.assertEqual("+中文 ok", sign.sanitize("+中文 ok\r"))    # CRLF 檔案的行尾不標


class RunTest(SignCase):
    def test_reading_to_the_end_then_yes_signs_and_pushes(self):
        ui = FakeConsole()
        self.assertEqual(sign.EXIT_DONE, sign.run(self.args(), ui), ui.text())
        shown = ui.text()
        self.assertIn("GitHub PR #7　分支 fix-rule", shown)
        self.assertIn("+class Rule { boolean strict = false; }", shown)
        self.assertIn("+第 40 行說明", shown)
        self.assertIn("本機判決（加上核准檔之後）：通過", shown)
        self.assertGreater(ui.pressed, 3)
        # 遠端的分支多了一個只含核准檔的 commit，判決通過
        tip = self.remote_git("rev-parse", "refs/heads/fix-rule").strip()
        self.assertEqual(self.head, self.remote_git("rev-parse", tip + "^").strip())
        self.assertEqual("approve: 2026-01-01-change @ %s" % self.head[:12],
                         self.remote_git("log", "-1", "--format=%s", tip).strip())
        self.assertEqual(["law/amendments/2026-01-01-change.owner.approval.json"],
                         self.remote_git("diff", "--name-only", self.head, tip).split())
        self.git("fetch", "-q", "origin")
        passed, report = check.evaluate(self.repo, "origin/main", tip)
        self.assertTrue(passed, "\n".join(report))
        self.assertIn("核准者：owner（ssh）", "\n".join(report))
        approval = json.loads(self.git("show", tip + ":law/amendments/2026-01-01-change.owner.approval.json"))
        self.assertEqual(self.head, approval["reviewed_commit"])
        # 沒有簽出修法的分支，工作目錄也沒有被動到
        self.assertEqual("main", self.git("branch", "--show-current").strip())
        self.assertEqual("", self.git("status", "--porcelain"))

    def test_running_again_after_approving_does_not_sign_again(self):
        self.assertEqual(sign.EXIT_DONE, sign.run(self.args(), FakeConsole()))
        tip = self.remote_git("rev-parse", "refs/heads/fix-rule").strip()
        self.remote_git("update-ref", self.REQUEST_REF, tip)        # 平台會讓 PR 的 ref 跟著分支
        os.remove(os.path.join(self.approvals_dir(), "2026-01-01-change.owner.approval.json"))
        ui = FakeConsole()
        self.assertEqual(sign.EXIT_DONE, sign.run(self.args(), ui), ui.text())
        self.assertIn("owner 已經核准過這份內容", ui.text())
        self.assertEqual((0, []), (ui.pressed, ui.questions))
        self.assertEqual([], os.listdir(self.approvals_dir()))
        self.assertEqual(tip, self.remote_git("rev-parse", "refs/heads/fix-rule").strip())

    def test_a_law_change_after_approving_is_signed_again(self):
        self.assertEqual(sign.EXIT_DONE, sign.run(self.args(), FakeConsole()))
        self.git("fetch", "-q", "origin")
        self.git("checkout", "-q", "-B", "fix-rule", "origin/fix-rule")
        self.write({"rules/Rule.java": "class Rule { boolean strict = false; int more; }\n"})
        changed = self.commit("change the law after approval")
        self.git("push", "-q", "origin", "fix-rule", "HEAD:" + self.REQUEST_REF)
        self.git("checkout", "-q", "main")
        ui = FakeConsole()
        self.assertEqual(sign.EXIT_DONE, sign.run(self.args(), ui), ui.text())
        self.assertNotIn("已經核准過", ui.text())
        self.assertEqual(2, len(ui.questions))
        tip = self.remote_git("rev-parse", "refs/heads/fix-rule").strip()
        self.assertEqual(changed, self.remote_git("rev-parse", tip + "^").strip())
        self.git("fetch", "-q", "origin")
        passed, report = check.evaluate(self.repo, "origin/main", tip)
        self.assertTrue(passed, "\n".join(report))

    def test_an_approval_by_someone_else_does_not_count_as_mine(self):
        other = self.new_key("second")
        self.git("checkout", "-q", "main")
        self.write({"law/allowed_signers": self.allowed_line("owner", self.owner_key) + self.allowed_line("second", other)})
        self.base = self.commit("two approvers")
        self.git("push", "-q", "origin", "main")
        self.git("checkout", "-q", "fix-rule")
        self.git("merge", "-q", "--no-edit", "main")
        self.head = self.git("rev-parse", "HEAD").strip()
        self.git("push", "-q", "origin", "fix-rule", "HEAD:" + self.REQUEST_REF)
        self.git("checkout", "-q", "main")
        self.assertEqual(sign.EXIT_DONE, sign.run(self.args(signer="second", key=other), FakeConsole()))
        tip = self.remote_git("rev-parse", "refs/heads/fix-rule").strip()
        self.remote_git("update-ref", self.REQUEST_REF, tip)
        ui = FakeConsole()
        self.assertEqual(sign.EXIT_DONE, sign.run(self.args(), ui), ui.text())
        self.assertNotIn("已經核准過", ui.text())
        self.assertEqual(2, len(ui.questions))

    def test_the_digest_shown_is_the_one_the_judge_reports(self):
        ui = FakeConsole(answers=["no"])
        with self.assertRaises(sign.Aborted):
            sign.run(self.args(), ui)
        _, report = check.evaluate(self.repo, "origin/main", self.head)
        digest = [line for line in report if "內容雜湊：" in line][0].split("內容雜湊：")[1].strip()
        self.assertIn("內容雜湊：%s\n" % digest, ui.text())

    def test_anything_but_yes_does_not_sign(self):
        for answer in ("", "y", "no"):
            ui = FakeConsole(answers=[answer])
            with self.assertRaises(sign.Aborted):
                sign.run(self.args(), ui)
            self.assertFalse(os.path.exists(self.approvals_dir()))
            self.assertEqual(self.head, self.remote_git("rev-parse", "refs/heads/fix-rule").strip())

    def test_quitting_the_diff_does_not_reach_the_signing_question(self):
        ui = FakeConsole(keys=[" ", " ", "q"])
        with self.assertRaises(sign.Aborted):
            sign.run(self.args(), ui)
        self.assertEqual([], ui.questions)
        self.assertFalse(os.path.exists(self.approvals_dir()))

    def test_a_push_to_the_request_while_reading_is_refused(self):
        def push_more(prompt):
            if "簽章" in prompt:
                self.remote_git("update-ref", self.REQUEST_REF, self.base)
        ui = FakeConsole(on_ask=push_more)
        with self.assertRaises(check.NotEvaluated) as raised:
            sign.run(self.args(), ui)
        self.assertIn("有新的推送", str(raised.exception))
        self.assertFalse(os.path.exists(self.approvals_dir()))

    def test_declining_the_push_keeps_the_approval_and_prints_the_manual_steps(self):
        ui = FakeConsole(answers=["yes", "no"])
        self.assertEqual(sign.EXIT_DONE, sign.run(self.args(), ui), ui.text())
        self.assertEqual(self.head, self.remote_git("rev-parse", "refs/heads/fix-rule").strip())
        self.assertEqual(["2026-01-01-change.owner.approval.json"], os.listdir(self.approvals_dir()))
        self.assertIn("git switch fix-rule", ui.text())

    def test_a_branch_that_moved_after_signing_fails_the_push(self):
        def move_branch(prompt):
            if "推送" in prompt:
                self.remote_git("update-ref", "refs/heads/fix-rule", self.base)
        ui = FakeConsole(on_ask=move_branch)
        self.assertEqual(sign.EXIT_NOT_EVALUATED, sign.run(self.args(), ui), ui.text())
        self.assertIn("推送失敗", ui.text())
        self.assertEqual(self.base, self.remote_git("rev-parse", "refs/heads/fix-rule").strip())

    def test_a_request_that_is_not_an_amendment_is_refused(self):
        self.git("checkout", "-q", "-b", "build", "main")
        self.write({"src/App.java": "class App { int x; }\n"})
        head = self.commit("build")
        self.git("push", "-q", "origin", "build", "HEAD:refs/pull/8/head")
        self.git("checkout", "-q", "main")
        with self.assertRaises(check.NotEvaluated) as raised:
            sign.run(self.args(number=8), FakeConsole())
        self.assertIn("找到 0 筆", str(raised.exception))
        self.assertTrue(head)

    def test_signer_and_key_come_from_git_config(self):
        self.git("config", "law.signer", "owner")
        self.git("config", "law.key", self.owner_key)
        ui = FakeConsole()
        self.assertEqual(sign.EXIT_DONE, sign.run(self.args(signer=None, key=None), ui), ui.text())
        self.assertIn("核准者：owner\n", ui.text())

    def test_missing_signer_says_how_to_set_it(self):
        with self.assertRaises(check.NotEvaluated) as raised:
            sign.run(self.args(signer=None), FakeConsole())
        self.assertIn("git config --global law.signer", str(raised.exception))

    def test_signature_by_an_unlisted_key_is_reported_before_pushing(self):
        ui = FakeConsole(answers=["yes", "no"])
        self.assertEqual(sign.EXIT_DONE, sign.run(self.args(key=self.new_key("intruder")), ui), ui.text())
        self.assertIn("本機判決（加上核准檔之後）：未通過", ui.text())

    def test_unprotected_key_is_refused_before_anything_is_shown(self):
        ui = FakeConsole()
        with self.assertRaises(check.NotEvaluated) as raised:
            sign.run(self.args(allow_unprotected_key=False), ui)
        self.assertIn("沒有密碼保護", str(raised.exception))
        self.assertEqual(0, ui.pressed)

    def test_command_refuses_to_run_without_a_terminal(self):
        result = subprocess.run([sys.executable, os.path.join(HERE, "..", "law_sign.py"), str(NUMBER),
                                 "--repo", self.repo, "--signer", "owner", "--key", self.owner_key,
                                 "--allow-unprotected-key"], capture_output=True, stdin=subprocess.DEVNULL,
                                text=True, encoding="utf-8", errors="replace")
        self.assertEqual(2, result.returncode, result.stdout + result.stderr)
        self.assertIn("要在終端機裡", result.stderr)
        self.assertFalse(os.path.exists(self.approvals_dir()))


class SyncTest(SignCase):
    def advance_remote_main(self, files):
        """遠端的 main 往前一個 commit，本機的 main 留在原地。"""
        self.write(files)
        newer = self.commit("newer base")
        self.git("push", "-q", "origin", "main")
        self.git("reset", "-q", "--hard", self.base)
        self.git("update-ref", "refs/remotes/origin/main", self.base)
        return newer

    def install_tool(self):
        files = {}
        for name in ("law_sign.py", "law_approve.py", "law_check.py"):
            with open(os.path.join(HERE, "..", name), encoding="utf-8") as f:
                files["harness-core/" + name] = f.read()
        return files

    def test_base_branch_is_fast_forwarded(self):
        newer = self.advance_remote_main({"docs/guide.md": "新的說明\n"})
        self.assertEqual(("origin/main", self.base), sign.sync(self.repo, "origin", "main"))
        self.assertEqual(newer, self.git("rev-parse", "HEAD").strip())
        self.assertEqual(("origin/main", None), sign.sync(self.repo, "origin", "main"))

    def test_another_branch_is_fetched_but_not_moved(self):
        newer = self.advance_remote_main({"docs/guide.md": "新的說明\n"})
        self.git("checkout", "-q", "-b", "side")
        self.assertEqual(("origin/main", None), sign.sync(self.repo, "origin", "main"))
        self.assertEqual(self.base, self.git("rev-parse", "HEAD").strip())
        self.assertEqual(newer, self.git("rev-parse", "origin/main").strip())

    def test_base_branch_that_diverged_is_refused(self):
        self.advance_remote_main({"docs/guide.md": "新的說明\n"})
        self.write({"docs/guide.md": "本機自己的修改\n"})
        self.commit("local only")
        with self.assertRaises(check.NotEvaluated) as raised:
            sign.sync(self.repo, "origin", "main")
        self.assertIn("不能快轉", str(raised.exception))

    def test_tool_in_the_repo_is_restarted_after_it_was_updated(self):
        # 工具在 repo 裡、main 被快轉：執行中的這一份是舊的，要用新的重新執行
        self.advance_remote_main(self.install_tool())
        original = approve.tool_dir_in_repo
        approve.tool_dir_in_repo = lambda repo: "harness-core"
        try:
            ui = FakeConsole()
            self.assertEqual(sign.RESTART, sign.run(self.args(), ui))
        finally:
            approve.tool_dir_in_repo = original
        self.assertEqual(0, ui.pressed)

    def test_tool_in_the_repo_is_not_restarted_when_only_other_files_moved(self):
        # main 被快轉、但工具的目錄沒有變：執行中的這一份就是最新的，不重新執行
        self.write(self.install_tool())
        self.base = self.commit("base with the tool installed")
        self.git("push", "-q", "origin", "main")
        self.advance_remote_main({"docs/guide.md": "新的說明\n"})
        original = approve.tool_dir_in_repo
        approve.tool_dir_in_repo = lambda repo: "harness-core"
        try:
            base, previous = sign.sync(self.repo, "origin", "main")
            self.assertEqual(self.base, previous)
            self.assertFalse(sign.tool_updated(self.repo, previous))
        finally:
            approve.tool_dir_in_repo = original

    def test_tool_updated_follows_the_tool_directory_not_head(self):
        self.write(self.install_tool())
        self.base = self.commit("base with the tool installed")
        self.git("push", "-q", "origin", "main")
        files = self.install_tool()
        files["harness-core/law_check.py"] += "\n# newer\n"
        self.advance_remote_main(files)
        original = approve.tool_dir_in_repo
        try:
            base, previous = sign.sync(self.repo, "origin", "main")
            approve.tool_dir_in_repo = lambda repo: "harness-core"
            self.assertTrue(sign.tool_updated(self.repo, previous))
            self.assertFalse(sign.tool_updated(self.repo, None))
            approve.tool_dir_in_repo = lambda repo: None       # 工具不在 repo 裡
            self.assertFalse(sign.tool_updated(self.repo, previous))
        finally:
            approve.tool_dir_in_repo = original

    def test_tool_older_than_the_base_is_refused(self):
        self.write(self.install_tool())
        self.base = self.commit("base with the tool installed")
        self.git("push", "-q", "origin", "main")
        files = self.install_tool()
        files["harness-core/law_sign.py"] += "\n# newer\n"
        self.advance_remote_main(files)
        self.git("checkout", "-q", "-b", "side")       # 不在 main 上，所以不會被快轉
        result = subprocess.run([sys.executable, "-c", (
            "import importlib.util, sys, argparse\n"
            "spec = importlib.util.spec_from_file_location('law_sign', sys.argv[1])\n"
            "m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)\n"
            "base, moved = m.sync(sys.argv[2], 'origin', 'main')\n"
            "try:\n"
            "    m.require_current_tool(sys.argv[2], base)\n"
            "except m.law_check.NotEvaluated as error:\n"
            "    sys.stdout.buffer.write(str(error).encode('utf-8')); sys.exit(2)\n"),
            os.path.join(self.repo, "harness-core", "law_sign.py"), self.repo],
            capture_output=True, text=True, encoding="utf-8", errors="replace")
        self.assertEqual(2, result.returncode, result.stdout + result.stderr)
        self.assertIn("和 origin/main 上的不同", result.stdout)


class BaseBranchTest(SignCase):
    """沒有指定合併目標時：git config law.baseBranch、遠端的預設分支、main，依序取第一個有的。"""

    def use_dev_as_the_remote_default(self):
        """遠端多一條 dev（內容同 main），遠端的預設分支指向它，本機停在 dev。"""
        self.git("push", "-q", "origin", "main:dev")
        self.git("fetch", "-q", "origin")
        self.git("remote", "set-head", "origin", "dev")
        self.git("checkout", "-q", "-B", "dev", "origin/dev")

    def test_main_when_nothing_says_otherwise(self):
        # 用 git remote add 加的遠端沒有 origin/HEAD
        self.assertEqual("main", approve.default_base_branch(self.repo, "origin"))

    def test_the_remote_default_branch_is_used_without_configuration(self):
        self.use_dev_as_the_remote_default()
        self.assertEqual("dev", approve.default_base_branch(self.repo, "origin"))

    def test_the_repository_setting_comes_before_the_remote_default(self):
        self.use_dev_as_the_remote_default()
        self.git("config", "law.baseBranch", "develop")
        self.assertEqual("develop", approve.default_base_branch(self.repo, "origin"))

    def test_signing_without_naming_the_base_uses_the_remote_default(self):
        self.use_dev_as_the_remote_default()
        ui = FakeConsole()
        self.assertEqual(sign.EXIT_DONE, sign.run(self.args(base_branch=None), ui))
        self.assertIn("合併目標 dev", ui.text())
        self.assertIn(".approval.json", self.remote_git("ls-tree", "-r", "--name-only", "fix-rule"))

    def test_the_approval_tool_tells_to_switch_back_to_the_real_base(self):
        self.use_dev_as_the_remote_default()
        result = subprocess.run(
            [sys.executable, os.path.join(HERE, "..", "law_approve.py"), "--repo", self.repo,
             "--head", "origin/fix-rule", "--signer", "owner", "--key", self.owner_key, "--allow-unprotected-key"],
            capture_output=True, text=True, encoding="utf-8", errors="replace")
        self.assertEqual(0, result.returncode, result.stdout + result.stderr)
        steps = [line.strip() for line in result.stdout.splitlines() if line.startswith("  git")]
        self.assertEqual("git switch dev", steps[-1])

    def test_refusing_a_copy_from_the_amendment_names_the_base(self):
        # 工具位在 repo 裡、工作目錄停在修法的分支：訊息要講實際的合併目標，不是 main
        self.use_dev_as_the_remote_default()
        self.write(SyncTest.install_tool(self))
        self.commit("tool on dev")
        self.git("push", "-q", "origin", "dev")
        self.git("checkout", "-q", "-b", "amend-tool")
        self.write({"harness-core/law_sign.py": "# changed by the amendment\n"})
        self.commit("amendment that touches the tool")
        result = subprocess.run([sys.executable, "-c", (
            "import importlib.util, sys\n"
            "spec = importlib.util.spec_from_file_location('law_approve', sys.argv[1])\n"
            "m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)\n"
            "try:\n"
            "    m.refuse_untrusted_copy(sys.argv[2], 'origin/dev')\n"
            "except m.law_check.NotEvaluated as error:\n"
            "    sys.stdout.buffer.write(str(error).encode('utf-8')); sys.exit(2)\n"),
            os.path.join(self.repo, "harness-core", "law_approve.py"), self.repo],
            capture_output=True, text=True, encoding="utf-8", errors="replace")
        self.assertEqual(2, result.returncode, result.stdout + result.stderr)
        self.assertIn("git switch --detach origin/dev", result.stdout)
        self.assertNotIn("switch main", result.stdout)


class KeyProtectionTest(SignCase):
    def test_kinds_of_key_files(self):
        self.assertEqual("unprotected", approve.key_protection(self.owner_key)[0])
        self.assertEqual("encrypted", approve.key_protection(self.new_key("locked", "correct horse"))[0])
        self.assertEqual("agent", approve.key_protection(self.owner_key + ".pub")[0])

    def test_public_key_read_from_the_private_key_file_matches_the_pub_file(self):
        with open(self.owner_key + ".pub", encoding="utf-8") as f:
            self.assertEqual(f.read().split()[1], approve.key_protection(self.owner_key)[1])

    def test_security_key_handle_is_recognised_by_its_type(self):
        # 把手檔的格式和私鑰檔相同，只有金鑰類型不同；這裡自己組一個，不需要真的實體金鑰
        import base64
        import struct

        def field(value):
            return struct.pack(">I", len(value)) + value
        public = field(b"sk-ssh-ed25519@openssh.com") + field(b"k" * 32) + field(b"ssh:law-amendment")
        body = b"openssh-key-v1\0" + field(b"none") + field(b"none") + field(b"") + struct.pack(">I", 1) + field(public)
        path = os.path.join(self.keys.name, "handle")
        with open(path, "w", encoding="ascii") as f:
            f.write("-----BEGIN OPENSSH PRIVATE KEY-----\n%s\n-----END OPENSSH PRIVATE KEY-----\n"
                    % base64.b64encode(body).decode("ascii"))
        self.assertEqual("sk", approve.key_protection(path)[0])
        self.assertIn("sk- 類型", approve.check_key(path))

    def test_unprotected_key_is_refused_unless_allowed(self):
        with self.assertRaises(check.NotEvaluated) as raised:
            approve.check_key(self.owner_key)
        self.assertIn("ssh-keygen -p", str(raised.exception))
        self.assertIn("放行", approve.check_key(self.owner_key, allow_unprotected=True))

    def test_missing_or_unreadable_key_file_is_refused(self):
        with self.assertRaises(check.NotEvaluated):
            approve.check_key(os.path.join(self.keys.name, "nothing-here"))
        broken = os.path.join(self.keys.name, "broken")
        with open(broken, "w", encoding="ascii") as f:
            f.write("-----BEGIN OPENSSH PRIVATE KEY-----\nAAAA\n-----END OPENSSH PRIVATE KEY-----\n")
        with self.assertRaises(check.NotEvaluated) as raised:
            approve.check_key(broken)
        self.assertIn("看不懂", str(raised.exception))

    def test_approval_tool_refuses_an_unprotected_key(self):
        self.git("checkout", "-q", "fix-rule")
        result = subprocess.run([sys.executable, os.path.join(HERE, "..", "law_approve.py"), "--repo", self.repo,
                                 "--base", self.base, "--head", self.head, "--signer", "owner",
                                 "--key", self.owner_key], capture_output=True, text=True, encoding="utf-8",
                                errors="replace")
        self.assertEqual(2, result.returncode, result.stdout + result.stderr)
        self.assertIn("沒有密碼保護", result.stderr)
        self.assertFalse(os.path.exists(self.approvals_dir()))


if __name__ == "__main__":
    unittest.main()
