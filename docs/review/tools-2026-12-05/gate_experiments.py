"""閘門實驗（2026-12-05）：2026-11-27 之後新增的偵測器逐一弄壞；植入 10 個程式的錯。
每組只做一處修改，跑對應的閘門，記錄有沒有擋下。只動實驗用的 worktree，做完還原。
用法：python3 gate_experiments.py <worktree> <結果.json> [只跑的編號,逗號分隔]
前端的實驗需要 worktree 的 frontends/quality-inspection-frontend/node_modules（可以是符號連結），
以及環境變數 KARMA_CONFIG（本機用的 karma 設定）、CHROME_BIN。
"""
import json, os, re, subprocess, sys, time
W = sys.argv[1]; OUT = sys.argv[2]
SVC = os.path.join(W, "services/quality-inspection-service")
FE = os.path.join(W, "frontends/quality-inspection-frontend")
T = "services/quality-inspection-service/src/test/java/com/tzuchi/his/quality/inspection/"
M = "services/quality-inspection-service/src/main/java/com/tzuchi/his/quality/inspection/"
A = T + "acceptance/"
F = "frontends/quality-inspection-frontend/"
env = dict(os.environ, JAVA_HOME="/usr/lib/jvm/java-17-openjdk-amd64")

def sh(*a, cwd=W, timeout=1500):
    try:
        return subprocess.run(a, cwd=cwd, capture_output=True, text=True, env=env, timeout=timeout)
    except subprocess.TimeoutExpired as e:
        class R: returncode = 124; stdout = (e.stdout or b"").decode("utf-8", "replace") if isinstance(e.stdout, bytes) else (e.stdout or ""); stderr = "TIMEOUT"
        return R()
def reset():
    sh("git", "checkout", "-q", "--", "."); sh("git", "clean", "-fdq", "--", "services/quality-inspection-service/src", "specs", "harness-core", "law", "frontends/quality-inspection-frontend/src", "frontends/quality-inspection-frontend/tools")
def rep(path, old, new, count=1, nth=None):
    p = os.path.join(W, path); s = open(p, encoding="utf-8").read()
    assert s.count(old) == count, (path, old[:50], s.count(old))
    if nth is None: s = s.replace(old, new)
    else:
        i = -1
        for _ in range(nth): i = s.index(old, i + 1)
        s = s[:i] + new + s[i + len(old):]
    open(p, "w", encoding="utf-8", newline="").write(s)

def gradle():
    r = sh("./gradlew", "test", "--console=plain", cwd=SVC)
    out = r.stdout + r.stderr
    gate = re.search(r"測試閘門：.*", out)
    i = out.find("測試閘門未通過")
    failed = sorted(set(re.findall(r"^(\S+ > .+) FAILED$", out, re.M)))
    return {"build": "通過" if "BUILD SUCCESSFUL" in out else "未通過", "gate": gate.group(0) if gate else "",
            "failed_tests": len(failed), "failed_sample": failed[:8], "problems": out[i:i + 1500] if i >= 0 else "",
            "compile": [l for l in out.splitlines() if "error:" in l][:3]}

PY_BASE = None
def py_failures():
    r = sh(sys.executable, "-m", "unittest", "discover", "-s", "harness-core/tests")
    lines = (r.stdout + r.stderr).splitlines()
    return {l for l in lines if l.startswith(("FAIL:", "ERROR:"))}, (lines[-1] if lines else "")
def pytests():
    """本機沒有 ssh-keygen 時，一部分 law_check 的測試本來就跑不了：只算比對照組多出來的失敗。"""
    fails, last = py_failures()
    new = sorted(fails - PY_BASE)
    return {"build": "未通過" if new else "通過", "gate": "比對照組多 %d 個失敗（對照組本身 %d 個，%s）" % (len(new), len(PY_BASE), last),
            "failed_tests": len(new), "failed_sample": new[:8], "problems": "", "compile": []}

def fe_steps(steps):
    def run():
        res, failed = [], []
        for label, cmd in steps:
            r = sh(*cmd, cwd=FE, timeout=1800)
            out = (r.stdout + r.stderr)
            ok = r.returncode == 0
            tail = [l for l in out.strip().splitlines() if l.strip()][-3:]
            res.append("%s：%s" % (label, "通過" if ok else "未通過"))
            if not ok: failed.append("%s ｜ %s" % (label, " / ".join(t.strip()[:160] for t in tail)))
        return {"build": "未通過" if failed else "通過", "gate": "；".join(res), "failed_tests": len(failed),
                "failed_sample": failed[:8], "problems": "", "compile": []}
    return run
CONTRACT_TESTS = [("test:contract", ["npm", "run", "-s", "test:contract"])]
FE_ALL = [("tsc app", ["npx", "tsc", "-p", "tsconfig.app.json", "--noEmit"]),
          ("tsc spec", ["npx", "tsc", "-p", "tsconfig.spec.json", "--noEmit"]),
          ("tsc e2e", ["npx", "tsc", "-p", "e2e/tsconfig.json", "--noEmit"]),
          ("test:contract", ["npm", "run", "-s", "test:contract"]),
          ("contract:check", ["npm", "run", "-s", "contract:check"]),
          ("unit", ["npx", "ng", "test", "--no-watch", "--karma-config", os.environ.get("KARMA_CONFIG", "karma.conf.js")]),
          ("e2e", ["npx", "playwright", "test", "--trace", "off", "--reporter=line"])]

EXP = []
def exp(name, kind, what, runner=gradle):
    def deco(fn): EXP.append((name, kind, what, fn, runner)); return fn
    return deco

# ---------- 2026-11-27 之後新增的偵測器 ----------
@exp("N01", "弄壞偵測器", "ARCH-06：規則改成永遠不會違規（找不到的套件）")
def _(): rep(T + "architecture/ArchitectureRules.java", '.should().dependOnClassesThat().resideInAPackage("com.fasterxml.jackson..")', '.should().dependOnClassesThat().resideInAPackage("com.nosuch.jackson..")')
@exp("N02", "弄壞偵測器", "HTTP 契約比對器（D-120）：列舉值的涵蓋永遠沒有問題")
def _(): rep(A + "http/HttpContractEvaluator.java", "    private List<String> enumCoverageProblems() {\n", "    private List<String> enumCoverageProblems() {\n        if (true) return new ArrayList<>();\n")
@exp("N03", "弄壞偵測器", "判決程式（D-097）：宣告的裁決不在 base 也不擋", None)
def _(): rep("harness-core/law_check.py", 'checks.append(("宣告的裁決已在 base 生效", not not_in_effect, "；".join(not_in_effect)))', 'checks.append(("宣告的裁決已在 base 生效", True, ""))')
@exp("N04", "弄壞偵測器", "判決程式（D-097）：建構 PR 沒有宣告裁決也不擋", None)
def _(): rep("harness-core/law_check.py", 'checks = [("建構宣告了依據的裁決", declared and not problems, "；".join(problems))]', 'checks = [("建構宣告了依據的裁決", True, "")]')
@exp("N05", "弄壞偵測器", "規格檢查（D-103）：沒有範例也沒有理由的規則不擋", None)
def _(): rep("harness-core/spec_lint.py", "            for rule_id in [r for r in uncovered if r not in exempt_strict]:\n", "            for rule_id in []:\n")
@exp("N06", "弄壞偵測器", "規格檢查（D-116）：合併衝突的標記永遠找不到", None)
def _(): rep("harness-core/spec_lint.py", "    names, source = conflict_scan_files(repo)\n    found, scanned = [], 0\n", "    names, source = conflict_scan_files(repo)\n    return len(names), source, []\n    found, scanned = [], 0\n")
@exp("N07", "弄壞偵測器", "規格檢查（D-123）：封閉的範例不檢查", None)
def _(): rep("harness-core/spec_lint.py", "    strict = [agg for agg in aggregates if not agg.lenient]\n    runs = [run for agg in strict for run in agg.single_role_runs]\n", "    return\n    strict = [agg for agg in aggregates if not agg.lenient]\n    runs = [run for agg in strict for run in agg.single_role_runs]\n")
@exp("N08", "弄壞偵測器", "前端契約檢查（D-113）：型別檔落後永遠看不出來", fe_steps(CONTRACT_TESTS))
def _(): rep(F + "tools/contract/contract-check.js", "  return Array.from(keys).filter(key => committed.get(key) !== fresh.get(key)).sort();", "  return [];")
@exp("N09", "弄壞偵測器", "前端契約檢查（D-113）：假回應的缺口永遠是空的", fe_steps(CONTRACT_TESTS))
def _(): rep(F + "tools/contract/contract-check.js", "  const gaps = [];\n  for (const route of called) {", "  const gaps = [];\n  for (const route of []) {")
@exp("N10", "弄壞偵測器", "前端型別產生器（D-099 批 2）：可為 null 的欄位產生成必有", fe_steps(CONTRACT_TESTS))
def _(): rep(F + "tools/contract/contract-types.js", "  return nullable ? `${type} | null` : type;", "  return type;")
@exp("N11", "弄壞偵測器", "前端型別產生器壞掉之後，整套前端閘門看不看得出來（同 N10，跑全部）", fe_steps(FE_ALL))
def _(): rep(F + "tools/contract/contract-types.js", "  return nullable ? `${type} | null` : type;", "  return type;")

# ---------- 判決程式與規格檢查：2026-11-27 的六組，用「比對照組多出來的失敗」重做 ----------
@exp("P01", "弄壞偵測器", "判決程式：涵蓋清單以外的新範圍不擋", None)
def _(): rep("harness-core/law_check.py", "        if entry is None:\n            outside.append(path)", "        if entry is None:\n            pass")
@exp("P02", "弄壞偵測器", "判決程式：暫准範圍的修改不提醒", None)
def _(): rep("harness-core/law_check.py", "            reminders.append((entry[3], path))", "            pass")
@exp("P03", "弄壞偵測器", "規格檢查：不檢查規則的出處", None)
def _(): rep("harness-core/spec_lint.py", "    def check_sources(self, where, sources, all_ids):\n", "    def check_sources(self, where, sources, all_ids):\n        return\n")
@exp("P04", "弄壞偵測器", "規格檢查：不檢查禁用詞彙", None)
def _(): rep("harness-core/spec_lint.py", "    def check_vocabulary(self):\n", "    def check_vocabulary(self):\n        return\n")

# ---------- 植入測試：程式的錯，偵測器不動 ----------
@exp("B01", "植入：分層違規", "interfaces 的 controller 直接引用 infrastructure 的類別")
def _(): rep(M + "interfaces/rest/ReportController.java", "public class ReportController {\n", "public class ReportController {\n\n    static final Class<?> PROBE = com.tzuchi.his.quality.inspection.infrastructure.persistence.staffdirectory.HisStaffDirectoryEntity.class;\n")
@exp("B02", "植入：漏掉前置條件", "提交複審不檢查提交是不是草稿")
def _(): rep(M + "application/reviewcase/SubmitRereviewUseCase.java", "if (submission.getStatus() != SubmissionStatus.DRAFT) {", "if (false) {")
@exp("B03", "植入：跨院區讀取", "案件內容的讀取授權不檢查院區")
def _(): rep(M + "application/reviewcase/ReviewReadAccessPolicy.java", "        actor.requireReadScope(hospital);\n", "")
@exp("B04", "植入：少遮罩一個欄位", "SYSTEM_ADMIN 讀提交明細拿到遮罩的形狀（多了 createdAt），不是白名單")
def _(): rep(M + "application/reviewcase/GetSubmissionDetailUseCase.java", "        if (role == DomainRole.SYSTEM_ADMIN) {\n            return new WhitelistedSubmissionDetailView", "        if (false) {\n            return new WhitelistedSubmissionDetailView")
@exp("B05", "植入：回應多一個欄位", "案件詳情的提交摘要 dto 多輸出一個欄位")
def _(): rep(M + "interfaces/rest/dto/SubmissionSummaryDto.java", "    public void setSupersededBySubmissionId(String v) { this.supersededBySubmissionId = v; }\n}", "    public void setSupersededBySubmissionId(String v) { this.supersededBySubmissionId = v; }\n    public String getExtra() { return \"x\"; }\n}")
@exp("B06", "植入：事件少一個屬性", "初審完成事件的 detail 少了 reviewerId")
def _(): rep(M + "domain/reviewcase/event/InitialReviewCompletedEvent.java", 'detailOf("projectId", projectId, "submissionId", submissionId, "reviewerId", reviewerId,', 'detailOf("projectId", projectId, "submissionId", submissionId,')
@exp("B07", "植入：時間不帶時區", "案件詳情的提交摘要 submittedAt 輸出成不帶時區的字串")
def _(): rep(M + "interfaces/rest/dto/SubmissionSummaryDto.java", "    public Instant getSubmittedAt() { return submittedAt; }", "    public String getSubmittedAt() { return submittedAt == null ? null : java.time.LocalDateTime.ofInstant(submittedAt, java.time.ZoneOffset.UTC).toString(); }")
@exp("B08", "植入：狀態轉移錯", "提交初審之後，案件直接進入待複審（應該是初審完成）")
def _(): rep(M + "domain/reviewcase/ReviewCase.java", "        this.status = CaseStatus.INITIAL_REVIEW_COMPLETED;", "        this.status = CaseStatus.PENDING_REREVIEW;")
@exp("B09", "植入：錯誤代碼錯", "指派複審醫師被擋下時的代碼少了一段")
def _(): rep(M + "application/reviewcase/AssignRereviewerUseCase.java", '"REREVIEWER_HAS_READ_INITIAL"', '"REREVIEWER_READ_INITIAL"')
@exp("B10", "植入：前端讀錯欄位", "案件詳情（白名單形狀）的 rereviewerId 讀成 reviewerId", fe_steps(FE_ALL))
def _(): rep(F + "src/app/features/cases/services/cases.service.ts", "        reviewerId: item.reviewerId,\n        rereviewerId: item.rereviewerId,\n        updatedAt: item.updatedAt", "        reviewerId: item.reviewerId,\n        rereviewerId: item.reviewerId,\n        updatedAt: item.updatedAt")

@exp("B02b", "植入：漏掉前置條件", "提交複審不檢查草稿，而且領域物件的同一項檢查也拿掉（B02 的追查）")
def _():
    rep(M + "application/reviewcase/SubmitRereviewUseCase.java", "if (submission.getStatus() != SubmissionStatus.DRAFT) {", "if (false) {")
    rep(M + "domain/reviewcase/submission/ReviewSubmission.java", "    private void requireDraft() {\n        if (this.status != SubmissionStatus.DRAFT) {", "    private void requireDraft() {\n        if (false) {")

only = set(sys.argv[3].split(",")) if len(sys.argv) > 3 else None
results = json.load(open(OUT, encoding="utf-8")) if os.path.exists(OUT) else []
done = {r["id"] for r in results}
def save(): json.dump(results, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
reset()
PY_BASE, last = py_failures()
print("PY_BASE", len(PY_BASE), last, flush=True)
for bid, runner in (("BASE-backend", gradle), ("BASE-frontend", fe_steps(FE_ALL))):
    if bid not in done and (not only or bid in only):
        t = time.time(); r = runner(); r.update(id=bid, kind="對照", what="不做任何修改", secs=int(time.time() - t)); results.append(r); save()
        print(bid, r["build"], r["gate"], flush=True)
for name, kind, what, fn, runner in EXP:
    if name in done or (only and name not in only): continue
    reset(); t = time.time()
    try:
        fn(); r = (runner or pytests)()
    except AssertionError as e:
        r = {"build": "實驗無效", "gate": "修改點找不到：%r" % (e,), "failed_tests": 0, "failed_sample": [], "problems": "", "compile": []}
    r.update(id=name, kind=kind, what=what, secs=int(time.time() - t)); results.append(r); save()
    print(name, r["build"], r["failed_tests"], flush=True)
reset()
print("DONE", flush=True)
