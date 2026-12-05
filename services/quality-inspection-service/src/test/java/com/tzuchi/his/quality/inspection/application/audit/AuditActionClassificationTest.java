package com.tzuchi.his.quality.inspection.application.audit;

import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.*;

/**
 * D-128 第 3 點（E-07）：每一種稽核 action 都要被分類成「帶分數」或「不帶分數」。
 *
 * <p>帶分數的是 {@link ScoredDetailMask} 的白名單（D-071、D-078），會被遮罩；不帶分數的列在這裡。
 * 新增一種領域事件卻沒有分類時，這個測試失敗：帶分數就加進 {@code ScoredDetailMask}，不帶分數就加進
 * {@link #UNSCORED}。
 *
 * <p>action 從領域事件的原始碼讀（{@code super(..., "實體種類", id, "ACTION", ...)}）。讀不出字面值的事件也算失敗。
 * 只保證每一種都被分類，不保證分類正確。
 */
class AuditActionClassificationTest {

    private static final Path DOMAIN = Path.of("src/main/java/com/tzuchi/his/quality/inspection/domain");

    /** 不帶分數的 action，以「實體種類:action」表示。 */
    static final Set<String> UNSCORED = Set.of(
            "ReviewCase:ASSIGNED",
            "ReviewCase:REASSIGNED",
            "ReviewCase:CANCELLED",
            "ReviewCase:RETURNED",
            "ReviewCase:REOPENED",
            "ReviewCase:INITIAL_REVIEW_STARTED",
            "ReviewCase:INITIAL_REVIEW_FIXED",
            "ReviewCase:REREVIEWER_ASSIGNED",
            "ReviewCase:REREVIEW_STARTED",
            "ReviewCase:CASE_CLOSED_AFTER_REREVIEW",
            "ReviewSubmission:REVISED",
            "ReviewProject:CREATED",
            "ReviewProject:DRAFT_UPDATED",
            "ReviewProject:ACTIVATED",
            "ReviewProject:DEACTIVATED",
            "ReviewProject:VERSION_PUBLISHED",
            "ReviewProject:SCORE_SHEET_BOUND",
            "SamplingBatch:STARTED",
            "SamplingBatch:CANDIDATES_PREPARED",
            "SamplingBatch:CASES_SELECTED",
            "SamplingBatch:COMPLETED",
            "SamplingBatch:FAILED",
            "ScoreSheetDefinition:DRAFT_CREATED",
            "ScoreSheetDefinition:DRAFT_UPDATED",
            "ScoreSheetDefinition:VERSION_PUBLISHED");

    private static final Pattern SUPER_CALL = Pattern.compile("super\\s*\\(([^;]*)\\)\\s*;", Pattern.DOTALL);
    private static final Pattern ENTITY_AND_ACTION =
            Pattern.compile("\"([A-Za-z]+)\"\\s*,\\s*[\\w.()]+\\s*,\\s*\"([A-Z_]+)\"");

    @Test
    void everyAuditActionIsClassifiedExactlyOnce() {
        Map<String, String> actions = actionsOfDomainEvents();
        List<String> problems = new ArrayList<>();
        actions.forEach((action, event) -> {
            boolean scored = scored(action);
            boolean unscored = UNSCORED.contains(action);
            if (!scored && !unscored) {
                problems.add(event + " 的 " + action + " 沒有分類：帶分數就加進 ScoredDetailMask，不帶分數就加進 UNSCORED");
            } else if (scored && unscored) {
                problems.add(action + " 同時被分類成帶分數與不帶分數");
            }
        });
        assertTrue(problems.isEmpty(), String.join("\n", problems));
    }

    @Test
    void everyClassifiedActionStillExists() {
        Set<String> existing = actionsOfDomainEvents().keySet();
        Set<String> classified = new TreeSet<>(UNSCORED);
        ScoredDetailMask.SCORED_ACTIONS.forEach(a -> classified.add("ReviewCase:" + a));
        ScoredDetailMask.SCORED_SUBMISSION_ACTIONS.forEach(a -> classified.add("ReviewSubmission:" + a));
        classified.removeAll(existing);
        assertTrue(classified.isEmpty(), "分類裡有已經沒有事件的 action：" + classified);
    }

    @Test
    void readsTheActionsOfAllDomainEvents() {
        Map<String, String> actions = actionsOfDomainEvents();
        assertEquals(32, actions.size(), "領域事件的數量變了，確認這個測試讀得到每一種：" + actions.keySet());
    }

    private static boolean scored(String action) {
        String[] parts = action.split(":", 2);
        return ("ReviewCase".equals(parts[0]) && ScoredDetailMask.SCORED_ACTIONS.contains(parts[1]))
                || ("ReviewSubmission".equals(parts[0]) && ScoredDetailMask.SCORED_SUBMISSION_ACTIONS.contains(parts[1]));
    }

    /** 「實體種類:action」對應到宣告它的事件類別名稱。 */
    private static Map<String, String> actionsOfDomainEvents() {
        Map<String, String> actions = new TreeMap<>();
        List<String> unreadable = new ArrayList<>();
        for (Path file : domainEventFiles()) {
            String name = file.getFileName().toString().replace(".java", "");
            String source = read(file);
            Matcher call = SUPER_CALL.matcher(source);
            Matcher found = call.find() ? ENTITY_AND_ACTION.matcher(call.group(1)) : null;
            if (found == null || !found.find()) {
                unreadable.add(name);
                continue;
            }
            String previous = actions.put(found.group(1) + ":" + found.group(2), name);
            assertNull(previous, found.group(1) + ":" + found.group(2) + " 由兩個事件宣告：" + previous + "、" + name);
        }
        assertTrue(unreadable.isEmpty(), "讀不出 action 的領域事件（action 要寫成字面值）：" + unreadable);
        return actions;
    }

    private static List<Path> domainEventFiles() {
        assertTrue(Files.isDirectory(DOMAIN), "找不到 " + DOMAIN.toAbsolutePath());
        try (Stream<Path> walk = Files.walk(DOMAIN)) {
            return walk.filter(p -> p.toString().endsWith(".java"))
                    .filter(p -> read(p).contains("extends DomainEvent"))
                    .sorted()
                    .collect(Collectors.toList());
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static String read(Path file) {
        try {
            return Files.readString(file, StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
