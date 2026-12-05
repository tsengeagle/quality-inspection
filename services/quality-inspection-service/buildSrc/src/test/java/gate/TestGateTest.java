package gate;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** 建置的測試閘門（D-125）。每個案例只讓一件事出錯，確認閘門擋下；對照組沒有任何問題。 */
class TestGateTest {

    private static final String RUN = "run-1";
    private static final String GOOD_REPORT = "run-id: run-1\nenforced-problems: 0\n其他內容\n";

    /** 對照組：兩個測試都執行、都通過，清單是空的，契約報告是本次的、沒有問題。 */
    private static TestGate.Input clean() {
        TestGate.Input in = new TestGate.Input();
        in.knownFileName = "known-test-failures.txt";
        in.executed.addAll(List.of("a.T#one", "a.T#two"));
        in.fullRun = true;
        in.contractText = GOOD_REPORT;
        in.contractReportPath = "/r/report.txt";
        in.runId = RUN;
        return in;
    }

    private static void assertBlocked(TestGate.Input in, String fragment) {
        List<String> problems = TestGate.evaluate(in).problems;
        assertTrue(problems.stream().anyMatch(p -> p.contains(fragment)), "預期有含「" + fragment + "」的問題，實際：" + problems);
    }

    @Test
    void cleanRunHasNoProblems() {
        TestGate.Result r = TestGate.evaluate(clean());
        assertEquals(List.of(), r.problems);
        assertEquals(List.of(), r.actualFailures);
        assertEquals("測試閘門：執行 2 個測試方法，其中失敗 0（清單 0），跳過 0", r.summary);
    }

    @Test
    void failureThatIsNotOnTheListBlocks() {
        TestGate.Input in = clean();
        in.failed.put("a.T#one", 1);
        assertBlocked(in, "不在清單上的失敗（1）：\n  a.T#one");
        assertEquals(List.of("a.T#one"), TestGate.evaluate(in).actualFailures);
    }

    @Test
    void failureOnTheListWithTheSameCountPasses() {
        TestGate.Input in = clean();
        in.knownLines = List.of("# 註解", "", "a.T#one", "a.T#two x3");
        in.failed.put("a.T#one", 1);
        in.failed.put("a.T#two", 3);
        TestGate.Result r = TestGate.evaluate(in);
        assertEquals(List.of(), r.problems);
        assertEquals(List.of("a.T#one", "a.T#two x3"), r.actualFailures);
        assertEquals("測試閘門：執行 2 個測試方法，其中失敗 2（清單 2），跳過 0", r.summary);
    }

    @Test
    void failureCountDifferentFromTheListBlocks() {
        TestGate.Input in = clean();
        in.knownLines = List.of("a.T#two x3");
        in.failed.put("a.T#two", 2);
        assertBlocked(in, "失敗的呼叫次數與清單不同（1）：\n  a.T#two（清單 3 次，實際 2 次）");
    }

    @Test
    void listedTestThatNoLongerFailsBlocks() {
        TestGate.Input in = clean();
        in.knownLines = List.of("a.T#one");
        assertBlocked(in, "清單上的測試不再失敗，通過者請從清單移除，被跳過者請恢復執行（1）：\n  a.T#one");
    }

    @Test
    void listedTestThatIsSkippedCountsAsNoLongerFailing() {
        TestGate.Input in = clean();
        in.knownLines = List.of("a.T#one");
        in.skipped.add("a.T#one");
        assertBlocked(in, "清單上的測試不再失敗");
    }

    @Test
    void listedTestThatDidNotRunBlocksOnAFullRunOnly() {
        TestGate.Input in = clean();
        in.knownLines = List.of("a.T#gone");
        assertBlocked(in, "清單上的測試沒有執行，可能已改名或刪除（1）：\n  a.T#gone");
        in.fullRun = false;
        assertEquals(List.of(), TestGate.evaluate(in).problems);
        assertTrue(TestGate.evaluate(in).summary.endsWith("；本次有篩選條件，只核對有執行的測試"));
    }

    @Test
    void unexpectedFailureBlocksEvenWithAFilter() {
        TestGate.Input in = clean();
        in.fullRun = false;
        in.contractText = null;
        in.failed.put("a.T#one", 1);
        assertBlocked(in, "不在清單上的失敗（1）");
    }

    @Test
    void dynamicTestNameWithWhitespaceBlocks() {
        TestGate.Input in = clean();
        in.badNames.add("a.T#has space");
        assertBlocked(in, "動態測試的名稱不能有空白，否則無法在清單裡唯一識別（1）：\n  a.T#has space");
    }

    @Test
    void suiteLevelErrorBlocks() {
        TestGate.Input in = clean();
        in.suiteErrors.add("Gradle Test Executor 1：java.lang.OutOfMemoryError");
        assertBlocked(in, "測試套件層級的錯誤，其後的測試可能沒有執行，閘門無法完整評估（1）");
    }

    @Test
    void fullRunThatExecutedNothingBlocks() {
        TestGate.Input in = clean();
        in.executed.clear();
        assertBlocked(in, "沒有執行任何測試");
        in.fullRun = false;
        assertTrue(TestGate.evaluate(in).problems.stream().noneMatch(p -> p.contains("沒有執行任何測試")));
    }

    @Test
    void malformedListLineIsAnError() {
        TestGate.Input in = clean();
        in.knownLines = List.of("a.T#one twice");
        IllegalArgumentException e = assertThrows(IllegalArgumentException.class, () -> TestGate.evaluate(in));
        assertEquals("known-test-failures.txt 格式錯誤：a.T#one twice", e.getMessage());
    }

    // ---- HTTP 契約的報告 ----

    @Test
    void missingContractReportBlocksOnAFullRunOnly() {
        TestGate.Input in = clean();
        in.contractText = null;
        assertBlocked(in, "HTTP 契約報告不存在，或不是本次執行產生的（/r/report.txt）：觀察器沒有運作，契約沒有被評估");
        in.fullRun = false;
        assertEquals(List.of(), TestGate.evaluate(in).problems);
    }

    @Test
    void contractReportFromAnotherRunBlocks() {
        TestGate.Input in = clean();
        in.contractText = GOOD_REPORT.replace("run-1", "run-0");
        assertBlocked(in, "HTTP 契約報告不存在，或不是本次執行產生的");
        // 識別碼只是前幾碼相同也不算
        in.contractText = GOOD_REPORT.replace("run-1\n", "run-12\n");
        assertBlocked(in, "HTTP 契約報告不存在，或不是本次執行產生的");
    }

    @Test
    void contractReportWithoutTheProblemCountBlocks() {
        TestGate.Input in = clean();
        in.contractText = "run-id: run-1\n沒有那一行\n";
        assertBlocked(in, "HTTP 契約報告的格式不對（/r/report.txt），契約沒有被評估");
    }

    @Test
    void contractProblemsBlockAndAreListed() {
        TestGate.Input in = clean();
        in.contractText = "run-id: run-1\nenforced-problems: 2\n  [擋] GET /a：缺少欄位 x\n  [列] 只列出的\n  [擋] GET /b：多了欄位 y\n";
        assertBlocked(in, "HTTP 契約（specs/）不符（2）：\n  GET /a：缺少欄位 x\n  GET /b：多了欄位 y\n  報告：/r/report.txt");
    }

    @Test
    void contractProblemsBlockEvenWithAFilter() {
        TestGate.Input in = clean();
        in.fullRun = false;
        in.contractText = "run-id: run-1\nenforced-problems: 1\n  [擋] GET /a：缺少欄位 x\n";
        assertBlocked(in, "HTTP 契約（specs/）不符（1）");
    }

    @Test
    void everyProblemIsReportedTogether() {
        TestGate.Input in = clean();
        in.failed.put("a.T#one", 1);
        in.badNames.add("a.T#has space");
        in.contractText = null;
        assertEquals(3, TestGate.evaluate(in).problems.size());
    }

    @Test
    void inputCollectionsAreSortedSoTheReportIsStable() {
        TestGate.Input in = clean();
        in.failed.putAll(Map.of("b.T#z", 1, "a.T#y", 2));
        assertEquals(List.of("a.T#y x2", "b.T#z"), TestGate.evaluate(in).actualFailures);
        assertEquals(Set.of("a.T#one", "a.T#two"), in.executed);
    }
}
