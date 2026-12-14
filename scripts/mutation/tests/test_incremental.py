#!/usr/bin/env python3
"""增量的整條路：record.py 存紀錄 → 改程式 → plan.py 算範圍 → merge_report.py --base 疊上去 → record.py。

在暫存目錄建一個最小的 git repo，放假的類別與 pitest 結果，不跑 pitest。
執行：python3 -m unittest discover -s scripts/mutation/tests -v
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from test_merge_report import P, mutation, read, rows  # noqa: E402

SCRIPTS = os.path.join(HERE, "..")
MAIN = "services/quality-inspection-service/src/main/java/com/tzuchi/his/quality/inspection/"
TEST = "services/quality-inspection-service/src/test/java/com/tzuchi/his/quality/inspection/"


def run(script, *arguments):
    return subprocess.run([sys.executable, os.path.join(SCRIPTS, script)] + list(arguments),
                          stdout=subprocess.PIPE, stderr=subprocess.STDOUT, universal_newlines=True)


class Incremental(unittest.TestCase):

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = os.path.join(self.tmp.name, "repo")
        os.makedirs(self.root)
        self.git("init", "-q")
        self.git("config", "user.email", "t@example.invalid")
        self.git("config", "user.name", "t")
        self.git("config", "core.autocrlf", "false")
        self.java("domain/reviewcase/A.java", "class A { int a() { return 1; } }")
        self.java("domain/reviewcase/B.java", "class B { A a; }")                 # 引用 A
        self.java("domain/scoresheet/C.java", "class C { }")
        self.java("application/reviewcase/D.java", "class D { }")
        self.java("domain/scoresheet/Gone.java", "class Gone { }")
        self.file("specs/review-case/examples.yaml", "a: 1\nb: 2\n")
        self.file("specs/score-sheet/examples.yaml", "a: 1\n")
        self.commit("first")
        self.first = self.head()
        # 第一次：整輪
        self.out1 = os.path.join(self.tmp.name, "out1")
        everything = [P + "domain.*", P + "application.*"]
        self.result(self.out1, "examples__all", self.first, everything, [
            mutation("domain.reviewcase.A", 1, "KILLED", killing_test="ex#a"),
            mutation("domain.reviewcase.B", 1, "SURVIVED"),
            mutation("domain.scoresheet.C", 1, "KILLED", killing_test="ex#c"),
            mutation("domain.scoresheet.Gone", 1, "SURVIVED"),
        ])
        self.result(self.out1, "others__all", self.first, everything, [
            mutation("domain.reviewcase.A", 1, "KILLED", killing_test="t#a"),
            mutation("domain.reviewcase.B", 1, "KILLED", killing_test="t#b"),
            mutation("domain.scoresheet.C", 1, "SURVIVED"),
            mutation("domain.scoresheet.Gone", 1, "SURVIVED"),
        ])
        self.assertOk(run("merge_report.py", "--out", self.out1, "--root", self.root))
        self.assertOk(run("record.py", "--out", self.out1, "--root", self.root, "--note", "first"))
        self.first_record = os.path.join(self.root, "docs/harness/mutation-runs",
                                         os.listdir(os.path.join(self.root, "docs/harness/mutation-runs"))[0])
        self.commit("record")
        # 之後的改動：A 改了、Gone 刪了、review-case 的範例改了一行、score-sheet 只新增
        self.java("domain/reviewcase/A.java", "class A { int a() { return 2; } }")
        os.remove(os.path.join(self.root, MAIN + "domain/scoresheet/Gone.java"))
        self.file("specs/review-case/examples.yaml", "a: 1\nb: 3\n")
        self.file("specs/score-sheet/examples.yaml", "a: 1\nb: 2\n")
        self.commit("second")
        self.second = self.head()

    def tearDown(self):
        self.tmp.cleanup()

    # 工具 ---------------------------------------------------------------
    def git(self, *arguments):
        return subprocess.check_output(("git",) + arguments, cwd=self.root).decode().strip()

    def head(self):
        return self.git("rev-parse", "HEAD")

    def file(self, path, text):
        full = os.path.join(self.root, path)
        os.makedirs(os.path.dirname(full), exist_ok=True)
        with open(full, "w", encoding="utf-8", newline="\n") as out:
            out.write(text)

    def java(self, path, body):
        package = (P + path.rsplit("/", 1)[0].replace("/", ".")).rstrip(".")
        self.file(MAIN + path, "package %s;\n%s\n" % (package, body))

    def commit(self, message):
        self.git("add", "-A")
        self.git("commit", "-q", "-m", message)

    def result(self, directory, tag, commit, classes, mutations):
        os.makedirs(directory, exist_ok=True)
        with open(os.path.join(directory, tag + ".xml"), "w", encoding="utf-8") as out:
            out.write("<mutations>\n%s\n</mutations>\n" % "\n".join(mutations))
        with open(os.path.join(directory, tag + ".meta.json"), "w", encoding="utf-8") as out:
            json.dump({"commit": commit, "uncommitted_changes": False, "round": tag.split("__")[0],
                       "classes": classes}, out)

    def assertOk(self, completed):
        self.assertEqual(completed.returncode, 0, completed.stdout)
        return completed.stdout

    def plan(self, *extra):
        return run("plan.py", "--root", self.root, *extra)

    # plan.py ------------------------------------------------------------
    def test_plan_lists_changed_classes_in_every_round_and_spec_areas_in_examples(self):
        prefix = os.path.join(self.tmp.name, "next")
        output = self.assertOk(self.plan("--write", prefix))
        examples = read(self.tmp.name, "next-examples.batch")
        others = read(self.tmp.name, "next-others.batch")
        # A 改過：兩輪都跑。review-case 的範例改了：examples 輪加上套件有 reviewcase 的 B、D
        self.assertIn("domain %sdomain.reviewcase.A,%sdomain.reviewcase.A$*,%sdomain.reviewcase.B,"
                      % (P, P, P), examples)
        self.assertIn("application-reviewcase %sapplication.reviewcase.D," % P, examples)
        self.assertNotIn("scoresheet.C", examples)          # score-sheet 只新增，不用跑
        self.assertIn("domain %sdomain.reviewcase.A,%sdomain.reviewcase.A$*\n" % (P, P), others)
        self.assertIn("刪除的 1 個", output)

    def test_plan_lists_neighbors_commented_out(self):
        prefix = os.path.join(self.tmp.name, "next")
        self.assertOk(self.plan("--write", prefix))
        others = read(self.tmp.name, "next-others.batch")
        self.assertIn("#   domain.reviewcase.B：引用 domain.reviewcase.A", others)
        self.assertIn("# neighbors-domain %sdomain.reviewcase.B,%sdomain.reviewcase.B$*" % (P, P), others)

    def test_plan_suggests_a_full_round_when_the_executor_changes(self):
        self.file(TEST + "acceptance/ExampleRunner.java", "class ExampleRunner { }")
        self.commit("runner")
        output = self.assertOk(self.plan())
        self.assertIn("建議整輪：" + TEST + "acceptance/ExampleRunner.java", output)

    def test_plan_maps_a_changed_test_to_its_package_in_others(self):
        self.file(TEST + "domain/scoresheet/CTest.java", "class CTest { }")
        self.commit("test")
        prefix = os.path.join(self.tmp.name, "next")
        self.assertOk(self.plan("--write", prefix))
        self.assertIn("scoresheet.C", read(self.tmp.name, "next-others.batch"))
        self.assertNotIn("scoresheet.C", read(self.tmp.name, "next-examples.batch"))

    def test_plan_refuses_uncommitted_changes(self):
        self.java("domain/reviewcase/A.java", "class A { int a() { return 3; } }")
        self.assertNotEqual(self.plan().returncode, 0)

    def test_plan_without_records_asks_for_a_full_run(self):
        shutil.rmtree(os.path.join(self.root, "docs"))
        self.commit("no records")
        completed = self.plan()
        self.assertEqual(completed.returncode, 2, completed.stdout)
        self.assertIn("第一次要跑整輪", completed.stdout)

    # merge_report.py --base ---------------------------------------------
    def incremental_examples_run(self):
        out = os.path.join(self.tmp.name, "out2")
        self.result(out, "examples__domain", self.second, [P + "domain.reviewcase.A", P + "domain.reviewcase.A$*"],
                    [mutation("domain.reviewcase.A", 1, "SURVIVED")])
        return out

    def test_base_keeps_untouched_classes_replaces_rescanned_and_drops_deleted(self):
        out = self.incremental_examples_run()
        self.assertOk(run("merge_report.py", "--out", out, "--root", self.root, "--base", self.first_record))
        listed = {(r["class"], r["line"]): r for r in rows(out, "mutations.tsv")}
        self.assertNotIn(("domain.scoresheet.Gone", "1"), listed)
        a = listed[("domain.reviewcase.A", "1")]
        self.assertEqual((a["examples"], a["examples_commit"]), ("SURVIVED", self.second))
        # A 改過，others 輪這次沒有跑：舊結果過期，算沒有掃到
        self.assertEqual(a["others"], "NOT_SCANNED")
        c = listed[("domain.scoresheet.C", "1")]
        self.assertEqual((c["examples"], c["others"], c["examples_commit"]), ("KILLED", "SURVIVED", self.first))
        manifest = json.loads(read(out, "manifest.json"))
        self.assertEqual(manifest["base"]["stale"], {"others": 1})
        self.assertEqual(manifest["base"]["deleted_classes"], [P + "domain.scoresheet.Gone"])
        self.assertIn("## 增量：疊在上一次的紀錄上", read(out, "summary.md"))

    def test_base_from_a_commit_that_is_not_an_ancestor_is_refused(self):
        out = self.incremental_examples_run()
        self.git("checkout", "-q", "--orphan", "elsewhere")
        self.commit("unrelated")
        unrelated = self.head()
        for name in os.listdir(out):
            if name.endswith(".meta.json"):
                path = os.path.join(out, name)
                with open(path, encoding="utf-8") as source:
                    meta = json.load(source)
                meta["commit"] = unrelated
                with open(path, "w", encoding="utf-8") as target:
                    json.dump(meta, target)
        completed = run("merge_report.py", "--out", out, "--root", self.root, "--base", self.first_record)
        self.assertNotEqual(completed.returncode, 0)
        self.assertIn("不是這次", completed.stdout)

    def test_base_needs_the_scanned_classes_in_meta(self):
        out = self.incremental_examples_run()
        with open(os.path.join(out, "examples__domain.meta.json"), "w", encoding="utf-8") as target:
            json.dump({"commit": self.second, "uncommitted_changes": False, "round": "examples"}, target)
        completed = run("merge_report.py", "--out", out, "--root", self.root, "--base", self.first_record)
        self.assertNotEqual(completed.returncode, 0)

    # record.py ----------------------------------------------------------
    def test_record_appends_to_the_ledger_and_keeps_only_the_latest_state(self):
        out = self.incremental_examples_run()
        self.assertOk(run("merge_report.py", "--out", out, "--root", self.root, "--base", self.first_record))
        self.assertOk(run("record.py", "--out", out, "--root", self.root, "--note", "second"))
        records = os.path.join(self.root, "docs/harness/mutation-runs")
        ledger = rows(records, "ledger.tsv")
        self.assertEqual([(r["kind"], r["commit"], r["base_commit"], r["note"]) for r in ledger],
                         [("full", self.first, "", "first"), ("incremental", self.second, self.first, "second")])
        self.assertEqual(ledger[1]["stale"], "1")
        self.assertFalse(os.path.exists(os.path.join(self.first_record, "state.tsv")))
        self.assertTrue(os.path.exists(os.path.join(self.first_record, "summary.md")))
        latest = os.path.join(records, ledger[1]["directory"])
        self.assertTrue(os.path.exists(os.path.join(latest, "state.tsv")))

    def test_record_refuses_the_same_day_and_commit_twice(self):
        completed = run("record.py", "--out", self.out1, "--root", self.root)
        self.assertNotEqual(completed.returncode, 0)
        self.assertIn("已經存在", completed.stdout)


if __name__ == "__main__":
    unittest.main()
