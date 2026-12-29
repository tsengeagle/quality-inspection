package com.tzuchi.his.quality.inspection.domain;

import com.tzuchi.his.quality.inspection.infrastructure.audit.AuditDetailJson;
import com.tzuchi.his.quality.inspection.domain.common.DomainEvent;
import com.tzuchi.his.quality.inspection.domain.project.event.ScoreSheetBoundToProjectEvent;
import com.tzuchi.his.quality.inspection.domain.reviewcase.event.CaseClosedWithoutRereviewEvent;
import com.tzuchi.his.quality.inspection.domain.reviewcase.event.InitialReviewCompletedEvent;
import com.tzuchi.his.quality.inspection.domain.reviewcase.event.InitialReviewFixedEvent;
import com.tzuchi.his.quality.inspection.domain.reviewcase.event.RereviewCompletedEvent;
import com.tzuchi.his.quality.inspection.domain.reviewcase.event.RereviewRevisedEvent;
import com.tzuchi.his.quality.inspection.domain.reviewcase.event.RereviewStartedEvent;
import com.tzuchi.his.quality.inspection.domain.reviewcase.event.RereviewerAssignedEvent;
import com.tzuchi.his.quality.inspection.domain.reviewcase.event.ReviewCaseAssignedEvent;
import com.tzuchi.his.quality.inspection.domain.reviewcase.event.ReviewCaseCancelledEvent;
import com.tzuchi.his.quality.inspection.domain.reviewcase.event.ReviewCaseClosedEvent;
import com.tzuchi.his.quality.inspection.domain.reviewcase.event.ReviewCaseEscalatedToRereviewEvent;
import com.tzuchi.his.quality.inspection.domain.reviewcase.event.ReviewCaseReassignedEvent;
import com.tzuchi.his.quality.inspection.domain.reviewcase.event.ReviewCaseReopenedEvent;
import com.tzuchi.his.quality.inspection.domain.reviewcase.event.ReviewCaseReturnedEvent;
import com.tzuchi.his.quality.inspection.domain.reviewcase.submission.ReviewStage;
import com.tzuchi.his.quality.inspection.domain.reviewcase.submission.event.InitialReviewStartedEvent;
import com.tzuchi.his.quality.inspection.domain.reviewcase.submission.event.ReviewDraftSavedEvent;
import com.tzuchi.his.quality.inspection.domain.reviewcase.submission.event.ReviewSubmissionRevisedEvent;
import com.tzuchi.his.quality.inspection.domain.reviewcase.submission.event.ReviewSubmissionSubmittedEvent;
import com.tzuchi.his.quality.inspection.domain.sampling.event.ReviewCasesSelectedEvent;
import com.tzuchi.his.quality.inspection.domain.sampling.event.SamplingBatchCompletedEvent;
import com.tzuchi.his.quality.inspection.domain.sampling.event.SamplingBatchFailedEvent;
import com.tzuchi.his.quality.inspection.domain.sampling.event.SamplingBatchStartedEvent;
import com.tzuchi.his.quality.inspection.domain.sampling.event.SamplingCandidatesPreparedEvent;
import com.tzuchi.his.quality.inspection.domain.scoresheet.event.ScoreSheetDraftCreatedEvent;
import com.tzuchi.his.quality.inspection.domain.scoresheet.event.ScoreSheetDraftUpdatedEvent;
import com.tzuchi.his.quality.inspection.domain.scoresheet.event.ScoreSheetVersionPublishedEvent;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;

import static org.junit.jupiter.api.Assertions.assertAll;
import static org.junit.jupiter.api.Assertions.assertEquals;

/**
 * D-098 第 4 點：事件 detail 的特徵測試。
 *
 * <p>對每一個有 detail 的事件（27 個）建實例，預期值是 D-098 重構<b>之前</b>寫進稽核表的字串
 * （重構之前的版本在 PR #235）。重構（detail 改成結構化、序列化移到稽核的寫入端）之後逐字相同，
 * 只有兩種例外，都在該處以「D-098 例外」註明重構之前的值：
 * <ol>
 *   <li>第 3 點之 1：原本會寫出不合法 JSON 的情況，改為合法的 JSON。</li>
 *   <li>第 3 點之 2：字串欄位是 null 時，原本輸出帶引號的 "null"，改為 JSON 的 null。</li>
 * </ol>
 *
 * <p>重構時只改了 {@link #written(DomainEvent)}（經過稽核寫入端的序列化）、
 * {@link #closedWithoutRereview(BigDecimal)}（事件改收 finalScore），以及標了「D-098 例外」的 6 個預期值。
 */
class EventDetailCharacterizationTest {

    private static final Object SOURCE = new Object();
    private static final Instant AT = Instant.parse("2026-01-02T03:04:05Z");
    private static final Instant DUE = Instant.parse("2026-06-30T15:59:00Z");

    private static final BigDecimal DECIMAL = new BigDecimal("85.50");
    private static final BigDecimal WHOLE = new BigDecimal("20");
    private static final BigDecimal TWO_ZEROS = new BigDecimal("10.00");

    /** 引號、反斜線、換行、中文。 */
    private static final String NASTY = "他說\"不行\"\\\n第二行";
    private static final String NASTY_ESCAPED = "他說\\\"不行\\\"\\\\\\n第二行";

    /** 寫進稽核表的 detail 字串：事件的結構化資料經過稽核寫入端的序列化（D-098 第 1、5 點）。 */
    private static String written(DomainEvent event) {
        return AuditDetailJson.write(event.getDetail());
    }

    private static CaseClosedWithoutRereviewEvent closedWithoutRereview(BigDecimal finalScore) {
        // D-098 第 6 點：由事件自己從 finalScore 建立 detail（重構之前由 CloseWithoutRereviewUseCase 組好字串傳入）
        return new CaseClosedWithoutRereviewEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", finalScore);
    }

    // ---- project ----

    @Test
    void scoreSheetBoundToProject() {
        assertAll(
                () -> assertEquals("{\"scoreSheetId\":\"ss1\"}",
                        written(new ScoreSheetBoundToProjectEvent(SOURCE, "e", AT, "u1", "U1", "p1", "H001", "ss1"))),
                // D-098 例外（第 3 點之 2）：重構之前是帶引號的 "null"，現在是 JSON 的 null
                () -> assertEquals("{\"scoreSheetId\":null}",
                        written(new ScoreSheetBoundToProjectEvent(SOURCE, "e", AT, "u1", "U1", "p1", "H001", null))));
    }

    // ---- score sheet ----

    @Test
    void scoreSheetDraftCreated() {
        assertAll(
                () -> assertEquals("{\"projectId\":\"p1\"}",
                        written(new ScoreSheetDraftCreatedEvent(SOURCE, "e", AT, "u1", "U1", "ss1", "p1", "H001"))),
                // D-098 例外（第 3 點之 2）：重構之前是帶引號的 "null"，現在是 JSON 的 null
                () -> assertEquals("{\"projectId\":null}",
                        written(new ScoreSheetDraftCreatedEvent(SOURCE, "e", AT, "u1", "U1", "ss1", null, "H001"))));
    }

    @Test
    void scoreSheetDraftUpdated() {
        assertEquals("{\"projectId\":\"p1\"}",
                written(new ScoreSheetDraftUpdatedEvent(SOURCE, "e", AT, "u1", "U1", "ss1", "p1", "H001")));
    }

    @Test
    void scoreSheetVersionPublished() {
        assertEquals("{\"projectId\":\"p1\"}",
                written(new ScoreSheetVersionPublishedEvent(SOURCE, "e", AT, "u1", "U1", "ss1", "p1", "H001")));
    }

    // ---- sampling ----

    @Test
    void samplingBatchStarted() {
        assertEquals("{\"projectId\":\"p1\",\"executionMode\":\"MANUAL\"}",
                written(new SamplingBatchStartedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "b1", "p1", "MANUAL")));
    }

    @Test
    void samplingCandidatesPrepared() {
        assertEquals("{\"populationCount\":100,\"eligibleCount\":80,\"excludedCount\":20}",
                written(new SamplingCandidatesPreparedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "b1", 100, 80, 20)));
    }

    @Test
    void reviewCasesSelected() {
        assertAll(
                () -> assertEquals("{\"selectedCount\":12}",
                        written(new ReviewCasesSelectedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "b1", 12))),
                () -> assertEquals("{\"selectedCount\":0}",
                        written(new ReviewCasesSelectedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "b1", 0))));
    }

    @Test
    void samplingBatchCompleted() {
        assertEquals("{\"projectId\":\"p1\",\"selectedCount\":12,\"populationCount\":100,\"eligibleCount\":80,\"excludedCount\":20}",
                written(new SamplingBatchCompletedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "b1", "p1", 12, 100, 80, 20)));
    }

    @Test
    void samplingBatchFailed() {
        assertAll(
                () -> assertEquals("{\"failureReason\":\"來源逾時\"}",
                        written(new SamplingBatchFailedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "b1", "來源逾時"))),
                // D-098 例外（第 3 點之 1）：重構之前沒有跳脫，寫出不合法的 JSON；現在是合法的 JSON
                () -> assertEquals("{\"failureReason\":\"" + NASTY_ESCAPED + "\"}",
                        written(new SamplingBatchFailedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "b1", NASTY))),
                // D-098 例外（第 3 點之 2）：重構之前是帶引號的 "null"，現在是 JSON 的 null
                () -> assertEquals("{\"failureReason\":null}",
                        written(new SamplingBatchFailedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "b1", null))));
    }

    // ---- review case：分派 ----

    @Test
    void reviewCaseAssigned() {
        assertAll(
                () -> assertEquals("{\"reviewerId\":\"r1\",\"dueAt\":\"2026-06-30T15:59:00Z\"}",
                        written(new ReviewCaseAssignedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", "r1", DUE))),
                // D-098 例外（第 3 點之 2）：重構之前是帶引號的 "null"，現在是 JSON 的 null
                () -> assertEquals("{\"reviewerId\":\"r1\",\"dueAt\":null}",
                        written(new ReviewCaseAssignedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", "r1", null))));
    }

    @Test
    void reviewCaseReopened() {
        assertAll(
                () -> assertEquals("{\"reviewerId\":\"r1\",\"dueAt\":\"2026-06-30T15:59:00Z\"}",
                        written(new ReviewCaseReopenedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", "r1", DUE))),
                // D-098 例外（第 3 點之 2）：重構之前是帶引號的 "null"，現在是 JSON 的 null
                () -> assertEquals("{\"reviewerId\":\"r1\",\"dueAt\":null}",
                        written(new ReviewCaseReopenedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", "r1", null))));
    }

    @Test
    void reviewCaseReassigned() {
        assertAll(
                () -> assertEquals("{\"previousReviewerId\":\"r1\",\"newReviewerId\":\"r2\",\"dueAt\":\"2026-06-30T15:59:00Z\"}",
                        written(new ReviewCaseReassignedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", "r1", "r2", DUE))),
                // 這個事件本來就用 Jackson：null 已經是 JSON 的 null，重構之後不變
                () -> assertEquals("{\"previousReviewerId\":null,\"newReviewerId\":\"r2\",\"dueAt\":null}",
                        written(new ReviewCaseReassignedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", null, "r2", null))));
    }

    @Test
    void rereviewerAssigned() {
        assertAll(
                () -> assertEquals("{\"rereviewerId\":\"rr1\"}",
                        written(new RereviewerAssignedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", "rr1", DUE, false))),
                () -> assertEquals("{\"rereviewerId\":\"rr1\",\"reassignment\":true}",
                        written(new RereviewerAssignedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", "rr1", DUE, true))));
    }

    // ---- review case：初審 ----

    @Test
    void initialReviewStarted() {
        assertEquals("{\"reviewerId\":\"r1\",\"submissionId\":\"s1\"}",
                written(new InitialReviewStartedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", "r1", "s1")));
    }

    @Test
    void reviewDraftSaved() {
        assertAll(
                () -> assertEquals("{\"caseId\":\"c1\",\"totalScore\":85.50}",
                        written(new ReviewDraftSavedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", "s1", DECIMAL))),
                () -> assertEquals("{\"caseId\":\"c1\",\"totalScore\":20}",
                        written(new ReviewDraftSavedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", "s1", WHOLE))),
                () -> assertEquals("{\"caseId\":\"c1\",\"totalScore\":10.00}",
                        written(new ReviewDraftSavedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", "s1", TWO_ZEROS))),
                () -> assertEquals("{\"caseId\":\"c1\",\"totalScore\":0}",
                        written(new ReviewDraftSavedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", "s1", BigDecimal.ZERO))),
                () -> assertEquals("{\"caseId\":\"c1\",\"totalScore\":null}",
                        written(new ReviewDraftSavedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", "s1", null))));
    }

    @Test
    void reviewSubmissionSubmitted() {
        assertAll(
                () -> assertEquals("{\"caseId\":\"c1\",\"totalScore\":85.50,\"reviewerId\":\"r1\"}",
                        written(new ReviewSubmissionSubmittedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", "s1",
                                ReviewStage.INITIAL, DECIMAL, "r1"))),
                () -> assertEquals("{\"caseId\":\"c1\",\"totalScore\":20,\"reviewerId\":\"rr1\"}",
                        written(new ReviewSubmissionSubmittedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", "s2",
                                ReviewStage.REREVIEW, WHOLE, "rr1"))));
    }

    @Test
    void reviewSubmissionRevised() {
        assertEquals("{\"caseId\":\"c1\",\"oldSubmissionId\":\"s1\",\"stage\":\"INITIAL\",\"revisionNo\":2}",
                written(new ReviewSubmissionRevisedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", "s1", "s2", "INITIAL", 2)));
    }

    @Test
    void initialReviewCompleted() {
        assertAll(
                () -> assertEquals("{\"projectId\":\"p1\",\"submissionId\":\"s1\",\"reviewerId\":\"r1\",\"totalScore\":85.50,\"qualityThreshold\":80}",
                        written(new InitialReviewCompletedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", "p1", "s1", "r1",
                                DECIMAL, new BigDecimal("80")))),
                () -> assertEquals("{\"projectId\":\"p1\",\"submissionId\":\"s1\",\"reviewerId\":\"r1\",\"totalScore\":20,\"qualityThreshold\":null}",
                        written(new InitialReviewCompletedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", "p1", "s1", "r1",
                                WHOLE, null))));
    }

    @Test
    void initialReviewFixed() {
        assertEquals("{\"submissionId\":\"s1\"}",
                written(new InitialReviewFixedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", "s1")));
    }

    @Test
    void reviewCaseReturned() {
        assertAll(
                () -> assertEquals("{\"reason\":\"資料不足\"}",
                        written(new ReviewCaseReturnedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", "資料不足"))),
                () -> assertEquals("{\"reason\":\"" + NASTY_ESCAPED + "\"}",
                        written(new ReviewCaseReturnedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", NASTY))),
                () -> assertEquals("{\"reason\":null}",
                        written(new ReviewCaseReturnedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", null))));
    }

    @Test
    void reviewCaseCancelled() {
        assertAll(
                () -> assertEquals("{\"reason\":\"重複抽選\"}",
                        written(new ReviewCaseCancelledEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", "重複抽選"))),
                () -> assertEquals("{\"reason\":\"" + NASTY_ESCAPED + "\"}",
                        written(new ReviewCaseCancelledEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", NASTY))),
                () -> assertEquals("{\"reason\":null}",
                        written(new ReviewCaseCancelledEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", null))));
    }

    // ---- review case：複審與結案 ----

    @Test
    void reviewCaseEscalatedToRereview() {
        assertAll(
                // D-190：多了 percentScore（拿來比品質線的百分制分數），在 score 與 threshold 之間
                () -> assertEquals("{\"score\":65.50,\"percentScore\":81.88,\"threshold\":80}",
                        written(ReviewCaseEscalatedToRereviewEvent.onFix(SOURCE, "e", AT, "u1", "U1", "H001", "c1", "p1", "s1",
                                new BigDecimal("65.50"), new BigDecimal("81.88"), new BigDecimal("80")))),
                () -> assertEquals("{\"trigger\":\"manual\"}",
                        written(ReviewCaseEscalatedToRereviewEvent.manual(SOURCE, "e", AT, "u1", "U1", "H001", "c1", "p1", DECIMAL))));
    }

    @Test
    void rereviewStarted() {
        assertEquals("{\"submissionId\":\"s2\"}",
                written(new RereviewStartedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", "s2", "rr1")));
    }

    @Test
    void rereviewCompleted() {
        assertAll(
                () -> assertEquals("{\"rereviewScore\":85.50,\"finalScore\":10.00}",
                        written(new RereviewCompletedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", "s2", "rr1", DECIMAL, TWO_ZEROS))),
                () -> assertEquals("{\"rereviewScore\":20,\"finalScore\":null}",
                        written(new RereviewCompletedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", "s2", "rr1", WHOLE, null))));
    }

    @Test
    void rereviewRevised() {
        assertAll(
                () -> assertEquals("{\"newSubmissionId\":\"s3\",\"oldSubmissionId\":\"s2\",\"rereviewScore\":85.50,\"finalScore\":10.00}",
                        written(new RereviewRevisedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", "s2", "s3", DECIMAL, TWO_ZEROS))),
                () -> assertEquals("{\"newSubmissionId\":\"s3\",\"oldSubmissionId\":\"s2\",\"rereviewScore\":20,\"finalScore\":null}",
                        written(new RereviewRevisedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", "s2", "s3", WHOLE, null))));
    }

    @Test
    void reviewCaseClosedAfterRereview() {
        assertEquals("{\"submissionId\":\"s2\"}",
                written(new ReviewCaseClosedEvent(SOURCE, "e", AT, "u1", "U1", "H001", "c1", "s2")));
    }

    @Test
    void caseClosedWithoutRereview() {
        assertAll(
                () -> assertEquals("{\"finalScore\":85.50}", written(closedWithoutRereview(DECIMAL))),
                () -> assertEquals("{\"finalScore\":20}", written(closedWithoutRereview(WHOLE))),
                () -> assertEquals("{\"finalScore\":10.00}", written(closedWithoutRereview(TWO_ZEROS))),
                () -> assertEquals("{\"finalScore\":null}", written(closedWithoutRereview(null))));
    }
}