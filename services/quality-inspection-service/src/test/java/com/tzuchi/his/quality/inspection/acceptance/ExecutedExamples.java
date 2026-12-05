package com.tzuchi.his.quality.inspection.acceptance;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * 驗收範例的執行紀錄（D-126）：執行器每接到一個範例就記一筆，測試 JVM 結束時寫成檔案。
 *
 * <p>測試框架只知道「這個測試沒有丟例外」。範例被列為測試、卻沒有交給執行器時，它照樣算通過。
 * 建置的閘門（buildSrc 的 gate.TestGate）拿這份紀錄核對：列出的每個範例都要在這裡，
 * 規格裡的每個範例也都要在這裡。</p>
 *
 * <p>檔案的位置與識別碼由 build.gradle 以系統屬性交給測試 JVM：{@code acceptance.executed.report}、
 * {@code acceptance.executed.runId}。沒有指定位置（例如在 IDE 裡跑單一測試）就不寫。</p>
 */
public final class ExecutedExamples {

    static final String REPORT_PROPERTY = "acceptance.executed.report";
    static final String RUN_ID_PROPERTY = "acceptance.executed.runId";

    private static final List<String> EXECUTED = Collections.synchronizedList(new ArrayList<>());
    private static final AtomicBoolean HOOKED = new AtomicBoolean();

    private ExecutedExamples() {}

    /** @param id 「目錄/範例名稱」，與測試的名稱相同 */
    static void record(String id) {
        EXECUTED.add(id);
        if (HOOKED.compareAndSet(false, true)) {
            Runtime.getRuntime().addShutdownHook(new Thread(ExecutedExamples::writeQuietly, "acceptance-executed-examples"));
        }
    }

    /** 第一行是識別碼，之後一行一個範例，依執行的順序。 */
    static String render(String runId, List<String> executed) {
        StringBuilder out = new StringBuilder("run-id: ").append(runId).append('\n');
        for (String id : executed) {
            out.append(id).append('\n');
        }
        return out.toString();
    }

    private static void writeQuietly() {
        String report = System.getProperty(REPORT_PROPERTY);
        if (report == null || report.isEmpty()) {
            return;
        }
        List<String> snapshot;
        synchronized (EXECUTED) {
            snapshot = new ArrayList<>(EXECUTED);
        }
        try {
            Path path = Paths.get(report);
            Files.createDirectories(path.getParent());
            Files.write(path, render(System.getProperty(RUN_ID_PROPERTY, ""), snapshot).getBytes(StandardCharsets.UTF_8));
        } catch (IOException | RuntimeException e) {
            // 寫不出來時不讓 JVM 的結束出錯；閘門會因為沒有本次的紀錄而未通過。
            System.err.println("驗收範例的執行紀錄寫不出來：" + e);
        }
    }
}
