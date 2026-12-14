#!/usr/bin/env python3
"""spec_lint.py 的測試：每個案例在暫存目錄裡放一份最小的合格規格，再改壞一處。

執行：python3 -m unittest discover -s harness-core/tests -v
"""
import copy
import importlib.util
import os
import shutil
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("spec_lint", os.path.join(HERE, "..", "spec_lint.py"))
lint_module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(lint_module)

try:
    import yaml
except ImportError:      # pragma: no cover
    yaml = None

# 測試用的專案設定檔：操作者欄位刻意與 quality-inspection 相同，另外的測試再換成別的專案
PROFILE = """kind: spec-profile
profile_version: 1
actor_fields: { user: str, roles: str_list, hospital: str }
usecase_actor_fields: { roles: str_list }
error_categories: [denied, not_found, invalid_input, conflict, rule_violation]
guard_order:
  text: 角色 → 領域規則
  source: [{ decision: D-001 }]
"""
# profile_version 2（D-065 第 5 點）：spec_version 2 的規格需要它
PROFILE_V2 = PROFILE.replace("profile_version: 1", "profile_version: 2") + \
    'clock_start: "2026-11-19T09:00:00Z"\nlocal_time_zone: Asia/Taipei\n'
# 安裝 harness-core 的另一個專案：操作者是程式，錯誤分類也不同（D-064 第 6 點）
DEVICE_PROFILE = """kind: spec-profile
profile_version: 1
actor_fields: { program: str, user: str }
usecase_actor_fields: { program: str }
error_categories: [conflict, device_error]
guard_order: { text: 依呼叫順序 }
"""

MODEL = {
    "spec_version": 1, "kind": "aggregate", "name": "Sample",
    "enums": [{"name": "SampleStatus", "values": ["DRAFT", "ACTIVE"]}],
    "transitions": [{"id": "SM-T-01", "from": "DRAFT", "by": "ActivateSample", "to": "ACTIVE",
                     "status": "decided", "source": [{"decision": "D-001"}]}],
    "invariants": [{"id": "SM-INV-01", "text": "名稱不可為空", "status": "decided",
                    "source": [{"doc": "design/model.md", "section": "§1"}]}],
}
USECASES = {
    "spec_version": 1, "kind": "usecases", "aggregate": "Sample",
    "error_codes": [{"code": "ROLE_DENIED", "category": "denied"},
                    {"code": "INVALID_STATE_TRANSITION", "category": "conflict"}],
    "guards": [{"id": "SM-G-01", "when": "角色不符", "outcome": {"result": "REJECTED", "code": "ROLE_DENIED"},
                "status": "decided", "source": [{"design_decision": "DD-01"}]}],
    "usecases": [
        {"name": "CreateSample", "kind": "command", "guards": ["SM-G-01"],
         "rules": [{"id": "SM-CRT-S1", "when": "成功", "outcome": {"result": "SUCCESS"},
                    "status": "decided", "source": [{"example": "EX-001"}]}]},
        {"name": "ActivateSample", "kind": "command", "guards": ["SM-G-01"],
         "rules": [{"id": "SM-ACT-01", "when": "已啟用", "outcome": {"result": "REJECTED", "code": "INVALID_STATE_TRANSITION"},
                    "status": "decided", "source": [{"scenario": "TS-SM-001"}, {"rule": "SM-T-01"}]}]},
    ],
}
EXAMPLES = {
    "spec_version": 1, "kind": "examples", "aggregate": "Sample",
    "actors": {"m": {"user": "u", "roles": ["MANAGER"], "hospital": "H-01"}},
    "fixtures": {"draft": {"steps": [{"run": "CreateSample", "as": "m", "input": {}, "save": {"s": "sampleId"}}]}},
    "examples": [
        {"name": "creates", "basis": ["SM-CRT-S1", "SM-G-01", "SM-INV-01"],
         "when": {"run": "CreateSample", "as": "m", "input": {}}, "then": {"result": "SUCCESS"}},
        {"name": "activates_twice", "basis": ["SM-ACT-01", "SM-T-01"],
         "given": [{"use": "draft"}, {"run": "ActivateSample", "as": "m", "input": {"id": "${s}"}}],
         "when": {"run": "ActivateSample", "as": "m", "input": {"id": "${s}"}},
         "then": {"result": "REJECTED", "code": "INVALID_STATE_TRANSITION"}},
    ],
}


@unittest.skipIf(yaml is None, "需要 PyYAML")
class SpecLintTest(unittest.TestCase):

    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        # 路徑刻意不用 quality-inspection 的位置：檢查程式必須從清冊與參數讀，不能寫死
        self.write("law/manifest.txt", "@decision-log records/decisions.md\n@amendments law/amendments/\nlaw/ gate\n")
        self.write("records/decisions.md", "# 決策\n\n## D-001 — 第一條\n")
        self.write("design/model.md", "# 模型\n\n## DD-01 設計決策\n")
        self.write("acceptance/examples.md", "EX-001 與 TS-SM-001\n")
        self.write("specs/forbidden-vocabulary.txt", "# 測試用\n/api/\n\\w+Controller\\b\n")
        self.write("specs/spec-profile.yaml", PROFILE)
        self.model, self.usecases, self.examples = map(copy.deepcopy, (MODEL, USECASES, EXAMPLES))

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def write(self, rel, text):
        path = os.path.join(self.tmp, rel)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8", newline="\n") as f:
            f.write(text)

    def run_lint(self, folder="specs/sample", report_only=()):
        for name, doc in (("model.yaml", self.model), ("usecases.yaml", self.usecases), ("examples.yaml", self.examples)):
            self.write("%s/%s" % (folder, name), yaml.safe_dump(doc, allow_unicode=True, sort_keys=False))
        return self.lint_only(report_only)

    def lint_only(self, report_only=(), **options):
        options.setdefault("design_rel", "design")
        options.setdefault("testing_rel", "acceptance")
        passed, report = lint_module.lint(self.tmp, "specs", list(report_only), **options)
        return passed, "\n".join(report)

    def rule(self, rule_id):
        for doc in (self.model, self.usecases):
            stack = [doc]
            while stack:
                node = stack.pop()
                if isinstance(node, dict):
                    if node.get("id") == rule_id:
                        return node
                    stack.extend(node.values())
                elif isinstance(node, list):
                    stack.extend(node)
        raise KeyError(rule_id)

    # --- 合格 ---

    def test_valid_spec_passes(self):
        passed, report = self.run_lint()
        self.assertTrue(passed, report)
        self.assertIn("規則 5 條，問題 0 個", report)

    def test_empty_specs_dir_passes_but_says_nothing_was_evaluated(self):
        os.makedirs(os.path.join(self.tmp, "specs"), exist_ok=True)
        passed, report = lint_module.lint(self.tmp, "specs", [])
        report = "\n".join(report)
        self.assertTrue(passed, report)
        self.assertIn("沒有評估到任何東西", report)

    # --- 每一條格式規則 ---

    def test_wrong_spec_version_fails(self):
        self.model["spec_version"] = "0.1-draft"
        self.assertFalse(self.run_lint()[0])

    def test_duplicate_id_fails(self):
        self.rule("SM-INV-01")["id"] = "SM-T-01"
        passed, report = self.run_lint()
        self.assertFalse(passed, report)
        self.assertIn("id 重複", report)

    def test_malformed_id_fails(self):
        self.rule("SM-INV-01")["id"] = "invariant-1"
        self.assertFalse(self.run_lint()[0])

    def test_decided_rule_without_source_fails(self):
        del self.rule("SM-INV-01")["source"]
        self.assertFalse(self.run_lint()[0])

    def test_free_text_source_fails(self):
        self.rule("SM-INV-01")["source"] = ["domain-model.md §5.1"]
        self.assertFalse(self.run_lint()[0])

    def test_each_kind_of_dangling_source_fails(self):
        for kind, value in (("decision", "D-999"), ("design_decision", "DD-99"), ("doc", "docs/none.md"),
                            ("example", "EX-999"), ("scenario", "TS-XX-999"), ("rule", "SM-NONE-01")):
            with self.subTest(kind=kind):
                self.setUp()
                self.rule("SM-INV-01")["source"] = [{kind: value}]
                passed, report = self.run_lint()
                self.assertFalse(passed, report)
                self.assertIn("source 指向不存在的 %s" % kind, report)

    def test_unknown_status_fails(self):
        self.rule("SM-INV-01")["status"] = "draft"
        self.assertFalse(self.run_lint()[0])

    def test_proposed_rule_needs_an_existing_question(self):
        rule = self.rule("SM-ACT-01")
        rule["status"] = "proposed"
        del rule["source"]
        self.assertFalse(self.run_lint()[0])                       # 沒有 question
        rule["question"] = "Q-01"
        self.assertFalse(self.run_lint()[0])                       # 沒有 OPEN-QUESTIONS.md
        self.write("specs/sample/OPEN-QUESTIONS.md", "# 待決\n\n### Q-01 已經啟用時怎麼辦？\n")
        passed, report = self.run_lint()
        self.assertTrue(passed, report)
        self.assertIn("basis 含 proposed 規則 SM-ACT-01", report)  # 只列出，不擋

    def test_rejected_without_code_or_with_undefined_code_fails(self):
        outcome = self.rule("SM-ACT-01")["outcome"]
        del outcome["code"]
        self.assertFalse(self.run_lint()[0])
        outcome["code"] = "NOT_DEFINED"
        passed, report = self.run_lint()
        self.assertFalse(passed, report)
        self.assertIn("沒有定義在 error_codes", report)

    def test_unknown_result_fails(self):
        self.rule("SM-CRT-S1")["outcome"] = {"result": "SUCCESS_OR_REJECTED"}
        self.assertFalse(self.run_lint()[0])

    def test_error_code_category_must_be_known(self):
        self.usecases["error_codes"][0]["category"] = "403"
        self.assertFalse(self.run_lint()[0])

    def test_usecase_referencing_unknown_guard_fails(self):
        self.usecases["usecases"][0]["guards"] = ["SM-G-99"]
        self.assertFalse(self.run_lint()[0])

    def test_forbidden_vocabulary_fails(self):
        self.rule("SM-INV-01")["text"] = "由 SampleController 檢查"
        passed, report = self.run_lint()
        self.assertFalse(passed, report)
        self.assertIn("出現實作詞彙「SampleController」", report)

    def test_example_basis_must_exist(self):
        self.examples["examples"][0]["basis"].append("SM-NONE-01")
        self.assertFalse(self.run_lint()[0])

    def test_example_without_basis_fails(self):
        self.examples["examples"][0]["basis"] = []
        self.assertFalse(self.run_lint()[0])

    def test_running_an_unspecified_usecase_needs_a_needs_entry(self):
        self.examples["examples"][0]["given"] = [{"run": "BindScoreSheet", "as": "m", "input": {}}]
        self.assertFalse(self.run_lint()[0])
        self.examples["examples"][0]["needs"] = ["BindScoreSheet"]
        self.assertTrue(self.run_lint()[0])

    def test_observation_steps_are_checked_like_other_steps(self):
        self.examples["examples"][0]["observe"] = [
            {"run": "GetSampleDetial", "as": "m", "input": {}, "expect": {"result": "SUCCESS"}}]
        passed, report = self.run_lint()
        self.assertFalse(passed, report)
        self.assertIn("GetSampleDetial", report)
        self.examples["examples"][0]["needs"] = ["GetSampleDetial"]
        self.assertTrue(self.run_lint()[0])

    def test_unknown_fixture_in_an_observation_step_fails(self):
        self.examples["examples"][0]["observe"] = [{"use": "no_such_fixture"}]
        self.assertFalse(self.run_lint()[0])

    def test_unknown_fixture_fails(self):
        self.examples["examples"][1]["given"][0] = {"use": "no_such_fixture"}
        self.assertFalse(self.run_lint()[0])

    def test_uncovered_rules_are_listed_not_blocked(self):
        self.examples["examples"].pop(1)
        passed, report = self.run_lint()
        self.assertTrue(passed, report)
        self.assertIn("沒有任何範例涵蓋的規則（2）：SM-ACT-01、SM-T-01", report)

    def test_missing_file_fails(self):
        self.run_lint()
        os.remove(os.path.join(self.tmp, "specs/sample/examples.yaml"))
        passed, report = self.lint_only()
        self.assertFalse(passed, report)

    def test_ids_inside_example_inputs_are_not_rules(self):
        # 範例的輸入裡有 id 欄位很常見，不能被當成規則
        self.examples["examples"][1]["when"]["input"] = {"id": "${s}"}
        passed, report = self.run_lint()
        self.assertTrue(passed, report)
        self.assertIn("規則 5 條", report)

    # --- Copilot 審查（PR #19）補的案例 ---

    def test_decision_log_location_comes_from_the_manifest(self):
        self.write("law/manifest.txt", "@decision-log elsewhere/log.md\n@amendments law/amendments/\nlaw/ gate\n")
        self.write("elsewhere/log.md", "## D-001\n")
        self.assertTrue(self.run_lint()[0])
        os.remove(os.path.join(self.tmp, "elsewhere/log.md"))
        with self.assertRaises(lint_module.NotEvaluated):
            self.run_lint()

    def test_manifest_without_decision_log_is_not_evaluated(self):
        self.write("law/manifest.txt", "@amendments law/amendments/\nlaw/ gate\n")
        with self.assertRaises(lint_module.NotEvaluated):
            self.run_lint()

    def test_unconfigured_document_dirs_fail_the_sources_that_need_them(self):
        self.run_lint()
        passed, report = self.lint_only(design_rel=None, testing_rel=None)
        self.assertFalse(passed, report)
        self.assertIn("沒有設定 --design-docs", report)
        self.assertIn("沒有設定 --testing-docs", report)

    def test_missing_forbidden_vocabulary_is_not_evaluated(self):
        os.remove(os.path.join(self.tmp, "specs/forbidden-vocabulary.txt"))
        with self.assertRaises(lint_module.NotEvaluated):
            self.run_lint()

    def test_non_string_id_fails(self):
        self.usecases["usecases"][0]["rules"].append(
            {"id": 123, "when": "x", "outcome": {"result": "SUCCESS"}, "status": "decided"})
        passed, report = self.run_lint()
        self.assertFalse(passed, report)
        self.assertIn("id 必須是字串", report)

    def test_guard_and_usecase_rule_need_an_outcome(self):
        for target in ("SM-G-01", "SM-ACT-01"):
            self.setUp()
            del self.rule(target)["outcome"]
            passed, report = self.run_lint()
            self.assertFalse(passed, report)
            self.assertIn("%s：前置檢查與 use case 的規則必須有 outcome" % target, report)
        # 不變量與轉移沒有 outcome 是正常的（合格的樣本本來就沒有）
        self.setUp()
        self.assertTrue(self.run_lint()[0])

    def test_malformed_values_are_reported_not_crashed(self):
        cases = [
            lambda: self.examples.__setitem__("fixtures", ["draft"]),
            lambda: self.rule("SM-ACT-01").__setitem__("outcome", {"result": ["SUCCESS", "REJECTED"]}),
            lambda: self.rule("SM-ACT-01").__setitem__("outcome", {"result": "REJECTED", "code": ["A"]}),
            lambda: self.examples["examples"][0].__setitem__("basis", "SM-CRT-S1"),
            lambda: self.examples["examples"][0].__setitem__("basis", [["SM-CRT-S1"]]),
            lambda: self.examples["examples"][1].__setitem__("given", {"use": "draft"}),
            lambda: self.examples["examples"][1]["given"].__setitem__(0, {"use": ["draft"]}),
            lambda: self.examples["examples"][0]["when"].__setitem__("run", ["CreateSample"]),
            lambda: self.examples["examples"][0].__setitem__("needs", [{"x": 1}]),
            lambda: self.usecases.__setitem__("error_codes", 5),
            lambda: self.usecases["error_codes"][0].__setitem__("code", ["ROLE_DENIED"]),
            lambda: self.usecases["usecases"][0].__setitem__("name", ["CreateSample"]),
            lambda: self.usecases["usecases"][0].__setitem__("guards", "SM-G-01"),
            lambda: self.usecases["usecases"][0].__setitem__("guards", [["SM-G-01"]]),
        ]
        for index, mutate in enumerate(cases):
            for folder, report_only, expect_pass in (("specs/sample", (), False),
                                                     ("spec-draft/sample", ["spec-draft"], True)):
                with self.subTest(case=index, folder=folder):
                    self.setUp()
                    os.makedirs(os.path.join(self.tmp, "specs"), exist_ok=True)
                    mutate()
                    passed, report = self.run_lint(folder=folder, report_only=report_only)
                    self.assertEqual(passed, expect_pass, report)
                    self.assertIn("[問題]", report)

    # --- 只列出的目錄 ---

    def test_report_only_folder_lists_problems_without_failing(self):
        os.makedirs(os.path.join(self.tmp, "specs"), exist_ok=True)
        del self.rule("SM-INV-01")["source"]
        passed, report = self.run_lint(folder="spec-draft/sample", report_only=["spec-draft"])
        self.assertTrue(passed, report)
        self.assertIn("spec-draft/sample（只列出）", report)
        self.assertIn("[問題]", report)

    def write_draft_rule(self, rule_id="DR-INV-01", source=None):
        draft = {"spec_version": 1, "kind": "aggregate", "name": "Draft",
                 "invariants": [{"id": rule_id, "text": "草稿規則", "status": "decided",
                                 "source": source or [{"decision": "D-001"}]}]}
        self.write("spec-draft/other/model.yaml", yaml.safe_dump(draft, allow_unicode=True, sort_keys=False))

    def test_strict_spec_cannot_cite_a_draft_only_rule(self):
        self.write_draft_rule()
        self.rule("SM-ACT-01")["source"].append({"rule": "DR-INV-01"})
        passed, report = self.run_lint(report_only=["spec-draft"])
        self.assertFalse(passed, report)
        self.assertIn("source 指向不存在的 rule：DR-INV-01", report)

    def test_strict_example_cannot_use_a_draft_only_rule_as_basis(self):
        self.write_draft_rule()
        self.examples["examples"][0]["basis"].append("DR-INV-01")
        passed, report = self.run_lint(report_only=["spec-draft"])
        self.assertFalse(passed, report)
        self.assertIn("basis 引用了不存在的規則 DR-INV-01", report)

    def test_draft_may_cite_a_strict_rule(self):
        self.write_draft_rule(source=[{"rule": "SM-INV-01"}])
        passed, report = self.run_lint(report_only=["spec-draft"])
        self.assertTrue(passed, report)
        self.assertNotIn("指向不存在的 rule", report)

    def test_proposed_rule_in_another_aggregate_is_noted_and_coverage_counts_across_aggregates(self):
        self.run_lint(folder="specs/one")
        other = copy.deepcopy(MODEL)
        other["transitions"] = [{"id": "OT-T-01", "from": "DRAFT", "by": "ActivateSample", "to": "ACTIVE",
                                 "status": "proposed", "question": "Q-01"}]
        other["invariants"] = []
        self.write("specs/two/OPEN-QUESTIONS.md", "### Q-01\n")
        # 轉移的 by 要是同目錄的 use case（D-063 第 5 點）
        two_usecases = {"spec_version": 1, "kind": "usecases", "usecases": [{"name": "ActivateSample"}]}
        for name, doc in (("model.yaml", other), ("usecases.yaml", two_usecases),
                          ("examples.yaml", {"spec_version": 1, "kind": "examples"})):
            self.write("specs/two/%s" % name, yaml.safe_dump(doc, allow_unicode=True, sort_keys=False))
        self.examples["examples"][0]["basis"].append("OT-T-01")
        passed, report = self.run_lint(folder="specs/one")
        self.assertTrue(passed, report)
        self.assertIn("basis 含 proposed 規則 OT-T-01", report)
        self.assertNotIn("OT-T-01、", report.split("specs/two")[1].split("\n\n")[0] + "、")
        self.assertNotIn("沒有任何範例涵蓋的規則（1）：OT-T-01", report)

    def test_duplicate_ids_across_aggregates_fail(self):
        self.run_lint(folder="specs/one")
        passed, report = self.run_lint(folder="specs/two")
        self.assertFalse(passed, report)
        self.assertIn("與另一個 aggregate 重複", report)

    # --- D-063 第 2 點：封閉結構 ---

    def test_unknown_field_in_then_fails(self):
        # 試寫時的寫法：then 多出來的鍵，v1 的檢查與執行器都不理，讀的人卻會以為驗證過
        self.examples["examples"][1]["then"]["not_called"] = ["sendPin"]
        passed, report = self.run_lint()
        self.assertFalse(passed, report)
        self.assertIn("examples.yaml examples[activates_twice].then：不認得的欄位 not_called", report)

    def test_unknown_field_in_a_step_fails(self):
        self.examples["examples"][1]["given"].append({"clock": {"advance": "15s"}})
        passed, report = self.run_lint()
        self.assertFalse(passed, report)
        self.assertIn("given[2]：不認得的欄位 clock", report)

    def test_unknown_field_in_each_file_fails(self):
        for target, mutate in (
                ("model.yaml", lambda: self.rule("SM-INV-01").__setitem__("severity", "high")),
                ("usecases.yaml", lambda: self.rule("SM-ACT-01")["outcome"].__setitem__("resource", "FAULTED")),
                ("usecases.yaml", lambda: self.usecases["usecases"][0].__setitem__("timeout", "15s")),
                ("examples.yaml", lambda: self.examples.__setitem__("ports", {})),
                ("model.yaml", lambda: self.rule("SM-INV-01")["source"][0].__setitem__("page", 3))):
            with self.subTest(target=target):
                self.setUp()
                mutate()
                passed, report = self.run_lint()
                self.assertFalse(passed, report)
                self.assertIn("[問題] %s" % target, report)
                self.assertIn("不認得的欄位", report)

    def test_note_is_allowed_at_any_level(self):
        self.model["note"] = "最上層"
        self.rule("SM-INV-01")["note"] = "規則"
        self.rule("SM-INV-01")["source"][0]["note"] = "出處"
        self.examples["examples"][0]["note"] = "範例"
        self.examples["examples"][0]["when"]["note"] = "步驟"
        self.examples["examples"][0]["then"]["note"] = "結果"
        passed, report = self.run_lint()
        self.assertTrue(passed, report)

    def test_note_must_be_text(self):
        self.rule("SM-INV-01")["note"] = {"x": 1}
        passed, report = self.run_lint()
        self.assertFalse(passed, report)
        self.assertIn("note：必須是字串", report)

    def test_wrong_types_fail(self):
        for mutate, message in (
                (lambda: self.model.__setitem__("attributes", [{"name": "n", "type": "text", "required": "yes"}]),
                 "required：必須是布林"),
                (lambda: self.usecases["usecases"][0].__setitem__("kind", "event"), "必須是 command、query 其中之一"),
                (lambda: self.examples["examples"][0]["then"].__setitem__("result", "OK"),
                 "必須是 REJECTED、SUCCESS 其中之一"),
                (lambda: self.model.__setitem__("enums", {"SampleStatus": ["DRAFT", "ACTIVE"]}), "enums：必須是清單"),
                (lambda: self.usecases["usecases"][0].__setitem__("input", {"name": "text"}), "input：必須是清單")):
            with self.subTest(message=message):
                self.setUp()
                mutate()
                passed, report = self.run_lint()
                self.assertFalse(passed, report)
                self.assertIn(message, report)

    def test_fields_already_in_use_are_accepted(self):
        # D-063 第 2、3 點：照現有規格收錄的欄位（含標為「待改寫」的四項），v1.1 照樣接受
        self.model.update({
            "term": "樣本", "identity": {"name": "sampleId", "type": "id", "assigned_by": "system"},
            "sources": [{"decision": "D-001"}], "terminal_states": ["ACTIVE"],
            "deferred_attributes": ["x"], "deferred_behaviors": ["y"],
            "attributes": [{"name": "score", "type": "int", "required": False, "initial": 0, "mutable": False,
                            "external": False, "range": [1, 10], "assigned_by": "system"}],
            "entities": [{"name": "Part", "term": "部分", "attributes": [{"name": "n", "type": "int", "initial": []}]}],
        })
        self.rule("SM-INV-01")["enforced_by"] = "另一支 use case"
        usecase = self.usecases["usecases"][0]
        usecase.update({"summary": "建立", "actor": {"roles": ["MANAGER"]}, "input_note": "說明",
                        "input": [{"name": "title", "type": "text", "required": True}],
                        "guard_exceptions": [{"guard": "SM-G-01", "text": "例外", "status": "decided",
                                              "source": [{"decision": "D-001"}]}],
                        "success": {"state": [], "emits": [{"event": "SampleCreated", "status": "decided",
                                                            "source": [{"decision": "D-001"}]}],
                                    "output": [{"name": "sampleId", "type": "id"}]}})
        self.usecases["usecases"].append({"name": "GetSample", "kind": "query", "guards": [],
                                          "output": {"status": "decided", "source": [{"decision": "D-001"}],
                                                     "fields": [{"name": "sampleId", "type": "id"}]}})
        self.usecases["input_types"] = {"ItemInput": [{"name": "code", "type": "text", "required": True}]}
        self.rule("SM-ACT-01")["outcome"]["no_change"] = True
        self.examples["examples"][0]["derived_from"] = ["EX-001"]
        self.examples["not_covered"] = [{"rules": ["SM-INV-01"], "reason": "x"}, {"item": "emits", "reason": "y"}]
        passed, report = self.run_lint()
        self.assertTrue(passed, report)

    def test_present_null_values_fail_except_where_any_value_is_allowed(self):
        # #109 review：寫了但值是 null，會繞過型別檢查
        for mutate, where in (
                (lambda: self.rule("SM-T-01").__setitem__("from", None), "transitions[SM-T-01].from"),
                (lambda: self.usecases["usecases"][0].__setitem__("kind", None), "usecases[CreateSample].kind"),
                (lambda: self.model.__setitem__("attributes", [{"name": "n", "type": "text", "required": None}]),
                 "attributes[n].required"),
                (lambda: self.examples["examples"][1].__setitem__("given", None), "examples[activates_twice].given"),
                (lambda: self.rule("SM-INV-01").__setitem__("note", None), "invariants[SM-INV-01].note")):
            with self.subTest(where=where):
                self.setUp()
                mutate()
                passed, report = self.run_lint()
                self.assertFalse(passed, report)
                self.assertIn("%s：不可以是 null" % where, report)

    def test_null_is_still_allowed_where_any_value_is(self):
        self.model["attributes"] = [{"name": "n", "type": "int?", "initial": None}]
        self.examples["examples"][0]["observe"] = [
            {"run": "CreateSample", "as": "m", "input": {"title": None},
             "expect": {"result": "SUCCESS", "output": {"threshold": None}}}]
        passed, report = self.run_lint()
        self.assertTrue(passed, report)

    def test_yaml_boolean_keys_are_explained(self):
        self.run_lint()
        path = os.path.join(self.tmp, "specs/sample/examples.yaml")
        with open(path, encoding="utf-8") as f:
            text = f.read()
        with open(path, "w", encoding="utf-8") as f:
            f.write(text.replace("  given:\n", "  given:\n  - port: CardModule\n    on: closeModule\n", 1))
        passed, report = self.lint_only()
        self.assertFalse(passed, report)
        self.assertIn("True（YAML 把 on、yes 之類的鍵讀成布林或數字）", report)
        self.assertNotIn("結構：內容的型別不合法", report)

    # --- D-063 第 4 點：分辨不了情境的範例 ---

    def duplicate_of_example(self, index, **changes):
        twin = copy.deepcopy(self.examples["examples"][index])
        twin["name"] = "twin"
        twin["basis"] = ["SM-INV-01"]
        twin.update(changes)
        self.examples["examples"].append(twin)

    def test_same_situation_with_different_then_fails(self):
        self.duplicate_of_example(1, then={"result": "SUCCESS"})
        passed, report = self.run_lint()
        self.assertFalse(passed, report)
        self.assertIn("examples.yaml twin：given、when 與範例 activates_twice 相同，then 卻不同", report)

    def test_fixtures_are_expanded_before_comparing(self):
        # 一個用 fixture、一個把同樣的步驟寫開：情境相同
        steps = copy.deepcopy(self.examples["fixtures"]["draft"]["steps"]) + \
            [copy.deepcopy(self.examples["examples"][1]["given"][1])]
        self.duplicate_of_example(1, given=steps, then={"result": "SUCCESS"})
        passed, report = self.run_lint()
        self.assertFalse(passed, report)
        self.assertIn("then 卻不同", report)

    def test_notes_and_names_do_not_make_situations_different(self):
        self.duplicate_of_example(0, then={"result": "REJECTED", "code": "ROLE_DENIED"},
                                  derived_from=["EX-001"], note="不同的說明")
        self.examples["examples"][-1]["when"]["note"] = "步驟的說明"
        passed, report = self.run_lint()
        self.assertFalse(passed, report)
        self.assertIn("then 卻不同", report)

    def test_different_input_is_a_different_situation(self):
        self.duplicate_of_example(0, then={"result": "REJECTED", "code": "ROLE_DENIED"})
        self.examples["examples"][-1]["when"]["input"] = {"title": "另一個"}
        passed, report = self.run_lint()
        self.assertTrue(passed, report)

    def test_identical_examples_are_listed_not_blocked(self):
        self.duplicate_of_example(0)
        passed, report = self.run_lint()
        self.assertTrue(passed, report)
        self.assertIn("twin：given、when、then、observe 都與範例 creates 相同", report)

    def test_same_then_with_different_observation_is_not_listed(self):
        self.duplicate_of_example(0, observe=[{"run": "CreateSample", "as": "m", "input": {},
                                               "expect": {"result": "SUCCESS"}}])
        passed, report = self.run_lint()
        self.assertTrue(passed, report)
        self.assertNotIn("twin：", report)

    def test_fixture_cycles_do_not_hang(self):
        self.examples["fixtures"]["loop"] = {"steps": [{"use": "loop"}]}
        self.duplicate_of_example(0, given=[{"use": "loop"}], then={"result": "SUCCESS"})
        self.examples["examples"][0]["given"] = [{"use": "loop"}]
        self.examples["examples"][-1]["then"] = {"result": "REJECTED", "code": "ROLE_DENIED"}
        passed, report = self.run_lint()
        self.assertFalse(passed, report)
        self.assertIn("then 卻不同", report)

    # --- D-063 第 5 點：引用完整性 ---

    def test_guard_exception_must_name_one_of_the_usecases_own_guards(self):
        self.usecases["guards"].append({"id": "SM-G-02", "when": "院區不符",
                                        "outcome": {"result": "REJECTED", "code": "ROLE_DENIED"},
                                        "status": "decided", "source": [{"decision": "D-001"}]})
        usecase = self.usecases["usecases"][0]
        usecase["guard_exceptions"] = [{"guard": "SM-G-02", "text": "例外", "status": "decided",
                                        "source": [{"decision": "D-001"}]}]
        passed, report = self.run_lint()
        self.assertFalse(passed, report)
        self.assertIn("guard SM-G-02 不在這支 use case 的 guards 裡", report)
        usecase["guards"].append("SM-G-02")
        passed, report = self.run_lint()
        self.assertTrue(passed, report)

    def test_transition_by_must_be_a_usecase_in_the_same_folder(self):
        self.rule("SM-T-01")["by"] = "PublishSample"
        passed, report = self.run_lint()
        self.assertFalse(passed, report)
        self.assertIn("model.yaml SM-T-01：by 必須是同目錄 usecases.yaml 的 use case", report)

    def test_transition_states_must_belong_to_one_enum(self):
        self.model["enums"].append({"name": "Other", "values": ["ARCHIVED"]})
        self.rule("SM-T-01")["to"] = "ARCHIVED"
        passed, report = self.run_lint()
        self.assertFalse(passed, report)
        self.assertIn("必須都是同一個列舉的值", report)

    def test_terminal_states_must_belong_to_the_state_enum(self):
        self.model["terminal_states"] = ["CLOSED"]
        passed, report = self.run_lint()
        self.assertFalse(passed, report)
        self.assertIn("必須都是同一個列舉的值", report)
        self.model["terminal_states"] = ["ACTIVE"]
        self.assertTrue(self.run_lint()[0])

    def test_states_without_any_enums_fail(self):
        # #109 review：沒寫 enums 時，欄位表不會報，狀態的核對不能就此略過
        del self.model["enums"]
        passed, report = self.run_lint()
        self.assertFalse(passed, report)
        self.assertIn("有轉移或 terminal_states，卻沒有 enums", report)
        self.model["transitions"] = []
        self.rule("SM-ACT-01")["source"] = [{"scenario": "TS-SM-001"}]
        self.examples["examples"][1]["basis"] = ["SM-ACT-01"]
        self.model["terminal_states"] = ["ACTIVE"]
        passed, report = self.run_lint()
        self.assertFalse(passed, report)
        self.assertIn("卻沒有 enums", report)
        self.model["terminal_states"] = []
        passed, report = self.run_lint()
        self.assertTrue(passed, report)            # 沒有狀態要核對時，不需要 enums

    def test_transition_without_from_fails(self):
        del self.rule("SM-T-01")["from"]
        passed, report = self.run_lint()
        self.assertFalse(passed, report)
        self.assertIn("SM-T-01：缺少 from", report)

    # --- D-063 第 6 點：回歸樣本（docs/harness/10-spec-format.md 第五節的試寫）---

    def lint_trial(self, version):
        source = os.path.join(HERE, "fixtures", "spec-format-trial", version)
        shutil.copytree(source, os.path.join(self.tmp, "trial"))
        # 試寫是本專案的草稿，用與本專案相同的設定檔（D-064）
        self.write("trial/spec-profile.yaml", PROFILE)
        passed, report = lint_module.lint(self.tmp, "trial", [])
        return passed, "\n".join(report)

    def test_trial_strict_draft_is_blocked_for_its_hollow_examples(self):
        # v1 判它零問題：成功與被拒絕的範例 given、when 一字不差
        passed, report = self.lint_trial("strict")
        self.assertFalse(passed, report)
        self.assertEqual(report.count("then 卻不同"), 2, report)
        self.assertIn("rejects_when_another_process_holds_the_lock：given、when 與範例 signs_once_and_releases_the_lock 相同", report)
        self.assertIn("mismatched_card_never_sends_pin：given、when 與範例 signs_once_and_releases_the_lock 相同", report)
        self.assertNotIn("結構：內容的型別不合法", report)

    def test_trial_extended_draft_is_blocked_for_each_invented_field(self):
        # 試寫結果二的前 7 列；第 8 列（實作詞彙）不在 v1.1 的範圍
        passed, report = self.lint_trial("ext")
        self.assertFalse(passed, report)
        for expected in (
                "outcome：必須是對應表",                                    # 一條規則兩個結果（v1 已擋）
                "rules[HC-USE-03].outcome：不認得的欄位 resource",            # 第二個面向
                "then：不認得的欄位 calls、not_called、resource",             # 呼叫的順序、未呼叫
                "then：不認得的欄位 resource、call_count",                    # 次數
                "examples[ext_lock_held_by_other_process].then：不認得的欄位 output",   # 拒絕時帶資料
                "given[0]：不認得的欄位 port",                               # 外部的替身
                "given[0]：不認得的欄位 process、holds",                      # 第二個行程
                "given[1]：不認得的欄位 clock"):                             # 固定時鐘
            with self.subTest(expected=expected):
                self.assertIn(expected, report)
        self.assertNotIn("結構：內容的型別不合法", report)


    # --- 專案設定檔（D-064）---

    def use_device_profile(self):
        """iccard 的寫法：操作者是程式，沒有角色與院區。"""
        self.write("specs/spec-profile.yaml", DEVICE_PROFILE)
        self.examples["actors"] = {"m": {"program": "iccard-localserver", "user": "doctor-1"}}
        self.usecases["error_codes"] = [{"code": "ROLE_DENIED", "category": "device_error"},
                                        {"code": "INVALID_STATE_TRANSITION", "category": "conflict"}]

    def test_program_actor_is_rejected_by_this_projects_profile(self):
        self.examples["actors"] = {"m": {"program": "iccard-localserver", "user": "doctor-1"}}
        passed, report = self.run_lint()
        self.assertFalse(passed, report)
        self.assertIn("actors.m：不認得的欄位 program", report)

    def test_another_projects_profile_accepts_its_own_actors_and_categories(self):
        self.use_device_profile()
        self.usecases["usecases"][0]["actor"] = {"program": "iccard-localserver"}
        passed, report = self.run_lint()
        self.assertTrue(passed, report)

    def test_another_projects_profile_rejects_fields_it_does_not_list(self):
        self.use_device_profile()
        self.examples["actors"]["m"]["hospital"] = "H-01"
        self.usecases["usecases"][0]["actor"] = {"roles": ["MANAGER"]}
        self.usecases["error_codes"][1]["category"] = "denied"
        passed, report = self.run_lint()
        self.assertFalse(passed, report)
        self.assertIn("actors.m：不認得的欄位 hospital", report)
        self.assertIn("actor：不認得的欄位 roles", report)
        self.assertIn("category 必須是 conflict、device_error 其中一種", report)

    def test_profile_field_types_are_checked(self):
        self.examples["actors"]["m"]["roles"] = "MANAGER"
        passed, report = self.run_lint()
        self.assertFalse(passed, report)
        self.assertIn("actors.m.roles：必須是清單", report)

    def test_missing_profile_is_not_evaluated(self):
        os.remove(os.path.join(self.tmp, "specs/spec-profile.yaml"))
        with self.assertRaises(lint_module.NotEvaluated) as caught:
            self.run_lint()
        self.assertIn("找不到 spec-profile.yaml", str(caught.exception))

    def test_each_missing_profile_item_is_not_evaluated(self):
        for key in ("actor_fields", "usecase_actor_fields", "error_categories", "guard_order"):
            with self.subTest(key=key):
                doc = yaml.safe_load(PROFILE)
                del doc[key]
                self.write("specs/spec-profile.yaml", yaml.safe_dump(doc, allow_unicode=True))
                with self.assertRaises(lint_module.NotEvaluated) as caught:
                    self.run_lint()
                self.assertIn("缺少 %s" % key, str(caught.exception))

    def test_invalid_profiles_are_not_evaluated(self):
        cases = {
            "不認得的欄位": PROFILE + "extra: 1\n",
            "必須是 str、str_list 其中之一": PROFILE.replace("hospital: str", "hospital: int"),
            "error_categories 不可以是空的": PROFILE.replace("[denied, not_found, invalid_input, conflict, rule_violation]", "[]"),
            "error_categories 有重複的值": PROFILE.replace("[denied, not_found", "[denied, denied"),
            "guard_order 的出處 D-999 不在決策紀錄裡": PROFILE.replace("D-001", "D-999"),
            "guard_order 必須有 text": PROFILE.replace("text: 角色 → 領域規則", "text: ''"),
            "kind 必須是 spec-profile": PROFILE.replace("kind: spec-profile", "kind: profile"),
            "profile_version 必須是 1 或 2": PROFILE.replace("profile_version: 1", "profile_version: 3"),
            # profile_version 2 多兩項必填（D-065 第 5 點）
            "缺少 clock_start；缺少 local_time_zone": PROFILE.replace("profile_version: 1", "profile_version: 2"),
            "clock_start 必須是帶時區的 ISO 8601 時間": PROFILE_V2.replace("09:00:00Z", "09:00:00"),
            "local_time_zone 必須是 UTC 或": PROFILE_V2.replace("Asia/Taipei", "+08:00"),
            # profile_version 1 不認得這兩項：要用就要升版
            "不認得的欄位 clock_start": PROFILE + 'clock_start: "2026-11-19T09:00:00Z"\n',
            "讀不進來": "kind: [\n",
            "最上層必須是對應表": "- a\n",
        }
        for expected, text in cases.items():
            with self.subTest(expected=expected):
                self.write("specs/spec-profile.yaml", text)
                with self.assertRaises(lint_module.NotEvaluated) as caught:
                    self.run_lint()
                self.assertIn(expected, str(caught.exception))

    def test_version_1_specs_pass_under_a_version_2_profile(self):
        self.write("specs/spec-profile.yaml", PROFILE_V2)
        passed, report = self.run_lint()
        self.assertTrue(passed, report)
        self.assertIn("規則 5 條，問題 0 個", report)


@unittest.skipIf(yaml is None, "需要 PyYAML")
class ConflictMarkerTest(unittest.TestCase):
    """合併衝突的標記不得留在文字檔裡（D-116）。
    標記用乘法組出來，這個檔案本身才不會被判成有標記。"""

    OURS = "<" * 7 + " HEAD"
    MIDDLE = "=" * 7
    THEIRS = ">" * 7 + " branch"
    EXTENSIONS = ("md", "yaml", "yml", "json", "txt", "java", "ts", "html", "scss", "gradle", "py")

    # 與 SpecLintTest 用同一份最小的專案，不繼承它（繼承會把它的測試再跑一次）
    setUp = SpecLintTest.setUp
    tearDown = SpecLintTest.tearDown
    write = SpecLintTest.write
    run_lint = SpecLintTest.run_lint
    lint_only = SpecLintTest.lint_only

    def write_bytes(self, rel, data):
        path = os.path.join(self.tmp, rel)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "wb") as f:
            f.write(data)

    def conflicted(self, rel):
        self.write(rel, "前文\n%s\n我方\n%s\n對方\n%s\n後文\n" % (self.OURS, self.MIDDLE, self.THEIRS))

    def test_clean_files_pass(self):
        self.write("notes/plain.md", "# 標題\n\n內文\n")
        passed, report = self.run_lint()
        self.assertTrue(passed, report)
        self.assertNotIn("[問題]", report)

    def test_markers_in_markdown_block_with_file_and_line(self):
        self.conflicted("notes/merged.md")
        passed, report = self.run_lint()
        self.assertFalse(passed, report)
        for line in (2, 4, 6):
            self.assertIn("[問題] notes/merged.md:%d 合併衝突的標記" % line, report)
        self.assertIn("結果：未通過", report)

    def test_each_listed_extension_is_scanned(self):
        for ext in self.EXTENSIONS:
            self.write("src/file.%s" % ext, "%s\n" % self.THEIRS)
        passed, report = self.run_lint()
        self.assertFalse(passed, report)
        for ext in self.EXTENSIONS:
            self.assertIn("src/file.%s:1 " % ext, report)

    def test_other_extensions_are_not_scanned(self):
        self.conflicted("assets/picture.png")
        self.conflicted("assets/noext")
        passed, report = self.run_lint()
        self.assertTrue(passed, report)

    def test_marker_inside_a_line_does_not_count(self):
        self.write("notes/explain.md", "衝突標記長這樣：`%s`、`%s`、`%s`\n| %s | 表格 |\n  %s 縮排\n"
                   % (self.OURS, self.MIDDLE, self.THEIRS, self.OURS, self.THEIRS))
        passed, report = self.run_lint()
        self.assertTrue(passed, report)

    def test_marker_needs_exactly_seven_and_the_following_space(self):
        self.write("notes/arrows.md", "%s\n%sHEAD\n%s x\n%s x\n" % ("<" * 7, "<" * 7, ">" * 8, "<" * 6))
        passed, report = self.run_lint()
        self.assertTrue(passed, report)

    def test_seven_equals_alone_does_not_count(self):
        self.write("notes/underline.md", "標題\n%s\n\n內文\n" % self.MIDDLE)
        passed, report = self.run_lint()
        self.assertTrue(passed, report)

    def test_seven_equals_counts_only_as_a_whole_line(self):
        self.write("notes/long.md", "%s\n%s\n%s 後面有字\n" % (self.OURS, "=" * 8, self.MIDDLE))
        passed, report = self.run_lint()
        self.assertFalse(passed, report)
        self.assertIn("notes/long.md:1 ", report)
        self.assertNotIn("notes/long.md:2 ", report)
        self.assertNotIn("notes/long.md:3 ", report)

    def test_crlf_line_endings_are_recognised(self):
        self.write_bytes("notes/windows.md",
                         ("%s\r\n%s\r\n%s\r\n" % (self.OURS, self.MIDDLE, self.THEIRS)).encode("utf-8"))
        passed, report = self.run_lint()
        self.assertFalse(passed, report)
        self.assertIn("notes/windows.md:2 ", report)

    def test_file_that_is_not_utf8_is_still_scanned(self):
        self.write_bytes("notes/big5.txt", b"\xa4\xa4\xa4\xe5\n" + self.THEIRS.encode("ascii") + b"\n")
        passed, report = self.run_lint()
        self.assertFalse(passed, report)
        self.assertIn("notes/big5.txt:2 ", report)

    def test_only_tracked_files_are_scanned_in_a_git_checkout(self):
        self.conflicted("notes/tracked.md")
        self.conflicted("node_modules/pkg/untracked.md")
        self.write(".gitignore", "node_modules/\n")
        self.run_lint()  # 先把規格寫出來，一起加入追蹤
        subprocess.run(["git", "-C", self.tmp, "init", "-q"], check=True)
        subprocess.run(["git", "-C", self.tmp, "add", "-A"], check=True)
        passed, report = self.run_lint()
        self.assertFalse(passed, report)
        self.assertIn("notes/tracked.md:2 ", report)
        self.assertNotIn("untracked.md", report)

    def test_tracked_file_missing_from_disk_is_skipped(self):
        self.write("notes/gone.md", "內文\n")
        self.run_lint()
        subprocess.run(["git", "-C", self.tmp, "init", "-q"], check=True)
        subprocess.run(["git", "-C", self.tmp, "add", "-A"], check=True)
        os.remove(os.path.join(self.tmp, "notes/gone.md"))
        passed, report = self.run_lint()
        self.assertTrue(passed, report)

    def test_without_git_hidden_and_dependency_folders_are_skipped(self):
        self.conflicted("notes/any.md")
        self.conflicted("node_modules/pkg/dep.md")
        self.conflicted(".cache/hidden.md")
        passed, report = self.run_lint()
        self.assertFalse(passed, report)
        self.assertIn("notes/any.md:2 ", report)
        self.assertNotIn("dep.md", report)
        self.assertNotIn("hidden.md", report)

    def test_markers_block_even_when_no_aggregate_has_problems(self):
        self.write("records/decisions.md", "# 決策\n\n## D-001 — 第一條\n%s\n" % self.THEIRS)
        passed, report = self.run_lint()
        self.assertFalse(passed, report)
        self.assertIn("問題 0 個", report)
        self.assertIn("records/decisions.md:4 ", report)

    def test_report_says_how_many_files_were_scanned(self):
        self.write("notes/plain.md", "內文\n")
        passed, report = self.run_lint()
        self.assertTrue(passed, report)
        self.assertRegex(report, r"合併衝突的標記：掃了 \d+ 個檔案，問題 0 個")


@unittest.skipIf(yaml is None, "需要 PyYAML")
class SpecLintV2Test(unittest.TestCase):
    """D-065（格式 v2.0）。回歸樣本是 docs/harness/samples/reviewcase-v2-trial/round-2 的第二輪試寫：
    三個 spec_version 2 的目錄，加上一個 spec_version 1 的 review-project 供跨目錄引用。

    原樣必須零問題；每個案例改壞一處，確認被擋下（D-065 第 15 點）。
    """

    FIXTURE = os.path.join(HERE, "fixtures", "spec-format-v2-trial")

    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        shutil.copytree(self.FIXTURE, os.path.join(self.tmp, "specs"))
        self.write("specs/spec-profile.yaml", PROFILE_V2)
        self.write("law/manifest.txt", "@decision-log records/decisions.md\n@amendments law/amendments/\nlaw/ gate\n")
        # 樣本引用的裁決與文件：只要存在就好，內容不重要
        import re
        text = ""
        for root, _, files in os.walk(os.path.join(self.tmp, "specs")):
            for name in files:
                with open(os.path.join(root, name), encoding="utf-8") as f:
                    text += f.read()
        decisions = sorted(set(re.findall(r"decision: (D-\d+)", text)))
        self.write("records/decisions.md", "# 決策\n\n" + "".join("## %s — 測試用\n\n" % d for d in decisions))
        for doc in sorted(set(re.findall(r"doc: ([\w./-]+\.md)", text))):
            self.write(doc, "# 測試用\n")

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def write(self, rel, text):
        path = os.path.join(self.tmp, rel)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8", newline="\n") as f:
            f.write(text)

    def read(self, rel):
        with open(os.path.join(self.tmp, rel), encoding="utf-8") as f:
            return f.read()

    def change(self, rel, old, new, count=1):
        text = self.read(rel)
        self.assertGreaterEqual(text.count(old), 1, "樣本裡找不到要改的文字：%s" % old)
        self.write(rel, text.replace(old, new, count))

    def lint(self, report_only=()):
        passed, report = lint_module.lint(self.tmp, "specs", list(report_only))
        return passed, "\n".join(report)

    def assert_blocked(self, expected):
        passed, report = self.lint()
        self.assertFalse(passed, report)
        self.assertIn(expected, report)

    # --- 合格 ---

    def test_trial_passes_unchanged(self):
        passed, report = self.lint()
        self.assertTrue(passed, report)
        for label, rules in (("review-case", 29), ("review-submission", 2), ("sampling-batch", 6), ("review-project", 5)):
            self.assertIn("specs/%s（擋下）：規則 %d 條，問題 0 個" % (label, rules), report)

    def test_a_folder_may_hold_only_a_model(self):
        # review-submission 只有狀態機；改變它的 use case 在 review-case
        self.assertFalse(os.path.exists(os.path.join(self.tmp, "specs/review-submission/usecases.yaml")))
        passed, report = self.lint()
        self.assertTrue(passed, report)

    def test_version_2_folder_still_needs_a_model(self):
        os.remove(os.path.join(self.tmp, "specs/sampling-batch/model.yaml"))
        self.assert_blocked("model.yaml：缺少這個檔案")

    def test_version_1_folder_still_needs_all_three_files(self):
        os.remove(os.path.join(self.tmp, "specs/review-project/examples.yaml"))
        self.assert_blocked("examples.yaml：缺少這個檔案")

    # --- 第 1 點：版本 ---

    def test_files_in_one_folder_must_share_a_version(self):
        self.change("specs/sampling-batch/usecases.yaml", "spec_version: 2", "spec_version: 1")
        self.assert_blocked("同一個目錄的版本必須相同")

    def test_version_2_spec_needs_a_version_2_profile(self):
        self.write("specs/spec-profile.yaml", PROFILE)
        with self.assertRaises(lint_module.NotEvaluated) as caught:
            self.lint()
        self.assertIn("需要 profile_version 2", str(caught.exception))

    def test_version_2_draft_under_a_version_1_profile_is_reported_not_fatal(self):
        shutil.move(os.path.join(self.tmp, "specs/review-submission"), os.path.join(self.tmp, "draft/review-submission"))
        shutil.move(os.path.join(self.tmp, "specs/review-case"), os.path.join(self.tmp, "draft/review-case"))
        shutil.move(os.path.join(self.tmp, "specs/sampling-batch"), os.path.join(self.tmp, "draft/sampling-batch"))
        self.write("specs/spec-profile.yaml", PROFILE)
        passed, report = self.lint(report_only=["draft"])
        self.assertTrue(passed, report)
        self.assertIn("需要 profile_version 2", report)

    def test_fields_dropped_from_version_2_are_rejected(self):
        # D-063 第 3 點的四項待改寫，在 spec_version 2 不再接受（D-065 第 14 點）
        cases = [
            ("specs/review-case/usecases.yaml", "    summary: 指派初審醫師與期限\n",
             "    summary: 指派初審醫師與期限\n    input_note: 舊寫法\n", "不認得的欄位 input_note"),
            ("specs/review-case/usecases.yaml", "    success:\n      state:\n        - { id: RC-ASG-S1,",
             "    success:\n      output:\n        - { name: caseId, type: id }\n      state:\n        - { id: RC-ASG-S1,",
             "不認得的欄位 output"),
            ("specs/review-case/model.yaml", "    text: SYSTEM_ADMIN 只取得 metadata",
             "    enforced_by: 查詢\n    text: SYSTEM_ADMIN 只取得 metadata", "不認得的欄位 enforced_by"),
            ("specs/review-case/model.yaml", "required: false }      # Q-14", "required: false, range: [1, 2] }  #",
             "不認得的欄位 range"),
        ]
        for rel, old, new, expected in cases:
            with self.subTest(expected=expected):
                original = self.read(rel)
                self.change(rel, old, new)
                self.assert_blocked(expected)
                self.write(rel, original)

    def test_not_covered_rules_must_be_rule_ids(self):
        self.change("specs/review-case/examples.yaml", "  - item: 逾期\n", "  - rules: [emits]\n")
        self.assert_blocked("rules 只能放規則 id，emits 不是")

    # --- 第 2～4 點：斷言與路徑 ---

    def test_rejected_cannot_carry_output(self):
        self.change("specs/review-case/examples.yaml", "then: { result: REJECTED, code: NO_CHANGES }",
                    "then: { result: REJECTED, code: NO_CHANGES, output: { a: 1 } }")
        self.assert_blocked("REJECTED 不能有 output")

    def test_then_code_must_be_defined_where_the_use_case_lives(self):
        self.change("specs/review-case/examples.yaml", "then: { result: REJECTED, code: NO_CHANGES }",
                    "then: { result: REJECTED, code: NO_SUCH_CODE }")
        self.assert_blocked("code NO_SUCH_CODE 沒有定義在 review-case 的 error_codes")

    def test_then_needs_a_result(self):
        self.change("specs/review-case/examples.yaml", "      result: SUCCESS\n      only:", "      only:")
        self.assert_blocked("必須有 result")

    def test_path_syntax_is_checked(self):
        cases = [
            ('save: { c: "content[0].caseId" }', 'save: { c: "content[first].caseId" }', "save 的路徑寫法不對"),
            ('save: { c: "content[0].caseId" }', 'save: { c: "content[*].caseId" }', "save 只能取一個值"),
            ('absent: ["entries[*].totalScore", "entries[*].comment"]', 'absent: ["entries[0].totalScore"]',
             "absent 不能用 [數字]"),
            ('"entries[*]": [submissionId, stage, revisionNo, status, submittedAt]',
             '"entries[*": [submissionId]', "only 的路徑寫法不對"),
            ('"content[caseId=${c}]": { reviewerId: u-r1, assignedAt', '"content[caseId>${c}]": { reviewerId: u-r1, assignedAt',
             "output 的鍵 的路徑寫法不對"),
        ]
        rel = "specs/review-case/examples.yaml"
        for old, new, expected in cases:
            with self.subTest(expected=expected):
                original = self.read(rel)
                self.change(rel, old, new)
                self.assert_blocked(expected)
                self.write(rel, original)

    def test_unknown_named_expectation_fails(self):
        self.change("specs/review-case/examples.yaml", 'then: { use_expect: "${expect}" }', 'then: { use_expect: "${expect}_x" }')
        self.assert_blocked("use_expect 引用了不存在的具名斷言 full_content_x")

    # --- 第 5 點：時間 ---

    def test_times_need_a_zone(self):
        self.change("specs/review-case/examples.yaml", 'dueAt: "2026-11-27T07:59:59+08:00"', 'dueAt: "2026-11-27T07:59:59"')
        self.assert_blocked("時間必須帶時區")

    def test_advance_must_be_a_duration(self):
        self.change("specs/review-case/examples.yaml", "      - advance: PT2H", "      - advance: 2h")
        self.assert_blocked("advance 必須是 ISO 8601 期間")

    def test_example_clock_needs_a_zone(self):
        self.change("specs/review-case/examples.yaml", "  - name: saves_the_draft\n",
                    '  - name: saves_the_draft\n    clock: { start: "2026-11-19T09:00:00" }\n')
        self.assert_blocked("clock.start 必須是帶時區的 ISO 8601 時間")

    # --- 第 6 點：矩陣 ---

    def test_matrix_expands_to_one_named_example_per_row(self):
        self.change("specs/review-case/examples.yaml", "basis: [RC-VIS-01, RC-VIS-03, RC-RVH-01, RC-RVH-02, RC-INV-02]",
                    "basis: [RC-VIS-01, RC-NO-99]")
        self.assert_blocked("examples.yaml revision_history_visibility.admin.INITIAL_REVIEW_COMPLETED：basis 引用了不存在的規則 RC-NO-99")

    def test_matrix_key_must_make_names_unique(self):
        self.change("specs/review-case/examples.yaml", "      key: [actor, state]", "      key: [expect]")
        self.assert_blocked("範例名稱重複")

    def test_matrix_needs_a_key(self):
        self.change("specs/review-case/examples.yaml", "      key: [actor, state]   ", "      # no key")
        self.assert_blocked("matrix.key 必須列出組成名稱的欄")

    def test_matrix_rows_must_match_columns(self):
        self.change("specs/review-case/examples.yaml", "        - [dual_role_h1,  INITIAL_REVIEW_COMPLETED,   denied]",
                    "        - [dual_role_h1,  INITIAL_REVIEW_COMPLETED]")
        self.assert_blocked("matrix 第 10 列的欄數與 columns 不符")

    def test_matrix_key_values_are_restricted(self):
        self.change("specs/review-case/examples.yaml", "        - [dual_role_h1,  INITIAL_REVIEW_COMPLETED,   denied]",
                    '        - ["dual role",   INITIAL_REVIEW_COMPLETED,   denied]')
        self.assert_blocked("只能用英數字與 _ -")

    def test_matrix_column_cannot_share_a_name_with_a_saved_variable(self):
        # 準備步驟把案件的 id 存成 c；欄名也叫 c 的話，${c} 不知道代入哪一個
        rel = "specs/review-case/examples.yaml"
        self.change(rel, "      columns: [actor, state, expect]", "      columns: [c, state, expect]")
        self.change(rel, "      key: [actor, state]", "      key: [c, state]")
        self.assert_blocked("matrix 的欄名與 save 的變數同名：c")

    # --- 第 7 點：事件 ---

    def test_asserted_event_must_be_declared(self):
        self.change("specs/review-case/examples.yaml", "{ event: InitialReviewStarted, with", "{ event: InitialReviewBegun, with")
        self.assert_blocked("事件 InitialReviewBegun 沒有在 StartInitialReview 的 success.emits 宣告")

    def test_asserting_a_proposed_event_is_noted(self):
        passed, report = self.lint()
        self.assertTrue(passed, report)
        self.assertIn("斷言了 proposed 的事件 InitialReviewCompleted", report)

    # --- 第 8 點：轉移 ---

    def test_every_transition_needs_an_example(self):
        self.change("specs/review-case/examples.yaml", "basis: [RC-DRF-S1, RS-T-01]", "basis: [RC-DRF-S1]")
        self.assert_blocked("model.yaml RS-T-01：這條轉移沒有任何範例涵蓋")

    # --- D-103：沒有範例的規則要有 not_covered 的紀錄 ---

    INVARIANT = ("deferred_transitions:",
                 "invariants:\n  - { id: RS-INV-09, text: 測試用的不變量, status: decided, "
                 "source: [{ doc: docs/02-ddd/state-machine.md }] }\n\ndeferred_transitions:")

    def test_uncovered_rule_without_a_not_covered_record_is_blocked(self):
        self.change("specs/review-submission/model.yaml", *self.INVARIANT)
        self.assert_blocked("RS-INV-09：沒有任何範例涵蓋，也沒有列在任何 not_covered 的 rules")

    def test_uncovered_rule_listed_in_not_covered_rules_passes(self):
        # 跨目錄：review-submission 的規則寫在 review-case 的 not_covered
        self.change("specs/review-submission/model.yaml", *self.INVARIANT)
        self.change("specs/review-case/examples.yaml", "not_covered:\n",
                    "not_covered:\n  - rules: [RS-INV-09]\n    reason: 測試用\n")
        passed, report = self.lint()
        self.assertTrue(passed, report)
        self.assertIn("沒有範例、列在 not_covered 的規則（1）：RS-INV-09", report)

    def test_rule_id_mentioned_only_in_an_item_does_not_count(self):
        self.change("specs/review-submission/model.yaml", *self.INVARIANT)
        self.change("specs/review-case/examples.yaml", "not_covered:\n",
                    "not_covered:\n  - item: 只在文字裡提到 RS-INV-09\n    reason: 測試用\n")
        self.assert_blocked("RS-INV-09：沒有任何範例涵蓋，也沒有列在任何 not_covered 的 rules")

    def test_uncovered_rule_in_a_draft_is_only_listed(self):
        self.change("specs/review-submission/model.yaml", *self.INVARIANT)
        # 擋下的規格不能引用草稿，所以三個 v2 的目錄一起移到草稿
        for name in ("review-submission", "review-case", "sampling-batch"):
            shutil.move(os.path.join(self.tmp, "specs", name), os.path.join(self.tmp, "draft", name))
        passed, report = self.lint(report_only=["draft"])
        self.assertTrue(passed, report)
        self.assertIn("沒有任何範例涵蓋的規則（1）：RS-INV-09", report)

    def test_transitions_sharing_from_and_by_need_different_conditions(self):
        rel = "specs/review-submission/model.yaml"
        self.change(rel, "deferred_transitions:",
                    "  - { id: RS-T-03, from: DRAFT, to: SUPERSEDED, by: review-case.SubmitInitialReview, status: decided, "
                    "source: [{ doc: docs/02-ddd/state-machine.md }] }\ndeferred_transitions:")
        self.assert_blocked("與 RS-T-02 的 from、by 相同：要用不同的 when 區分")

    def test_a_condition_tells_two_transitions_apart(self):
        rel = "specs/review-submission/model.yaml"
        self.change(rel, "deferred_transitions:",
                    "  - { id: RS-T-03, from: DRAFT, to: SUPERSEDED, by: review-case.SubmitInitialReview, when: 另一種情況, "
                    "status: decided, source: [{ doc: docs/02-ddd/state-machine.md }] }\ndeferred_transitions:")
        self.change("specs/review-case/examples.yaml", "basis: [RC-DRF-S1, RS-T-01]", "basis: [RC-DRF-S1, RS-T-01, RS-T-03]")
        passed, report = self.lint()
        self.assertTrue(passed, report)

    def test_deferred_transition_states_are_checked(self):
        self.change("specs/review-case/model.yaml",
                    "{ from: PENDING_REREVIEW,            to: REREVIEW_IN_PROGRESS,       by: StartRereview }",
                    "{ from: PENDING_REREVIEW, to: NO_SUCH_STATE, by: StartRereview }")
        self.assert_blocked("必須都是同一個列舉的值")

    def test_deferred_transition_must_move_once_its_use_case_is_specified(self):
        self.change("specs/review-case/model.yaml", "by: StartRereview }", "by: StartInitialReview }")
        self.assert_blocked("StartInitialReview 已經在規格裡：這條轉移要搬到 transitions 並給 id")

    # --- 第 9 點：跨目錄 ---

    def test_transition_may_be_driven_by_a_use_case_in_another_folder(self):
        self.change("specs/review-submission/model.yaml", "by: review-case.SubmitInitialReview,", "by: review-case.SubmitReview,")
        self.assert_blocked("by 必須是規格裡的 use case")

    def test_unknown_fixture_in_another_folder_fails(self):
        self.change("specs/review-case/examples.yaml", "      - use: review-project.active_project  ",
                    "      - use: review-project.live_project  ")
        self.assert_blocked("use 引用了不存在的 fixture review-project.live_project")

    def test_use_case_in_another_folder_must_be_qualified(self):
        self.change("specs/review-case/examples.yaml", "      - run: sampling-batch.ExecuteSampling", "      - run: ExecuteSampling")
        self.assert_blocked("執行的 ExecuteSampling 不在本目錄的 usecases.yaml，也沒有列在 needs")

    def test_strict_spec_cannot_reach_into_a_draft_folder(self):
        shutil.move(os.path.join(self.tmp, "specs/sampling-batch"), os.path.join(self.tmp, "draft/sampling-batch"))
        passed, report = self.lint(report_only=["draft"])
        self.assertFalse(passed, report)
        self.assertIn("執行的 sampling-batch.ExecuteSampling 不在本目錄", report)

    def test_unknown_actor_fails(self):
        self.change("specs/sampling-batch/examples.yaml", "when: { run: ExecuteSampling, as: reviewer_h1,",
                    "when: { run: ExecuteSampling, as: nobody,")
        self.assert_blocked("as 引用了不存在的操作者 nobody")

    # --- 第 11 點：最小的埠 ---

    def test_port_operation_must_be_declared(self):
        self.change("specs/review-case/examples.yaml", "port: sampling-batch.CandidateSource.queryCandidates",
                    "port: sampling-batch.CandidateSource.listAll")
        self.assert_blocked("埠 CandidateSource 沒有操作 listAll")

    def test_port_must_be_declared(self):
        self.change("specs/sampling-batch/examples.yaml", "port: CandidateSource.queryCandidates", "port: Elsewhere.queryCandidates")
        self.assert_blocked("port 引用了不存在的埠 Elsewhere.queryCandidates")

    def test_port_step_needs_returns_and_nothing_from_version_2_1(self):
        rel = "specs/sampling-batch/examples.yaml"
        original = self.read(rel)
        self.change(rel, "      - port: CandidateSource.queryCandidates\n        returns:\n",
                    "      - port: CandidateSource.queryCandidates\n        fails:\n")
        self.assert_blocked("不認得的欄位 fails")
        self.write(rel, original)
        self.change(rel, "      - port: CandidateSource.queryCandidates\n        returns:\n"
                         "          - { sourceCaseKey: MR-001, hospitalId: H-01, medicalRecordType: OUTPATIENT }\n"
                         "          - { sourceCaseKey: MR-002, hospitalId: H-01, medicalRecordType: OUTPATIENT }\n",
                    "      - port: CandidateSource.queryCandidates\n")
        self.assert_blocked("port 必須設定 returns")

    # --- D-133：範例斷言的輸出欄位必須寫在輸出欄位表（第一層） ---

    USECASES = "specs/review-case/usecases.yaml"
    SUBMIT_OUTPUT = 'output: { submissionId: "${s1}", caseStatus: INITIAL_REVIEW_COMPLETED, totalScore: "20" }'
    HISTORY_FIELDS = ("      fields:\n"
                      "        - { name: caseId,  type: id }\n"
                      "        - { name: entries, type: \"list<RevisionEntry>\" }\n")

    def test_output_key_outside_the_table_is_blocked(self):
        self.change("specs/review-case/examples.yaml", self.SUBMIT_OUTPUT,
                    'output: { submissionId: "${s1}", caseStatus: INITIAL_REVIEW_COMPLETED, finalScore: "20" }')
        self.assert_blocked("output 的 finalScore 不在 SubmitInitialReview 的輸出欄位表")

    def test_output_path_is_checked_by_its_first_level(self):
        self.change("specs/review-case/examples.yaml", "output: { content: [] }", 'output: { "items[*].caseId": x }')
        self.assert_blocked("output 的 items 不在 ListReviewCases 的輸出欄位表")

    def test_only_outside_the_table_is_blocked(self):
        self.change("specs/review-case/examples.yaml", '        ".": [caseId, entries]\n',
                    '        ".": [caseId, entries, updatedAt]\n')
        self.assert_blocked("only 的 updatedAt 不在 GetRevisionHistory 的輸出欄位表")

    def test_only_path_key_outside_the_table_is_blocked(self):
        self.change("specs/review-case/examples.yaml", '        "entries[*]": [submissionId',
                    '        "rows[*]": [submissionId')
        self.assert_blocked("only 的 rows 不在 GetRevisionHistory 的輸出欄位表")

    def test_observe_expectation_is_checked_against_its_own_usecase(self):
        self.change("specs/review-case/examples.yaml", "          output:\n            entries:\n",
                    "          output:\n            history:\n")
        self.assert_blocked("output 的 history 不在 GetRevisionHistory 的輸出欄位表")

    def test_save_outside_the_table_is_blocked(self):
        self.change("specs/review-case/examples.yaml", 'save: { c: "content[0].caseId" }', 'save: { c: "cases[0].caseId" }')
        self.assert_blocked("save 的 cases 不在 ListReviewCases 的輸出欄位表")

    def test_absent_may_name_a_field_outside_the_table(self):
        self.change("specs/review-case/examples.yaml", self.SUBMIT_OUTPUT,
                    self.SUBMIT_OUTPUT + "\n      absent: [finalScore]")
        passed, report = self.lint()
        self.assertTrue(passed, report)

    def test_asserting_output_without_a_table_is_blocked(self):
        self.change(self.USECASES, self.HISTORY_FIELDS, "      fields: []\n")
        self.assert_blocked("GetRevisionHistory 沒有輸出欄位表，範例卻斷言了輸出")

    def test_a_field_of_a_variant_counts_as_declared(self):
        self.change("specs/review-case/examples.yaml", '        ".": [caseId, entries]\n',
                    '        ".": [caseId, entries, updatedAt]\n')
        self.change(self.USECASES, self.HISTORY_FIELDS, self.HISTORY_FIELDS +
                    "      variants:\n"
                    "        metadata:\n"
                    "          rule: RC-VIS-05\n"
                    "          fields:\n"
                    "            - { name: updatedAt, type: datetime }\n")
        passed, report = self.lint()
        self.assertTrue(passed, report)

    def test_a_variant_must_name_a_rule_of_its_usecase(self):
        self.change(self.USECASES, self.HISTORY_FIELDS, self.HISTORY_FIELDS +
                    "      variants:\n"
                    "        metadata:\n"
                    "          rule: RC-NOPE-01\n"
                    "          fields:\n"
                    "            - { name: updatedAt, type: datetime }\n")
        self.assert_blocked("variants 的 metadata 引用的 RC-NOPE-01 不是 GetRevisionHistory 的規則")

    # --- D-123：設定檔列出的角色讀得到的查詢，必須有封閉的範例 ---

    CLOSED = PROFILE_V2 + "closed_output_roles: [SYSTEM_ADMIN]\n"
    HISTORY = "usecases.yaml GetRevisionHistory：SYSTEM_ADMIN 讀得到這支查詢"
    EXAMPLES = "specs/review-case/examples.yaml"

    def close_the_list(self):
        """樣本的案件列表沒有 SYSTEM_ADMIN 的範例；補一個封閉的，讓其餘案例只看修訂歷程。"""
        self.change(self.EXAMPLES, "  - name: admin_history_is_a_whitelist\n",
                    "  - name: admin_list_is_closed\n"
                    "    basis: [RC-VIS-05]\n"
                    "    given: [{ use: case_in_INITIAL_REVIEW_COMPLETED }]\n"
                    "    when: { run: ListReviewCases, as: admin, input: { batchId: \"${b}\" } }\n"
                    "    then:\n"
                    "      result: SUCCESS\n"
                    "      only:\n"
                    "        \".\": [content]\n"
                    "        \"content[*]\": [caseId]\n"
                    "\n"
                    "  - name: admin_history_is_a_whitelist\n")

    def test_closed_output_is_not_checked_without_the_profile_key(self):
        self.change(self.EXAMPLES, '        ".": [caseId, entries]\n', "")
        passed, report = self.lint()
        self.assertTrue(passed, report)

    def test_query_readable_by_a_closed_role_needs_an_example_by_that_role(self):
        self.write("specs/spec-profile.yaml", self.CLOSED)
        self.assert_blocked("usecases.yaml ListReviewCases：SYSTEM_ADMIN 讀得到這支查詢，"
                            "卻沒有以只有 SYSTEM_ADMIN 角色的操作者成功執行的範例")

    def test_closed_examples_pass(self):
        self.write("specs/spec-profile.yaml", self.CLOSED)
        self.close_the_list()
        passed, report = self.lint()
        self.assertTrue(passed, report)

    def test_closed_example_needs_only(self):
        self.write("specs/spec-profile.yaml", self.CLOSED)
        self.close_the_list()
        self.change(self.EXAMPLES, '      only:                                                   # Q-12\n'
                                   '        ".": [caseId, entries]\n'
                                   '        "entries[*]": [submissionId, stage, revisionNo, status, submittedAt]\n',
                    '      absent: ["entries[*].totalScore"]\n')
        self.assert_blocked(self.HISTORY + "，卻沒有封閉的範例。最接近的是")
        self.assertIn("沒有 only", self.lint()[1])

    def test_closed_example_must_close_the_outermost_level(self):
        self.write("specs/spec-profile.yaml", self.CLOSED)
        self.close_the_list()
        self.change(self.EXAMPLES, '        ".": [caseId, entries]\n', "")
        self.assert_blocked(self.HISTORY + "，卻沒有封閉的範例。最接近的是 admin_history_is_a_whitelist："
                            "only 沒有封閉最外層（路徑 .）")

    def test_closed_example_must_close_or_exclude_each_object_field(self):
        self.write("specs/spec-profile.yaml", self.CLOSED)
        self.close_the_list()
        original = self.read(self.EXAMPLES)
        self.change(self.EXAMPLES, '        "entries[*]": [submissionId, stage, revisionNo, status, submittedAt]\n', "")
        self.assert_blocked("欄位 entries 是物件的清單，要在 only 封閉（路徑 entries[*]），或列在 absent")
        # 列在 absent 也算：這個角色拿不到整個欄位
        self.write(self.EXAMPLES, original)
        self.change(self.EXAMPLES, '        "entries[*]": [submissionId, stage, revisionNo, status, submittedAt]\n',
                    "      absent: [entries]\n")
        passed, report = self.lint()
        self.assertTrue(passed, report)

    def test_deeper_path_does_not_close_the_first_level(self):
        self.write("specs/spec-profile.yaml", self.CLOSED)
        self.close_the_list()
        self.change(self.EXAMPLES, '        "entries[*]": [submissionId, stage, revisionNo, status, submittedAt]\n',
                    '        "entries[*].inner": [x]\n')
        self.assert_blocked("欄位 entries 是物件的清單")

    def test_object_type_counts_even_when_it_is_not_declared(self):
        self.write("specs/spec-profile.yaml", self.CLOSED)
        self.close_the_list()
        self.change("specs/review-case/usecases.yaml", "list<RevisionEntry>", "list<NotDeclaredAnywhere>")
        self.change(self.EXAMPLES, '        "entries[*]": [submissionId, stage, revisionNo, status, submittedAt]\n', "")
        self.assert_blocked("欄位 entries 是物件的清單")

    def test_dot_inside_a_selector_is_not_a_deeper_level(self):
        self.write("specs/spec-profile.yaml", self.CLOSED)
        self.close_the_list()
        self.change(self.EXAMPLES, '        "entries[*]": [submissionId, stage, revisionNo, status, submittedAt]\n',
                    '        "entries[submittedAt=2026-11-19T09:00:00.5Z]": [submissionId, stage, revisionNo, status, submittedAt]\n')
        passed, report = self.lint()
        self.assertTrue(passed, report)

    def test_actor_with_a_second_role_does_not_count(self):
        self.write("specs/spec-profile.yaml", self.CLOSED)
        self.close_the_list()
        self.change(self.EXAMPLES, "roles: [SYSTEM_ADMIN], ", "roles: [SYSTEM_ADMIN, HOSPITAL_MANAGER], ")
        self.assert_blocked(self.HISTORY + "，卻沒有以只有 SYSTEM_ADMIN 角色的操作者成功執行的範例")

    def test_closed_example_may_be_an_observation(self):
        self.write("specs/spec-profile.yaml", self.CLOSED)
        self.close_the_list()
        self.change(self.EXAMPLES,
                    '    when: { run: GetRevisionHistory, as: admin, input: { caseId: "${c}" } }\n'
                    '    then:\n'
                    '      result: SUCCESS\n'
                    '      only:                                                   # Q-12\n'
                    '        ".": [caseId, entries]\n'
                    '        "entries[*]": [submissionId, stage, revisionNo, status, submittedAt]\n',
                    '    when: { run: GetRevisionHistory, as: manager_h1, input: { caseId: "${c}" } }\n'
                    '    then: { result: SUCCESS }\n'
                    '    observe:\n'
                    '      - run: GetRevisionHistory\n'
                    '        as: admin\n'
                    '        input: { caseId: "${c}" }\n'
                    '        expect:\n'
                    '          result: SUCCESS\n'
                    '          only:\n'
                    '            ".": [caseId, entries]\n'
                    '            "entries[*]": [submissionId, stage, revisionNo, status, submittedAt]\n')
        passed, report = self.lint()
        self.assertTrue(passed, report)

    # --- D-137：角色看得到的輸出寫在 output.visible_to ---

    LIST_VISIBLE = ('      visible_to:\n'
                    '        SYSTEM_ADMIN:\n'
                    '          ".": [content]\n'
                    '          "content[*]": [caseId]\n')

    def test_closed_role_needs_visible_to(self):
        self.write("specs/spec-profile.yaml", self.CLOSED)
        self.close_the_list()
        self.change(self.USECASES, self.LIST_VISIBLE, "")
        self.assert_blocked("usecases.yaml ListReviewCases：SYSTEM_ADMIN 讀得到這支查詢，"
                            "output.visible_to 卻沒有 SYSTEM_ADMIN 的清單")

    def test_visible_to_needs_the_outermost_level(self):
        self.write("specs/spec-profile.yaml", self.CLOSED)
        self.close_the_list()
        self.change(self.USECASES, '          ".": [content]\n', "")
        self.assert_blocked("output.visible_to 卻沒有 SYSTEM_ADMIN 的清單（至少要有路徑 .）")

    def test_visible_to_field_must_be_in_the_table(self):
        self.write("specs/spec-profile.yaml", self.CLOSED)
        self.close_the_list()
        self.change(self.USECASES, '          ".": [content]\n', '          ".": [content, cases]\n')
        self.assert_blocked("visible_to 的 cases 不在 ListReviewCases 的輸出欄位表")

    def test_visible_to_must_open_each_object_it_gives(self):
        self.write("specs/spec-profile.yaml", self.CLOSED)
        self.close_the_list()
        self.change(self.USECASES, '          "content[*]": [caseId]\n', "")
        self.assert_blocked("visible_to 的 SYSTEM_ADMIN 給了物件的清單 content，要寫出它的路徑 content[*]")

    def test_visible_to_role_must_be_an_actor_role(self):
        self.change(self.USECASES, self.LIST_VISIBLE, self.LIST_VISIBLE.replace("SYSTEM_ADMIN", "GUEST"))
        self.assert_blocked("visible_to 的 GUEST 不在這支查詢的 actor.roles")

    def test_visible_to_is_not_required_without_the_profile_key(self):
        self.change(self.USECASES, self.LIST_VISIBLE, "")
        passed, report = self.lint()
        self.assertTrue(passed, report)

    # --- D-147：角色看不到的第一層欄位，單一形狀的 HTTP 契約要允許它沒有值 ---

    LIST_FIELDS = '        - { name: content, type: "list<CaseSummary>" }\n'
    LIST_HTTP = ("endpoints:\n"
                 "  - usecase: ListReviewCases\n"
                 "    method: GET\n"
                 "    path: /review-cases\n"
                 "    success:\n"
                 "      status: 200\n"
                 "      data:\n"
                 "        content:\n"
                 "          - caseId: id\n"
                 "        total: %s\n")

    def hide_total(self, total_type):
        """ListReviewCases 多一個輸出欄位 total，SYSTEM_ADMIN 的 visible_to 沒有它。"""
        self.change(self.USECASES, self.LIST_FIELDS, self.LIST_FIELDS + "        - { name: total, type: int }\n")
        self.write("specs/review-case/http.yaml", self.LIST_HTTP % total_type)

    def test_hidden_field_must_be_nullable_in_a_single_shape_contract(self):
        self.hide_total("int")
        self.assert_blocked("http.yaml ListReviewCases：SYSTEM_ADMIN 看不到 total，HTTP 契約卻只有一種形狀、"
                            "而且 total 不可以沒有值")

    def test_hidden_field_may_be_null(self):
        self.hide_total("'int?'")
        passed, report = self.lint()
        self.assertTrue(passed, report)

    def test_hidden_field_may_be_left_out(self):
        self.hide_total("int")
        self.change("specs/review-case/http.yaml", "        total: int\n", "        total?: int\n")
        passed, report = self.lint()
        self.assertTrue(passed, report)

    def test_variants_are_not_checked(self):
        self.hide_total("int")
        self.write("specs/review-case/http.yaml",
                   "endpoints:\n"
                   "  - usecase: ListReviewCases\n"
                   "    method: GET\n"
                   "    path: /review-cases\n"
                   "    success:\n"
                   "      status: 200\n"
                   "      variants:\n"
                   "        - name: full\n"
                   "          data: { content: [ { caseId: id } ], total: int }\n"
                   "        - name: metadata\n"
                   "          data: { content: [ { caseId: id } ] }\n")
        passed, report = self.lint()
        self.assertTrue(passed, report)

    def test_contract_field_not_in_the_output_table_is_not_judged(self):
        # D-147 的檢查不判斷輸出表沒有的欄位；這種契約改由 D-148 的檢查擋下
        self.write("specs/review-case/http.yaml", self.LIST_HTTP % "int")
        passed, report = self.lint()
        self.assertNotIn("看不到 total", report)
        self.assertIn("HTTP 契約有 total，use case 的輸出欄位表沒有", report)

    # --- D-148：HTTP 契約第一層的欄位要等於 use case 的輸出欄位表 ---

    def test_contract_field_must_be_in_the_output_table(self):
        self.write("specs/review-case/http.yaml", self.LIST_HTTP % "'int?'")
        self.assert_blocked("http.yaml ListReviewCases：HTTP 契約有 total，use case 的輸出欄位表沒有")

    def test_output_field_must_be_in_the_contract(self):
        self.hide_total("'int?'")
        self.change("specs/review-case/http.yaml", "        total: 'int?'\n", "")
        self.assert_blocked("http.yaml ListReviewCases：use case 的輸出有 total，HTTP 契約沒有")

    def test_output_names_maps_a_renamed_field(self):
        self.hide_total("'int?'")
        self.change("specs/review-case/http.yaml", "        total: 'int?'\n", "        count: 'int?'\n")
        self.change("specs/review-case/http.yaml", "    path: /review-cases\n",
                    "    path: /review-cases\n    output_names: { count: total }\n")
        passed, report = self.lint()
        self.assertTrue(passed, report)

    def test_output_names_must_name_a_contract_field(self):
        self.write("specs/review-case/http.yaml", self.LIST_HTTP.replace("        total: %s\n", "")
                   .replace("    path: /review-cases\n", "    path: /review-cases\n    output_names: { count: content }\n"))
        self.assert_blocked("http.yaml ListReviewCases：output_names 的 count 不是契約 data 第一層的欄位")

    LIST_ARRAY_HTTP = ("endpoints:\n"
                       "  - usecase: ListReviewCases\n"
                       "    method: GET\n"
                       "    path: /review-cases\n"
                       "%s"
                       "    success:\n"
                       "      status: 200\n"
                       "      data:\n"
                       "        - caseId: id\n")

    def test_array_data_needs_output_from(self):
        self.write("specs/review-case/http.yaml", self.LIST_ARRAY_HTTP % "")
        self.assert_blocked("http.yaml ListReviewCases：data 是陣列：用 output_from 寫出它是 use case 的哪一個輸出欄位")

    def test_array_data_with_output_from_passes(self):
        self.write("specs/review-case/http.yaml", self.LIST_ARRAY_HTTP % "    output_from: content\n")
        passed, report = self.lint()
        self.assertTrue(passed, report)

    def test_null_data_with_an_output_is_blocked(self):
        self.write("specs/review-case/http.yaml",
                   "endpoints:\n"
                   "  - usecase: ListReviewCases\n"
                   "    method: GET\n"
                   "    path: /review-cases\n"
                   "    success: { status: 200, data: 'null' }\n")
        self.assert_blocked("http.yaml ListReviewCases：use case 的輸出有 content，HTTP 契約沒有")

    def test_closed_output_roles_must_be_a_list_of_text(self):
        self.write("specs/spec-profile.yaml", PROFILE_V2 + "closed_output_roles: SYSTEM_ADMIN\n")
        with self.assertRaises(lint_module.NotEvaluated):
            self.lint()

    # --- 第 12 點：情境相同的範例 ---

    def test_same_situation_with_different_assertions_is_listed_not_blocked(self):
        passed, report = self.lint()
        self.assertTrue(passed, report)
        self.assertIn("admin_history_is_a_whitelist：given、when 與範例 "
                      "revision_history_visibility.admin.INITIAL_REVIEW_COMPLETED 相同，斷言的內容不同", report)

    def test_same_situation_with_different_result_is_blocked(self):
        self.change("specs/review-case/examples.yaml",
                    "    then:\n      result: SUCCESS\n      only:", "    then:\n      result: REJECTED\n      code: ACCESS_DENIED\n      skipped_only:")
        passed, report = self.lint()
        self.assertFalse(passed, report)
        self.assertIn("相同，result 或 code 卻不同", report)


SpecLintHttpStepTest_ROLE_CLAIMS = ("role_claims: { HOSPITAL_MANAGER: hospital_manager, REVIEWER: reviewer, REREVIEWER: rereviewer, "
                                   "AUDITOR: auditor, SYSTEM_ADMIN: system_admin }\n")


class SpecLintNotCoveredKindTest(unittest.TestCase):
    """D-155：not_covered 的分類。樣本同 SpecLintV2Test；設定檔寫了 not_covered_kind_required: true 才要求。"""

    FIXTURE = SpecLintV2Test.FIXTURE
    tearDown = SpecLintV2Test.tearDown
    write, read, change, lint, assert_blocked = (SpecLintV2Test.write, SpecLintV2Test.read, SpecLintV2Test.change,
                                                 SpecLintV2Test.lint, SpecLintV2Test.assert_blocked)
    EXAMPLES = "specs/review-case/examples.yaml"

    def setUp(self):
        SpecLintV2Test.setUp(self)

    def require(self):
        self.write("specs/spec-profile.yaml", PROFILE_V2 + "not_covered_kind_required: true\n")

    def add(self, entry):
        self.change(self.EXAMPLES, "not_covered:\n", "not_covered:\n" + entry)

    def test_kind_is_optional_without_the_profile_key(self):
        self.add("  - item: 測試用\n    reason: 測試用\n")
        passed, report = self.lint()
        self.assertTrue(passed, report)

    def test_a_written_kind_is_checked_even_without_the_profile_key(self):
        self.add("  - kind: hole\n    item: 測試用\n    reason: 測試用\n")
        self.assert_blocked("kind 必須是 gap、unreachable、note 其中之一，實際是 'hole'（D-155）")

    def test_every_entry_needs_a_kind_when_required(self):
        self.require()
        self.add("  - item: 測試用\n    reason: 測試用\n")
        self.assert_blocked("examples.yaml not_covered 第 1 項：kind 必須是 gap、unreachable、note 其中之一，實際是 None（D-155）")

    def test_a_note_cannot_carry_rules(self):
        self.require()
        self.add("  - kind: note\n    rules: [RC-LST-01]\n    reason: 測試用\n")
        self.assert_blocked("kind 是 note 的項目不能有 rules")

    def test_counts_are_listed_per_kind(self):
        self.add("  - kind: gap\n    item: 甲\n    reason: 測試用\n"
                 "  - kind: unreachable\n    item: 乙\n    reason: 測試用\n"
                 "  - kind: gap\n    item: 丙\n    reason: 測試用\n")
        _, report = self.lint()
        self.assertIn("not_covered 的分類（D-155）：gap 2 筆、unreachable 1 筆、note 0 筆", report)

    def test_the_profile_key_must_be_a_boolean(self):
        self.write("specs/spec-profile.yaml", PROFILE_V2 + "not_covered_kind_required: yes please\n")
        with self.assertRaises(lint_module.NotEvaluated):
            self.lint()


class SpecLintQueryAuthorizationTest(unittest.TestCase):
    """D-152：每支查詢的授權範例。樣本同 SpecLintV2Test；設定檔寫了 role_denied_code 才檢查。"""

    FIXTURE = SpecLintV2Test.FIXTURE
    tearDown = SpecLintV2Test.tearDown
    write, read, change, lint, assert_blocked = (SpecLintV2Test.write, SpecLintV2Test.read, SpecLintV2Test.change,
                                                 SpecLintV2Test.lint, SpecLintV2Test.assert_blocked)
    EXAMPLES = "specs/review-case/examples.yaml"
    USECASES = "specs/review-case/usecases.yaml"
    ALL_ROLES = "actor: { roles: [HOSPITAL_MANAGER, REVIEWER, REREVIEWER, AUDITOR, SYSTEM_ADMIN] }"
    AUTHORIZATION = PROFILE_V2 + SpecLintHttpStepTest_ROLE_CLAIMS + "role_denied_code: ROLE_DENIED\n"
    ACROSS_HOSPITALS = ("  - name: rejects_history_across_hospitals\n"
                        "    basis: [RC-G-03]\n"
                        "    given: [{ use: case_in_INITIAL_REVIEW_COMPLETED }]\n"
                        "    when: { run: GetRevisionHistory, as: manager_h2, input: { caseId: \"${c}\" } }\n"
                        "    then: { result: REJECTED, code: HOSPITAL_SCOPE_MISMATCH }\n")

    def setUp(self):
        SpecLintV2Test.setUp(self)
        self.write("specs/spec-profile.yaml", self.AUTHORIZATION)

    def only_managers(self, usecase):
        """把一支查詢改成只有管理者能執行：角色的成功範例只剩管理者要有，其餘案例只看拒絕。"""
        self.change(self.USECASES, "  - name: %s\n" % usecase, "  - name: %s#\n" % usecase)
        head, _, tail = self.read(self.USECASES).partition("  - name: %s#\n" % usecase)
        self.write(self.USECASES, head + "  - name: %s\n" % usecase
                   + tail.replace(self.ALL_ROLES, "actor: { roles: [HOSPITAL_MANAGER] }", 1))

    def test_not_checked_without_the_profile_key(self):
        self.write("specs/spec-profile.yaml", PROFILE_V2 + SpecLintHttpStepTest_ROLE_CLAIMS)
        passed, report = self.lint()
        self.assertTrue(passed, report)

    def test_role_denied_code_must_be_text(self):
        self.write("specs/spec-profile.yaml",
                   PROFILE_V2 + SpecLintHttpStepTest_ROLE_CLAIMS + "role_denied_code: [ROLE_DENIED]\n")
        with self.assertRaises(lint_module.NotEvaluated):
            self.lint()

    def test_each_allowed_role_needs_a_successful_example(self):
        self.assert_blocked("usecases.yaml ListReviewCases：REVIEWER 可以執行這支查詢，"
                            "卻沒有以只有 REVIEWER 角色的操作者成功執行的範例（D-152）")

    def test_role_guard_is_skipped_when_every_role_is_allowed(self):
        passed, report = self.lint()
        self.assertFalse(passed, report)
        self.assertNotIn("這支查詢被 ROLE_DENIED 拒絕", report)   # 命令另由 D-156 檢查

    def test_role_guard_needs_an_example_on_this_query(self):
        """RC-G-01 有別支 use case 的範例；這支查詢自己沒有被拒絕過，仍然要擋。"""
        self.only_managers("ListReviewCases")
        self.assert_blocked("usecases.yaml ListReviewCases：沒有範例是這支查詢被 ROLE_DENIED 拒絕（RC-G-01）")

    def test_role_guard_example_on_this_query_is_enough(self):
        self.only_managers("ListReviewCases")
        self.change(self.EXAMPLES, self.ACROSS_HOSPITALS, self.ACROSS_HOSPITALS
                    + "\n  - name: rejects_listing_by_a_reviewer\n"
                      "    basis: [RC-G-01]\n"
                      "    when: { run: ListReviewCases, as: reviewer_h1 }\n"
                      "    then: { result: REJECTED, code: ROLE_DENIED }\n")
        passed, report = self.lint()
        self.assertNotIn("ListReviewCases：沒有範例是這支查詢被 ROLE_DENIED 拒絕", report)

    def test_hospital_guard_needs_an_example_on_this_query(self):
        """E-01 的情形：院區的檢查有指派的範例，修訂歷程自己沒有。"""
        self.change(self.EXAMPLES, self.ACROSS_HOSPITALS, "")
        self.assert_blocked("usecases.yaml GetRevisionHistory：沒有範例是這支查詢被 HOSPITAL_SCOPE_MISMATCH 拒絕（RC-G-03）")

    def test_hospital_guard_example_present_is_not_reported(self):
        passed, report = self.lint()
        self.assertNotIn("這支查詢被 HOSPITAL_SCOPE_MISMATCH 拒絕", report)   # 命令另由 D-156 檢查

    def test_roles_are_not_required_when_every_successful_rule_is_not_covered(self):
        """成功的情形寫不出範例（規則全部列在 not_covered）時，不要求角色的成功範例。"""
        self.change(self.EXAMPLES, "not_covered:\n", "not_covered:\n  - rules: [RC-LST-01]\n    reason: 測試用\n")
        passed, report = self.lint()
        self.assertNotIn("usecases.yaml ListReviewCases：REVIEWER 可以執行", report)
        self.assertIn("usecases.yaml GetRevisionHistory：REREVIEWER 可以執行", report)

    def test_http_step_counts_for_the_endpoints_use_case(self):
        self.only_managers("ListReviewCases")
        self.write("specs/review-case/http.yaml",
                   "spec_version: 2\nkind: http\naggregate: ReviewCase\nendpoints:\n"
                   "  - usecase: ListReviewCases\n    method: GET\n    path: /review-cases\n"
                   "    success: { status: 200, data: { content: list } }\n")
        self.change(self.EXAMPLES, self.ACROSS_HOSPITALS, self.ACROSS_HOSPITALS
                    + "\n  - name: rejects_listing_by_a_reviewer_over_http\n"
                      "    basis: [RC-G-01]\n"
                      "    when:\n"
                      "      http: { method: GET, path: /review-cases }\n"
                      "      as: reviewer_h1\n"
                      "    then: { result: REJECTED, code: ROLE_DENIED }\n")
        passed, report = self.lint()
        self.assertNotIn("ListReviewCases：沒有範例是這支查詢被 ROLE_DENIED 拒絕", report)


class SpecLintCommandAuthorizationTest(unittest.TestCase):
    """D-156：D-152 的兩項檢查擴到命令。樣本同 SpecLintV2Test：AssignReviewCase 兩種拒絕都有範例，
    StartInitialReview、SaveInitialReviewDraft、SubmitInitialReview 都沒有。"""

    FIXTURE = SpecLintV2Test.FIXTURE
    setUp = SpecLintQueryAuthorizationTest.setUp
    tearDown = SpecLintV2Test.tearDown
    write, read, change, lint, assert_blocked = (SpecLintV2Test.write, SpecLintV2Test.read, SpecLintV2Test.change,
                                                 SpecLintV2Test.lint, SpecLintV2Test.assert_blocked)
    EXAMPLES = SpecLintQueryAuthorizationTest.EXAMPLES
    USECASES = SpecLintQueryAuthorizationTest.USECASES
    AUTHORIZATION = SpecLintQueryAuthorizationTest.AUTHORIZATION
    ACROSS_HOSPITALS = SpecLintQueryAuthorizationTest.ACROSS_HOSPITALS
    # 一支永遠不會成功的命令：沒有任何範例成功執行它
    NEVER_SUCCEEDS = ("  - name: RetryCase\n"
                      "    kind: command\n"
                      "    summary: 測試用\n"
                      "    actor: { roles: [HOSPITAL_MANAGER] }\n"
                      "    input:\n"
                      "      - { name: caseId, type: id, required: true }\n"
                      "    guards: [RC-G-01]\n"
                      "    output:\n"
                      "      fields:\n"
                      "        - { name: caseId, type: id }\n\n")

    def add_command_that_never_succeeds(self):
        self.change(self.USECASES, "  - name: GetRevisionHistory\n", self.NEVER_SUCCEEDS + "  - name: GetRevisionHistory\n")

    def register(self, entry):
        self.change(self.EXAMPLES, "not_covered:\n", "not_covered:\n" + entry)

    def test_not_checked_without_the_profile_key(self):
        self.write("specs/spec-profile.yaml", PROFILE_V2 + SpecLintHttpStepTest_ROLE_CLAIMS)
        passed, report = self.lint()
        self.assertTrue(passed, report)

    def test_role_guard_needs_an_example_on_this_command(self):
        """RC-G-01 有 AssignReviewCase 的範例；開始初審自己沒有被拒絕過，仍然要擋。"""
        self.assert_blocked("usecases.yaml StartInitialReview：沒有範例是這支命令被 ROLE_DENIED 拒絕（RC-G-01）："
                            "授權的拒絕要逐支命令寫範例（D-156）")

    def test_hospital_guard_needs_an_example_on_this_command(self):
        self.assert_blocked("usecases.yaml StartInitialReview：沒有範例是這支命令被 HOSPITAL_SCOPE_MISMATCH 拒絕（RC-G-03）")

    def test_examples_on_this_command_are_enough(self):
        self.change(self.EXAMPLES, self.ACROSS_HOSPITALS, self.ACROSS_HOSPITALS
                    + "\n  - name: rejects_start_by_a_manager\n"
                      "    basis: [RC-G-01]\n"
                      "    given: [{ use: case_in_PENDING_INITIAL_REVIEW }]\n"
                      "    when: { run: StartInitialReview, as: manager_h1, input: { caseId: \"${c}\" } }\n"
                      "    then: { result: REJECTED, code: ROLE_DENIED }\n"
                      "\n  - name: rejects_start_across_hospitals\n"
                      "    basis: [RC-G-03]\n"
                      "    given: [{ use: case_in_PENDING_INITIAL_REVIEW }]\n"
                      "    when: { run: StartInitialReview, as: manager_h2, input: { caseId: \"${c}\" } }\n"
                      "    then: { result: REJECTED, code: HOSPITAL_SCOPE_MISMATCH }\n")
        passed, report = self.lint()
        self.assertNotIn("usecases.yaml StartInitialReview：沒有範例是這支命令", report)
        self.assertIn("usecases.yaml SubmitInitialReview：沒有範例是這支命令被 ROLE_DENIED 拒絕", report)

    def test_a_command_with_both_examples_is_not_reported(self):
        passed, report = self.lint()
        self.assertNotIn("usecases.yaml AssignReviewCase：", report)

    def test_each_allowed_role_needs_a_successful_example_on_a_command(self):
        """命令多半沒有明寫成功的規則，仍然要求成功的範例。"""
        self.add_command_that_never_succeeds()
        self.assert_blocked("usecases.yaml RetryCase：HOSPITAL_MANAGER 可以執行這支命令，"
                            "卻沒有以只有 HOSPITAL_MANAGER 角色的操作者成功執行的範例（D-156）")

    def test_registered_unreachable_success_is_not_required(self):
        self.add_command_that_never_succeeds()
        self.register("  - kind: unreachable\n    usecases: [RetryCase]\n    reason: 測試用\n")
        passed, report = self.lint()
        self.assertNotIn("RetryCase：HOSPITAL_MANAGER 可以執行", report)
        # 登記只免除成功的範例，授權的拒絕照樣要有
        self.assertIn("usecases.yaml RetryCase：沒有範例是這支命令被 ROLE_DENIED 拒絕", report)

    def test_registration_must_be_unreachable(self):
        self.add_command_that_never_succeeds()
        self.register("  - kind: gap\n    usecases: [RetryCase]\n    reason: 測試用\n")
        self.assert_blocked("usecases 只能寫在 kind 是 unreachable 的項目（D-156）")
        self.assertIn("RetryCase：HOSPITAL_MANAGER 可以執行", self.lint()[1])

    def test_registration_must_name_a_use_case(self):
        self.register("  - kind: unreachable\n    usecases: [NoSuchUseCase]\n    reason: 測試用\n")
        self.assert_blocked("usecases 只能放這份規格的 use case 名稱，NoSuchUseCase 不是（D-156）")

    def test_stale_registration_is_blocked(self):
        """列為到不了，卻有成功的範例：登記過期了。"""
        self.register("  - kind: unreachable\n    usecases: [AssignReviewCase]\n    reason: 測試用\n")
        self.assert_blocked("usecases.yaml AssignReviewCase：列在 not_covered 的 usecases（成功的情形到不了），卻有成功執行的範例")

    def test_registration_also_works_for_a_query(self):
        self.register("  - kind: unreachable\n    usecases: [ListReviewCases]\n    reason: 測試用\n")
        self.assert_blocked("usecases.yaml ListReviewCases：列在 not_covered 的 usecases")


class SpecLintHttpStepTest(unittest.TestCase):
    """D-074（格式 v2.1）：when 的 http 步驟。沿用 v2 的回歸樣本，在 review-case 加一個請求端的範例再改壞。"""

    FIXTURE = SpecLintV2Test.FIXTURE
    setUp = SpecLintV2Test.setUp
    tearDown = SpecLintV2Test.tearDown
    write, read, change, lint, assert_blocked = (SpecLintV2Test.write, SpecLintV2Test.read, SpecLintV2Test.change,
                                                 SpecLintV2Test.lint, SpecLintV2Test.assert_blocked)
    EXAMPLES = "specs/review-case/examples.yaml"
    ROLE_CLAIMS = ("role_claims: { HOSPITAL_MANAGER: hospital_manager, REVIEWER: reviewer, REREVIEWER: rereviewer, "
                   "AUDITOR: auditor, SYSTEM_ADMIN: system_admin }\n")
    HTTP_EXAMPLE = """
  - name: rejects_a_due_at_without_a_time_zone
    basis: [RC-ASG-01]
    given: [{ use: case_in_SELECTED_PENDING_ASSIGNMENT }]
    when:
      http: { method: POST, path: "/review-cases/${c}/assign-reviewer", body_raw: '{"reviewerId":"u-r1","dueAt":"2026-11-26T23:59:00"}' }
      as: manager_h1
    then: { result: REJECTED, code: VALIDATION_ERROR }
"""

    def setUp(self):
        SpecLintV2Test.setUp(self)
        self.write("specs/spec-profile.yaml", PROFILE_V2 + self.ROLE_CLAIMS)
        self.change(self.EXAMPLES, "\nexamples:\n", "\nexamples:\n" + self.HTTP_EXAMPLE)

    def replace_example(self, old, new):
        self.change(self.EXAMPLES, old, new)

    def test_http_example_passes(self):
        passed, report = self.lint()
        self.assertTrue(passed, report)

    def test_body_raw_is_exempt_from_the_time_zone_rule_but_body_is_not(self):
        self.replace_example("""body_raw: '{"reviewerId":"u-r1","dueAt":"2026-11-26T23:59:00"}'""",
                             """body: { reviewerId: u-r1, dueAt: "2026-11-26T23:59:00" }""")
        self.assert_blocked("時間必須帶時區")

    def test_body_raw_only_in_rejected_examples(self):
        self.replace_example("    then: { result: REJECTED, code: VALIDATION_ERROR }\n\n  # ---------- ListReviewCases",
                             "    then: { result: SUCCESS }\n\n  # ---------- ListReviewCases")
        self.assert_blocked("http.body_raw 只能用在被拒絕的範例")

    def test_body_and_body_raw_are_exclusive(self):
        self.replace_example("body_raw: '", "body: { reviewerId: u-r1 }, body_raw: '")
        self.assert_blocked("http.body 與 http.body_raw 只能擇一")

    def test_http_is_not_allowed_in_given(self):
        self.replace_example("    given: [{ use: case_in_SELECTED_PENDING_ASSIGNMENT }]\n    when:\n      http:",
                             "    given: [{ use: case_in_SELECTED_PENDING_ASSIGNMENT }, "
                             "{ http: { method: GET, path: /review-cases }, as: manager_h1 }]\n    when:\n      http:")
        self.assert_blocked("http 只能用在 when")

    def test_method_must_be_known(self):
        self.replace_example("method: POST", "method: FETCH")
        self.assert_blocked("http.method 必須是")

    def test_path_must_start_with_a_slash_and_have_no_query(self):
        self.replace_example('path: "/review-cases/${c}/assign-reviewer"', 'path: "/review-cases?x=1"')
        self.assert_blocked("http.path 必須以 / 開頭、不含 query")

    def test_code_must_be_an_error_code_or_a_transport_code(self):
        self.change(self.EXAMPLES, "    as: manager_h1\n    then: { result: REJECTED, code: VALIDATION_ERROR }\n\n  # ---------- ListReviewCases",
                    "    as: manager_h1\n    then: { result: REJECTED, code: NOT_A_CODE }\n\n  # ---------- ListReviewCases")
        self.assert_blocked("code NOT_A_CODE 不在 review-case 的 error_codes，也不在 http-common.yaml 的 transport_codes")

    def test_transport_codes_come_from_http_common(self):
        self.change(self.EXAMPLES, "    as: manager_h1\n    then: { result: REJECTED, code: VALIDATION_ERROR }\n\n  # ---------- ListReviewCases",
                    "    as: anonymous\n    then: { result: REJECTED, code: UNAUTHORIZED }\n\n  # ---------- ListReviewCases")
        self.assert_blocked("code UNAUTHORIZED 不在")
        self.write("specs/http-common.yaml", "transport_codes:\n  - { code: UNAUTHORIZED, status: 401 }\n")
        passed, report = self.lint()
        self.assertTrue(passed, report)

    def test_anonymous_only_in_http_steps(self):
        self.change(self.EXAMPLES, "when: { run: ListReviewCases, as: manager_h2", "when: { run: ListReviewCases, as: anonymous")
        self.assert_blocked("as: anonymous 只能用在 http 步驟")

    def test_http_needs_role_claims_for_a_named_actor(self):
        self.write("specs/spec-profile.yaml", PROFILE_V2)
        self.assert_blocked("spec-profile.yaml 必須有 role_claims")

    def test_role_claims_must_cover_the_actors_roles(self):
        self.write("specs/spec-profile.yaml", PROFILE_V2 + "role_claims: { REVIEWER: reviewer }\n")
        self.assert_blocked("role_claims 沒有角色 HOSPITAL_MANAGER")

    def test_bare_response_needs_body_raw_and_only_status_and_body(self):
        self.change(self.EXAMPLES, "    as: manager_h1\n    then: { result: REJECTED, code: VALIDATION_ERROR }\n\n  # ---------- ListReviewCases",
                    "    as: manager_h1\n    then: { status: 400, body: empty }\n\n  # ---------- ListReviewCases")
        passed, report = self.lint()
        self.assertTrue(passed, report)
        self.change(self.EXAMPLES, "then: { status: 400, body: empty }", "then: { status: 400, body: empty, result: REJECTED }")
        self.assert_blocked("沒有回應外殼時，then 只能有 status 與 body")

    def test_status_is_only_for_http(self):
        self.change(self.EXAMPLES, "    then:\n      result: SUCCESS\n      output: { content: [] }",
                    "    then:\n      status: 200\n      result: SUCCESS\n      output: { content: [] }")
        self.assert_blocked("then.status、then.body 只能用在 http 的 when")

    def test_path_must_match_http_yaml_when_present(self):
        self.write("specs/review-case/http.yaml", "endpoints:\n  - { usecase: AssignReviewCase, method: POST, "
                   "path: \"/review-cases/{caseId}/assign-reviewer\" }\n")
        passed, report = self.lint()
        self.assertTrue(passed, report)
        self.replace_example("/assign-reviewer\"", "/assign-somebody\"")
        self.assert_blocked("不是本目錄 http.yaml 的端點")


class SpecLintOutputValuesTest(unittest.TestCase):
    """D-160：輸出欄位表的每個葉欄位，至少要有一個成功的範例斷言它的值。樣本同 SpecLintV2Test：
    GetRevisionHistory 的 caseId、ListReviewCases 的 content.batchId 沒有任何成功的範例斷言過。
    設定檔寫了 output_values 才檢查：list 只列出，required 擋下。"""

    FIXTURE = SpecLintV2Test.FIXTURE
    tearDown = SpecLintV2Test.tearDown
    write, read, change, lint, assert_blocked = (SpecLintV2Test.write, SpecLintV2Test.read, SpecLintV2Test.change,
                                                 SpecLintV2Test.lint, SpecLintV2Test.assert_blocked)
    EXAMPLES = "specs/review-case/examples.yaml"
    USECASES = "specs/review-case/usecases.yaml"
    CASE_ID = "        - { name: caseId,  type: id }\n"
    BATCH_ID = "    - { name: batchId,       type: id }\n"
    SUBMIT_OUTPUT = 'output: { submissionId: "${s1}", caseStatus: INITIAL_REVIEW_COMPLETED, totalScore: "20" }'
    SUBMIT_WHEN = '    when: { run: SubmitInitialReview, as: reviewer_h1, input: { caseId: "${c}" } }\n    then:\n'
    MISSING_CASE_ID = ("usecases.yaml GetRevisionHistory：輸出欄位 caseId 沒有任何成功的範例斷言它的值："
                       "補斷言，或在欄位上登記 unasserted 並寫明理由（D-160）")
    MISSING_TOTAL = "usecases.yaml SubmitInitialReview：輸出欄位 totalScore 沒有任何成功的範例斷言它的值"

    def setUp(self):
        SpecLintV2Test.setUp(self)
        self.mode("required")

    def mode(self, value):
        self.write("specs/spec-profile.yaml", PROFILE_V2 + "output_values: %s\n" % value)

    def test_not_checked_without_the_profile_key(self):
        self.write("specs/spec-profile.yaml", PROFILE_V2)
        passed, report = self.lint()
        self.assertTrue(passed, report)
        self.assertNotIn("D-160", report)

    def test_mode_must_be_list_or_required(self):
        self.mode("sometimes")
        with self.assertRaises(lint_module.NotEvaluated):
            self.lint()

    def test_list_mode_reports_without_blocking(self):
        self.mode("list")
        passed, report = self.lint()
        self.assertTrue(passed, report)
        self.assertIn("[列出] usecases.yaml GetRevisionHistory：沒有成功的範例斷言過值的輸出欄位（D-160，1 個）：caseId", report)
        self.assertIn("[列出] usecases.yaml ListReviewCases：沒有成功的範例斷言過值的輸出欄位（D-160，1 個）：content.batchId",
                      report)

    def test_required_mode_blocks(self):
        self.assert_blocked(self.MISSING_CASE_ID)
        self.assert_blocked("usecases.yaml ListReviewCases：輸出欄位 content.batchId 沒有任何成功的範例斷言它的值")

    def test_asserted_fields_are_not_reported(self):
        passed, report = self.lint()
        self.assertNotIn("usecases.yaml SubmitInitialReview：輸出欄位", report)
        self.assertNotIn("輸出欄位 entries.submissionId", report)

    def test_a_field_no_example_asserts_any_more_is_reported(self):
        self.change(self.EXAMPLES, self.SUBMIT_OUTPUT,
                    'output: { submissionId: "${s1}", caseStatus: INITIAL_REVIEW_COMPLETED }', count=-1)
        self.assert_blocked(self.MISSING_TOTAL)

    def test_asserting_only_the_parent_does_not_count(self):
        """content: [] 斷言的是清單是空的，不是底下每個欄位的值。"""
        passed, report = self.lint()
        self.assertIn('output: { content: [] }', self.read(self.EXAMPLES))
        self.assertIn("輸出欄位 content.batchId 沒有任何成功的範例斷言它的值", report)

    def test_unasserted_waives_the_field(self):
        self.change(self.USECASES, self.CASE_ID,
                    "        - { name: caseId,  type: id, unasserted: 測試用的理由 }\n")
        passed, report = self.lint()
        self.assertNotIn("輸出欄位 caseId", report)

    def test_unasserted_in_output_types_waives_the_field(self):
        self.change(self.USECASES, self.BATCH_ID,
                    "    - { name: batchId,       type: id, unasserted: 測試用的理由 }\n")
        passed, report = self.lint()
        self.assertNotIn("輸出欄位 content.batchId", report)

    def test_unasserted_on_an_object_covers_its_fields(self):
        self.change(self.USECASES, '        - { name: content, type: "list<CaseSummary>" }\n',
                    '        - { name: content, type: "list<CaseSummary>", unasserted: 測試用的理由 }\n')
        passed, report = self.lint()
        self.assertNotIn("輸出欄位 content.batchId 沒有任何成功的範例", report)

    def test_unasserted_on_an_asserted_field_is_a_problem_in_both_modes(self):
        self.change(self.USECASES, "        - { name: totalScore,   type: decimal(2) }\n",
                    "        - { name: totalScore,   type: decimal(2), unasserted: 測試用的理由 }\n")
        expected = ("usecases.yaml SubmitInitialReview：輸出欄位 totalScore 登記了 unasserted，"
                    "卻有成功的範例斷言它的值：把登記拿掉（D-160）")
        self.assert_blocked(expected)
        self.mode("list")
        self.assert_blocked(expected)

    def test_unasserted_must_be_text(self):
        self.change(self.USECASES, self.CASE_ID, "        - { name: caseId,  type: id, unasserted: true }\n")
        passed, report = self.lint()
        self.assertFalse(passed, report)
        self.assertIn("unasserted", report)

    def test_a_saved_value_that_is_never_used_does_not_count(self):
        self.change(self.EXAMPLES, self.SUBMIT_OUTPUT,
                    'output: { submissionId: "${s1}", caseStatus: INITIAL_REVIEW_COMPLETED }', count=-1)
        self.change(self.EXAMPLES, self.SUBMIT_WHEN, self.SUBMIT_WHEN.replace(
            'input: { caseId: "${c}" } }', 'input: { caseId: "${c}" }, save: { t: totalScore } }'))
        self.assert_blocked(self.MISSING_TOTAL)

    def test_a_saved_value_that_is_used_later_counts(self):
        self.change(self.EXAMPLES, self.SUBMIT_OUTPUT,
                    'output: { submissionId: "${s1}", caseStatus: INITIAL_REVIEW_COMPLETED }', count=-1)
        self.change(self.EXAMPLES, self.SUBMIT_WHEN, self.SUBMIT_WHEN.replace(
            'input: { caseId: "${c}" } }', 'input: { caseId: "${c}" }, save: { t: totalScore } }'))
        self.change(self.EXAMPLES, 'status: SUBMITTED, submittedAt: "2026-11-19T11:00:00Z" }',
                    'status: SUBMITTED, submittedAt: "2026-11-19T11:00:00Z", comment: "${t}" }')
        passed, report = self.lint()
        self.assertNotIn(self.MISSING_TOTAL, report)

    def test_a_value_saved_by_a_fixture_and_used_counts(self):
        """StartInitialReview 的 submissionId 只在 fixture 與 given 裡存成 s1，後面的步驟用到。"""
        passed, report = self.lint()
        self.assertNotIn("usecases.yaml StartInitialReview：輸出欄位 submissionId", report)

    def test_an_unquoted_timestamp_does_not_break_the_scan_for_variables(self):
        """沒有加引號的時間會被 YAML 讀成 datetime；找 ${變數} 時不能因此中止（沒有開關時也一樣）。"""
        self.write("specs/spec-profile.yaml", PROFILE_V2)
        self.change(self.EXAMPLES, 'status: SUBMITTED, submittedAt: "2026-11-19T11:00:00Z" }',
                    'status: SUBMITTED, submittedAt: 2026-11-19T11:00:00Z }')
        passed, report = self.lint()
        self.assertNotIn("內容的型別不合法", report)
        self.assertTrue(passed, report)

    def test_a_save_in_another_directorys_fixture_is_credited_to_that_directory(self):
        """review-case、sampling-batch 的範例引用 review-project.active_project；裡面的 run 沒有寫目錄，
        存下的 projectId（後面有用到）要算在 review-project 的 CreateReviewProject，不是在引用它的目錄找。"""
        seen = []
        original = lint_module.check_output_values
        lint_module.check_output_values = lambda aggregates, mode: (seen.extend(aggregates), original(aggregates, mode))
        try:
            self.lint()
        finally:
            lint_module.check_output_values = original
        credited = {(target.dirname, name): paths for agg in seen if agg.dirname != "review-project"
                    for (target, name), paths in agg.asserted_outputs.items()}
        self.assertIn("projectId", credited.get(("review-project", "CreateReviewProject"), set()))

    def test_condition_in_brackets_counts_as_asserting_that_field(self):
        """entries[stage=INITIAL] 斷言了 entries.stage。"""
        self.assertEqual(lint_module.output_value_paths("entries[stage=INITIAL].status"),
                         {"entries.stage", "entries.status"})
        self.assertEqual(lint_module.output_value_paths("content[0].caseId"), {"content.caseId"})
        self.assertEqual(lint_module.output_value_leaves("content", []), {"content"})
        self.assertEqual(lint_module.output_value_leaves("entries", [{"a": 1}, {"b[k=1].c": 2}]),
                         {"entries.a", "entries.b.k", "entries.b.c"})


if __name__ == "__main__":
    unittest.main()
