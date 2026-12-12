package com.tzuchi.his.quality.inspection.domain.sampling;

import com.tzuchi.his.quality.inspection.domain.common.DomainRuleViolationException;
import com.tzuchi.his.quality.inspection.domain.common.DomainStateConflictException;
import com.tzuchi.his.quality.inspection.domain.common.MedicalRecordType;
import org.junit.jupiter.api.Test;

import java.util.Arrays;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import java.time.Instant;

class SamplingBatchTest {

    @Test
    void start_shouldCreateBatchInStartedStatus() {
        SamplingBatch batch = createBatch("b1", "p1", ExecutionMode.MANUAL);

        assertEquals("b1", batch.getBatchId());
        assertEquals(BatchStatus.STARTED, batch.getStatus());
        assertNotNull(batch.getStartedAt());
    }

    @Test
    void selectCases_noDuplicates_shouldSucceed() {
        SamplingBatch batch = createBatch("b1", "p1", ExecutionMode.MANUAL);
        batch.recordCandidateCount(10, 8, 2);

        List<SelectedCaseRef> cases = Arrays.asList(
                new SelectedCaseRef("C1", "H1", MedicalRecordType.OUTPATIENT),
                new SelectedCaseRef("C2", "H1", MedicalRecordType.INPATIENT)
        );
        batch.selectCases(cases);

        assertEquals(2, batch.getSelectedCount());
        assertEquals(BatchStatus.SAMPLING, batch.getStatus());
    }

    @Test
    void selectCases_duplicateInSameBatch_shouldThrow() {
        SamplingBatch batch = createBatch("b1", "p1", ExecutionMode.MANUAL);
        batch.recordCandidateCount(10, 8, 2);

        List<SelectedCaseRef> cases = Arrays.asList(
                new SelectedCaseRef("C1", "H1", MedicalRecordType.OUTPATIENT),
                new SelectedCaseRef("C1", "H1", MedicalRecordType.OUTPATIENT)
        );

        assertThrows(DomainStateConflictException.class, () -> batch.selectCases(cases));
    }

    @Test
    void selectCases_duplicateWithExisting_shouldThrow() {
        SamplingBatch batch = createBatch("b1", "p1", ExecutionMode.MANUAL);
        batch.recordCandidateCount(10, 8, 2);

        batch.selectCases(List.of(
                new SelectedCaseRef("C1", "H1", MedicalRecordType.OUTPATIENT)
        ));

        assertThrows(DomainStateConflictException.class, () ->
                batch.selectCases(List.of(
                        new SelectedCaseRef("C1", "H1", MedicalRecordType.OUTPATIENT)
                ))
        );
    }

    @Test
    void complete_shouldTransitionToCompleted() {
        SamplingBatch batch = createBatch("b1", "p1", ExecutionMode.MANUAL);
        batch.recordCandidateCount(10, 8, 2);
        batch.selectCases(List.of(
                new SelectedCaseRef("C1", "H1", MedicalRecordType.OUTPATIENT)
        ));

        batch.complete(Instant.now());

        assertEquals(BatchStatus.COMPLETED, batch.getStatus());
        assertNotNull(batch.getFinishedAt());
    }

    @Test
    void complete_selectedExceedsEligible_shouldThrow() {
        SamplingBatch batch = createBatch("b1", "p1", ExecutionMode.MANUAL);
        batch.recordCandidateCount(2, 1, 1);
        batch.selectCases(List.of(
                new SelectedCaseRef("C1", "H1", MedicalRecordType.OUTPATIENT),
                new SelectedCaseRef("C2", "H1", MedicalRecordType.OUTPATIENT)
        ));

        assertThrows(DomainStateConflictException.class, () -> batch.complete(Instant.now()));
    }

    @Test
    void completedBatch_isImmutable() {
        SamplingBatch batch = createBatch("b1", "p1", ExecutionMode.MANUAL);
        batch.recordCandidateCount(10, 8, 2);
        batch.selectCases(List.of(
                new SelectedCaseRef("C1", "H1", MedicalRecordType.OUTPATIENT)
        ));
        batch.complete(Instant.now());

        assertThrows(DomainStateConflictException.class,
                () -> batch.recordCandidateCount(5, 5, 0));
        assertThrows(DomainStateConflictException.class,
                () -> batch.selectCases(List.of(
                        new SelectedCaseRef("C99", "H1", MedicalRecordType.OUTPATIENT)
                )));
    }

    @Test
    void fail_shouldTransitionToFailed() {
        SamplingBatch batch = createBatch("b1", "p1", ExecutionMode.MANUAL);

        batch.fail("test error", Instant.now());

        assertEquals(BatchStatus.FAILED, batch.getStatus());
    }

    @Test
    void fail_completedBatch_shouldThrow() {
        SamplingBatch batch = createBatch("b1", "p1", ExecutionMode.MANUAL);
        batch.recordCandidateCount(10, 8, 2);
        batch.selectCases(List.of(
                new SelectedCaseRef("C1", "H1", MedicalRecordType.OUTPATIENT)
        ));
        batch.complete(Instant.now());

        assertThrows(DomainStateConflictException.class, () -> batch.fail("cannot fail completed", Instant.now()));
    }

    @Test
    void markRetryOf_retryMode_shouldSucceed() {
        SamplingBatch batch = createBatch("b2", "p1", ExecutionMode.RETRY);

        batch.markRetryOf("b1");

        assertEquals("b1", batch.getRetryOfBatchId());
    }

    @Test
    void markRetryOf_nonRetryMode_shouldThrow() {
        SamplingBatch batch = createBatch("b1", "p1", ExecutionMode.MANUAL);

        assertThrows(DomainStateConflictException.class, () -> batch.markRetryOf("b0"));
    }

    @Test
    void negativeMetrics_shouldThrow() {
        SamplingBatch batch = createBatch("b1", "p1", ExecutionMode.MANUAL);

        assertThrows(DomainRuleViolationException.class,
                () -> batch.recordCandidateCount(-1, 0, 0));
    }

    /** SB-INV-01：合格數與排除數也不得為負。 */
    @Test
    void negativeEligibleOrExcludedCount_shouldThrow() {
        SamplingBatch batch = createBatch("b1", "p1", ExecutionMode.MANUAL);

        assertThrows(DomainRuleViolationException.class,
                () -> batch.recordCandidateCount(0, -1, 0));
        assertThrows(DomainRuleViolationException.class,
                () -> batch.recordCandidateCount(0, 0, -1));
    }

    /** SB-INV-02：FAILED 的批次不再改變。 */
    @Test
    void failedBatch_isImmutable() {
        SamplingBatch batch = createBatch("b1", "p1", ExecutionMode.MANUAL);
        batch.fail("test error", Instant.now());

        assertThrows(DomainStateConflictException.class,
                () -> batch.recordCandidateCount(5, 5, 0));
        assertThrows(DomainStateConflictException.class,
                () -> batch.selectCases(List.of(
                        new SelectedCaseRef("C1", "H1", MedicalRecordType.OUTPATIENT)
                )));
        assertThrows(DomainStateConflictException.class, () -> batch.complete(Instant.now()));
        assertEquals(BatchStatus.FAILED, batch.getStatus());
    }

    @Test
    void ruleSnapshot_nullProjectVersionId_shouldThrow() {
        assertThrows(NullPointerException.class, () ->
                new RuleSnapshot(null, 1, "SS-001-v1", "MANUAL", null));
    }

    @Test
    void ruleSnapshot_nullScoreSheetVersionId_shouldThrow() {
        assertThrows(NullPointerException.class, () ->
                new RuleSnapshot("PV-001-v1", 1, null, "MANUAL", null));
    }

    @Test
    void ruleSnapshot_nullSamplingPolicy_shouldThrow() {
        assertThrows(NullPointerException.class, () ->
                new RuleSnapshot("PV-001-v1", 1, "SS-001-v1", null, null));
    }

    @Test
    void ruleSnapshot_shouldPreserveAllFields() {
        RuleSnapshot snapshot = new RuleSnapshot("PV-001-v2", 2, "SS-001-v1",
                "MANUAL", "{\"key\":\"value\"}");
        assertEquals("PV-001-v2", snapshot.getProjectVersionId());
        assertEquals(2, snapshot.getProjectVersionNumber());
        assertEquals("SS-001-v1", snapshot.getScoreSheetVersionId());
        assertEquals("MANUAL", snapshot.getSamplingPolicy());
        assertEquals("{\"key\":\"value\"}", snapshot.getSnapshotSummary());
    }

    private SamplingBatch createBatch(String batchId, String projectId, ExecutionMode mode) {
        return SamplingBatch.start(batchId, projectId, mode,
                new RuleSnapshot("PV-001-v1", 1, "SS-001-v1", "MANUAL", null), Instant.now());
    }
}
