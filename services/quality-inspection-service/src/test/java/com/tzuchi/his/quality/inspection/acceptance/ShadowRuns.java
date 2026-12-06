package com.tzuchi.his.quality.inspection.acceptance;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * 影子執行的報告（D-137 第 3 點）：每支查詢、每個角色被影子執行幾次，其中幾次被拒絕而略過。
 *
 * <p>測試 JVM 結束時寫到 {@code build/reports/acceptance/shadow-runs.txt}（相對於後端模組）。
 * 只是給人看的報告；判定由 {@link ExampleRunner} 在每個範例裡做。</p>
 */
final class ShadowRuns {

    static final Path REPORT = Paths.get("build", "reports", "acceptance", "shadow-runs.txt");

    /** 「use case 角色」→ {執行並比對的次數, 被拒絕而略過的次數}。 */
    private static final Map<String, int[]> COUNTS = new TreeMap<>();
    private static final AtomicBoolean HOOKED = new AtomicBoolean();

    private ShadowRuns() {}

    static void record(String useCase, String role, boolean ran) {
        synchronized (COUNTS) {
            COUNTS.computeIfAbsent(useCase + " " + role, key -> new int[2])[ran ? 0 : 1]++;
        }
        if (HOOKED.compareAndSet(false, true)) {
            Runtime.getRuntime().addShutdownHook(new Thread(ShadowRuns::writeQuietly, "acceptance-shadow-runs"));
        }
    }

    static String render(Map<String, int[]> counts) {
        StringBuilder out = new StringBuilder("# 影子執行（D-137）：查詢 角色 比對次數 略過次數\n");
        counts.forEach((key, value) -> out.append(key).append(' ').append(value[0]).append(' ').append(value[1]).append('\n'));
        return out.toString();
    }

    private static void writeQuietly() {
        String text;
        synchronized (COUNTS) {
            text = render(COUNTS);
        }
        try {
            Files.createDirectories(REPORT.getParent());
            Files.write(REPORT, text.getBytes(StandardCharsets.UTF_8));
        } catch (IOException ignored) {
            // 報告寫不出來不影響判定
        }
    }
}
