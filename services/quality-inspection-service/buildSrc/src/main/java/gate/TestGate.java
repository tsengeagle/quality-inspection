package gate;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * 建置的測試閘門：拿這次測試的結果、已知失敗清單與 HTTP 契約的報告，判定有沒有問題（D-125）。
 *
 * <p>build.gradle 只負責蒐集（afterTest、afterSuite）與把問題變成建置失敗；判定都在這裡，才有測試看著。
 * 這個類別不讀檔、不依賴 Gradle。</p>
 */
public final class TestGate {

    private static final Pattern KNOWN_LINE = Pattern.compile("^(\\S+)(?:\\s+x(\\d+))?$");
    private static final Pattern ENFORCED = Pattern.compile("(?m)^enforced-problems: (\\d+)$");

    private TestGate() {}

    /** 這次執行蒐集到的東西。集合都依身分排序，報告才穩定。 */
    public static final class Input {
        /** 已知失敗清單的每一行（原樣）。 */
        public List<String> knownLines = new ArrayList<>();
        /** 清單的檔名，只用在訊息裡。 */
        public String knownFileName = "";
        public final Set<String> executed = new TreeSet<>();
        /** 測試的身分 → 失敗的呼叫次數。 */
        public final Map<String, Integer> failed = new TreeMap<>();
        public final Set<String> skipped = new TreeSet<>();
        /** 含空白的動態測試名稱。 */
        public final Set<String> badNames = new TreeSet<>();
        /** 測試套件本身的錯誤（不是其中某個測試失敗）。 */
        public final Set<String> suiteErrors = new TreeSet<>();
        /** 沒有篩選條件的完整執行。 */
        public boolean fullRun;
        /** HTTP 契約報告的內容；檔案不存在時是 null。 */
        public String contractText;
        /** 報告的路徑，只用在訊息裡。 */
        public String contractReportPath = "";
        /** 本次執行的識別碼；報告的第一行必須是它。 */
        public String runId = "";

        /** 驗收範例的測試類別（D-126）；空字串表示不檢查範例有沒有執行。 */
        public String acceptanceClass = "";
        /** 規格裡的範例：「目錄/名稱」→ 矩陣的列數，不是矩陣的是 0（{@link SpecExamples}）。 */
        public final Map<String, Integer> expectedExamples = new TreeMap<>();
        /** 執行器的執行紀錄；檔案不存在時是 null。第一行是識別碼，之後一行一個「目錄/名稱」。 */
        public String examplesReportText;
        /** 執行紀錄的路徑，只用在訊息裡。 */
        public String examplesReportPath = "";
    }

    public static final class Result {
        /** 空的清單表示通過。 */
        public final List<String> problems = new ArrayList<>();
        /** 每次都要印出來的一行摘要。 */
        public String summary = "";
        /** 本次實際失敗的清單，寫法與已知失敗清單相同。 */
        public final List<String> actualFailures = new ArrayList<>();
    }

    /** 清單的格式錯誤時丟 IllegalArgumentException。 */
    public static Result evaluate(Input in) {
        Map<String, Integer> known = new TreeMap<>();
        for (String raw : in.knownLines) {
            String line = raw.trim();
            if (line.isEmpty() || line.startsWith("#")) {
                continue;
            }
            Matcher m = KNOWN_LINE.matcher(line);
            if (!m.matches()) {
                throw new IllegalArgumentException(in.knownFileName + " 格式錯誤：" + line);
            }
            known.put(m.group(1), m.group(2) == null ? 1 : Integer.parseInt(m.group(2)));
        }

        Result result = new Result();
        in.failed.forEach((id, n) -> result.actualFailures.add(format(id, n)));
        result.summary = "測試閘門：執行 " + in.executed.size() + " 個測試方法，其中失敗 " + in.failed.size()
                + "（清單 " + known.size() + "），跳過 " + in.skipped.size()
                + (in.fullRun ? "" : "；本次有篩選條件，只核對有執行的測試");

        List<String> unexpected = new ArrayList<>();
        List<String> countChanged = new ArrayList<>();
        in.failed.forEach((id, n) -> {
            if (!known.containsKey(id)) {
                unexpected.add(format(id, n));
            } else if (!known.get(id).equals(n)) {
                countChanged.add(id + "（清單 " + known.get(id) + " 次，實際 " + n + " 次）");
            }
        });
        List<String> noLongerFailing = known.keySet().stream()
                .filter(id -> in.executed.contains(id) && !in.failed.containsKey(id)).collect(Collectors.toList());
        List<String> notExecuted = !in.fullRun ? List.of() : known.keySet().stream()
                .filter(id -> !in.executed.contains(id)).collect(Collectors.toList());

        List<String> problems = result.problems;
        if (!in.badNames.isEmpty()) {
            problems.add("動態測試的名稱不能有空白，否則無法在清單裡唯一識別（" + in.badNames.size() + "）：\n  "
                    + String.join("\n  ", in.badNames));
        }
        if (!in.suiteErrors.isEmpty()) {
            problems.add("測試套件層級的錯誤，其後的測試可能沒有執行，閘門無法完整評估（" + in.suiteErrors.size() + "）：\n  "
                    + String.join("\n  ", in.suiteErrors));
        }
        if (in.fullRun && in.executed.isEmpty()) {
            problems.add("沒有執行任何測試");
        }
        if (!unexpected.isEmpty()) {
            problems.add("不在清單上的失敗（" + unexpected.size() + "）：\n  " + String.join("\n  ", unexpected));
        }
        if (!countChanged.isEmpty()) {
            problems.add("失敗的呼叫次數與清單不同（" + countChanged.size() + "）：\n  " + String.join("\n  ", countChanged));
        }
        if (!noLongerFailing.isEmpty()) {
            problems.add("清單上的測試不再失敗，通過者請從清單移除，被跳過者請恢復執行（" + noLongerFailing.size() + "）：\n  "
                    + String.join("\n  ", noLongerFailing));
        }
        if (!notExecuted.isEmpty()) {
            problems.add("清單上的測試沒有執行，可能已改名或刪除（" + notExecuted.size() + "）：\n  "
                    + String.join("\n  ", notExecuted));
        }

        // HTTP 契約（D-061）：specs/ 的契約有任何問題就未通過。報告必須是本次執行產生的：
        // 觀察器被關掉、或只留下上一次的報告，完整執行時都算未通過。有篩選條件時只判每一筆回應，涵蓋不判。
        String text = in.contractText == null ? "" : in.contractText;
        if (!text.startsWith("run-id: " + in.runId + "\n")) {
            if (in.fullRun) {
                problems.add("HTTP 契約報告不存在，或不是本次執行產生的（" + in.contractReportPath
                        + "）：觀察器沒有運作，契約沒有被評估");
            }
        } else {
            Matcher enforced = ENFORCED.matcher(text);
            if (!enforced.find()) {
                problems.add("HTTP 契約報告的格式不對（" + in.contractReportPath + "），契約沒有被評估");
            } else if (Integer.parseInt(enforced.group(1)) > 0) {
                List<String> blocked = text.lines().map(String::trim).filter(l -> l.startsWith("[擋] "))
                        .map(l -> l.substring(4)).collect(Collectors.toList());
                problems.add("HTTP 契約（specs/）不符（" + enforced.group(1) + "）：\n  " + String.join("\n  ", blocked)
                        + "\n  報告：" + in.contractReportPath);
            }
        }
        examples(in, problems);
        return result;
    }

    /**
     * D-126：被列為測試的範例，必須真的交給了執行器；完整執行時，規格裡的每個範例都要執行過。
     * 測試框架只知道「這個測試沒有丟例外」，範例有沒有被執行要看執行器自己留下的紀錄。
     */
    private static void examples(Input in, List<String> problems) {
        if (in.acceptanceClass.isEmpty()) {
            return;
        }
        String prefix = in.acceptanceClass + "#";
        List<String> listed = in.executed.stream().filter(id -> id.startsWith(prefix))
                .map(id -> id.substring(prefix.length())).collect(Collectors.toList());
        if (listed.isEmpty() && !in.fullRun) {
            return;
        }
        Set<String> ran = new TreeSet<>();
        String text = in.examplesReportText == null ? "" : in.examplesReportText;
        if (text.startsWith("run-id: " + in.runId + "\n")) {
            text.lines().skip(1).map(String::trim).filter(l -> !l.isEmpty()).forEach(ran::add);
        } else {
            problems.add("驗收範例的執行紀錄不存在，或不是本次執行產生的（" + in.examplesReportPath
                    + "）：無法確認範例有沒有執行");
        }
        List<String> notRun = listed.stream().filter(id -> !ran.contains(id)).collect(Collectors.toList());
        if (!notRun.isEmpty()) {
            problems.add("驗收範例被列為測試，卻沒有交給執行器（" + notRun.size() + "）：\n  " + String.join("\n  ", notRun));
        }
        if (!in.fullRun) {
            return;
        }
        List<String> missing = new ArrayList<>();
        in.expectedExamples.forEach((id, rows) -> {
            if (rows == 0) {
                if (!ran.contains(id)) {
                    missing.add(id);
                }
            } else {
                long count = ran.stream().filter(r -> r.startsWith(id + ".")).count();
                if (count < rows) {
                    missing.add(id + "（矩陣 " + rows + " 列，執行 " + count + " 列）");
                }
            }
        });
        if (!missing.isEmpty()) {
            problems.add("規格裡的範例沒有執行（" + missing.size() + "）：\n  " + String.join("\n  ", missing));
        }
    }

    private static String format(String id, int n) {
        return n > 1 ? id + " x" + n : id;
    }
}
