#!/usr/bin/env python3
"""merge_report.py 的測試：在暫存目錄放最小的 pitest 結果，看彙整怎麼分類。

執行：python3 -m unittest discover -s scripts/mutation/tests -v
"""
import json
import os
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPT = os.path.join(HERE, "..", "merge_report.py")
P = "com.tzuchi.his.quality.inspection."


def mutation(cls, line, status, method="run", killing_test=""):
    return ('<mutation detected="%s" status="%s" numberOfTestsRun="3"><sourceFile>X.java</sourceFile>'
            "<mutatedClass>%s%s</mutatedClass><mutatedMethod>%s</mutatedMethod>"
            "<methodDescription>()V</methodDescription><lineNumber>%d</lineNumber>"
            "<mutator>org.pitest.mutationtest.engine.gregor.mutators.NegateConditionalsMutator</mutator>"
            "<indexes><index>5</index></indexes><blocks><block>1</block></blocks>"
            "<killingTest>%s</killingTest><description>negated conditional</description></mutation>"
            % ("true" if status != "SURVIVED" and status != "NO_COVERAGE" else "false", status, P, cls, method,
               line, killing_test))


def write(directory, tag, mutations, commit="aaa111", meta=True):
    os.makedirs(directory, exist_ok=True)
    with open(os.path.join(directory, tag + ".xml"), "w", encoding="utf-8") as out:
        out.write('<?xml version="1.0" encoding="UTF-8"?>\n<mutations>\n%s\n</mutations>\n' % "\n".join(mutations))
    if meta:
        with open(os.path.join(directory, tag + ".meta.json"), "w", encoding="utf-8") as out:
            json.dump({"commit": commit, "uncommitted_changes": False, "round": tag.split("__")[0]}, out)


def merge(directory, *extra):
    return subprocess.run([sys.executable, SCRIPT, "--out", directory] + list(extra),
                          stdout=subprocess.PIPE, stderr=subprocess.STDOUT, universal_newlines=True)


def read(directory, name):
    with open(os.path.join(directory, name), encoding="utf-8") as source:
        return source.read()


def rows(directory, name):
    lines = [line for line in read(directory, name).splitlines() if line and not line.startswith("#")]
    header = lines[0].split("\t")
    return [dict(zip(header, line.split("\t"))) for line in lines[1:]]


class UnreliableKills(unittest.TestCase):
    """逾時、記憶體不足、執行錯誤照 pitest 的算法算殺死，但要另外列出來：它們不是測試變紅。"""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.out = self.tmp.name
        write(self.out, "examples__domain", [
            mutation("domain.A", 10, "KILLED", killing_test="ex#1"),
            mutation("domain.A", 11, "TIMED_OUT"),
            mutation("domain.B$Inner", 12, "RUN_ERROR"),
            mutation("domain.C", 13, "SURVIVED"),
        ])
        write(self.out, "others__domain", [
            mutation("domain.A", 10, "KILLED", killing_test="t#1"),
            mutation("domain.A", 11, "SURVIVED"),
            mutation("domain.B$Inner", 12, "KILLED", killing_test="t#2"),
            mutation("domain.C", 13, "SURVIVED"),
        ])

    def tearDown(self):
        self.tmp.cleanup()

    def test_categories_still_count_them_as_killed(self):
        result = merge(self.out)
        self.assertEqual(result.returncode, 0, result.stdout)
        manifest = json.loads(read(self.out, "manifest.json"))
        self.assertEqual(manifest["categories"], {"兩邊都殺得掉": 2, "只有範例殺得掉": 1,
                                                  "只有其他測試殺得掉": 0, "都殺不掉": 1})

    def test_manifest_counts_raw_statuses_and_the_strict_reading(self):
        merge(self.out)
        manifest = json.loads(read(self.out, "manifest.json"))
        self.assertEqual(manifest["statuses"]["examples"],
                         {"KILLED": 1, "TIMED_OUT": 1, "RUN_ERROR": 1, "SURVIVED": 1})
        self.assertEqual(manifest["unreliable_kills"], {"examples": 2, "others": 0})
        # 把逾時與錯誤當成沒殺死：A:11 兩邊都沒殺，B:12 只剩其他測試
        self.assertEqual(manifest["categories_if_unreliable_not_killed"],
                         {"兩邊都殺得掉": 1, "只有範例殺得掉": 0, "只有其他測試殺得掉": 1, "都殺不掉": 2})

    def test_summary_shows_them(self):
        merge(self.out)
        summary = read(self.out, "summary.md")
        self.assertIn("## 靠逾時或執行錯誤算成殺死的", summary)
        self.assertIn("| `examples` | 3 | 1 | 0 | 75% | 2 |", summary)
        self.assertIn("| `examples` | 1 | 0 | 1 | 2 |", summary)

    def test_unreliable_tsv_lists_each_one_with_raw_status(self):
        merge(self.out)
        listed = rows(self.out, "unreliable.tsv")
        self.assertEqual([(r["class"], r["line"], r["examples"], r["others"]) for r in listed],
                         [("domain.A", "11", "TIMED_OUT", "SURVIVED"), ("domain.B$Inner", "12", "RUN_ERROR", "KILLED")])

    def test_mutations_tsv_lists_every_mutation_with_status_and_killing_test(self):
        merge(self.out)
        listed = rows(self.out, "mutations.tsv")
        self.assertEqual(len(listed), 4)
        first = listed[0]
        self.assertEqual((first["category"], first["class"], first["line"], first["examples"], first["others"],
                          first["examples_killing_test"], first["others_killing_test"]),
                         ("兩邊都殺得掉", "domain.A", "10", "KILLED", "KILLED", "ex#1", "t#1"))
        self.assertEqual(listed[1]["examples"], "TIMED_OUT")
        self.assertEqual(listed[1]["examples_killing_test"], "")

    def test_recheck_batch_file_names_the_outer_classes_per_round(self):
        merge(self.out)
        self.assertEqual(read(self.out, "recheck-examples.batch").split("\n")[-2],
                         "recheck %sdomain.A*,%sdomain.B*" % (P, P))
        self.assertFalse(os.path.exists(os.path.join(self.out, "recheck-others.batch")))

    def test_stale_batch_file_is_removed_when_nothing_is_unreliable(self):
        with open(os.path.join(self.out, "recheck-others.batch"), "w") as out:
            out.write("recheck x\n")
        merge(self.out)
        self.assertFalse(os.path.exists(os.path.join(self.out, "recheck-others.batch")))

    def test_confirmed_kill_wins_over_timeout_when_a_mutation_is_in_two_batches(self):
        write(self.out, "examples__extra", [mutation("domain.A", 11, "KILLED", killing_test="ex#9")])
        merge(self.out)
        manifest = json.loads(read(self.out, "manifest.json"))
        self.assertEqual(manifest["unreliable_kills"]["examples"], 1)

    def test_timeout_does_not_replace_a_confirmed_kill(self):
        write(self.out, "examples__extra", [mutation("domain.A", 10, "TIMED_OUT")])
        merge(self.out)
        manifest = json.loads(read(self.out, "manifest.json"))
        self.assertEqual(manifest["unreliable_kills"]["examples"], 2)


class Recheck(unittest.TestCase):
    """--recheck：另一個目錄裡重跑的結果，同一輪同一個變異以重跑的為準。"""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.out = self.tmp.name
        self.again = os.path.join(self.out, "recheck")
        write(self.out, "examples__domain", [
            mutation("domain.A", 10, "KILLED", killing_test="ex#1"),
            mutation("domain.A", 11, "TIMED_OUT"),
            mutation("domain.C", 13, "KILLED", killing_test="ex#flaky"),
        ])
        write(self.out, "others__domain", [
            mutation("domain.A", 10, "KILLED", killing_test="t#1"),
            mutation("domain.A", 11, "SURVIVED"),
            mutation("domain.C", 13, "SURVIVED"),
        ])

    def tearDown(self):
        self.tmp.cleanup()

    def test_recheck_result_replaces_the_original(self):
        write(self.again, "examples__recheck", [mutation("domain.A", 10, "KILLED", killing_test="ex#1"),
                                                mutation("domain.A", 11, "SURVIVED")])
        result = merge(self.out, "--recheck", self.again)
        self.assertEqual(result.returncode, 0, result.stdout)
        manifest = json.loads(read(self.out, "manifest.json"))
        self.assertEqual(manifest["categories"]["都殺不掉"], 1)
        self.assertEqual(manifest["unreliable_kills"]["examples"], 0)
        self.assertEqual(manifest["recheck"]["changed"], 1)
        survivors = rows(self.out, "survivors.tsv")
        self.assertIn(("domain.A", "11", "SURVIVED"), [(r["class"], r["line"], r["examples"]) for r in survivors])

    def test_summary_lists_what_changed_with_the_original_killing_test(self):
        write(self.again, "examples__recheck", [mutation("domain.C", 13, "SURVIVED")])
        merge(self.out, "--recheck", self.again)
        summary = read(self.out, "summary.md")
        self.assertIn("## 重跑後改判", summary)
        self.assertIn("| `examples` | `domain.C` | run | 13 | NegateConditionals | KILLED | SURVIVED | ex#flaky |", summary)

    def test_recheck_only_touches_its_own_round(self):
        write(self.again, "examples__recheck", [mutation("domain.A", 10, "SURVIVED")])
        merge(self.out, "--recheck", self.again)
        manifest = json.loads(read(self.out, "manifest.json"))
        # others 那一輪的 A:10 還是殺死
        self.assertEqual(manifest["categories"]["只有其他測試殺得掉"], 1)

    def test_recheck_from_another_commit_is_refused(self):
        write(self.again, "examples__recheck", [mutation("domain.A", 11, "SURVIVED")], commit="bbb222")
        result = merge(self.out, "--recheck", self.again)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("bbb222", result.stdout)

    def test_recheck_without_meta_is_refused(self):
        write(self.again, "examples__recheck", [mutation("domain.A", 11, "SURVIVED")], meta=False)
        result = merge(self.out, "--recheck", self.again)
        self.assertNotEqual(result.returncode, 0)

    def test_empty_recheck_directory_is_refused(self):
        os.makedirs(self.again)
        result = merge(self.out, "--recheck", self.again)
        self.assertNotEqual(result.returncode, 0)

    def test_recheck_of_mutations_the_main_run_never_saw_is_reported_not_merged(self):
        write(self.again, "examples__recheck", [mutation("domain.Z", 99, "SURVIVED")])
        result = merge(self.out, "--recheck", self.again)
        self.assertEqual(result.returncode, 0, result.stdout)
        manifest = json.loads(read(self.out, "manifest.json"))
        self.assertEqual(manifest["mutations"], 3)
        self.assertEqual(manifest["recheck"]["not_in_main_run"], 1)


if __name__ == "__main__":
    unittest.main()
