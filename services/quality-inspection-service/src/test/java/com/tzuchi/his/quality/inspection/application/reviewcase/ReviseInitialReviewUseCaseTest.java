package com.tzuchi.his.quality.inspection.application.reviewcase;

import com.tzuchi.his.quality.inspection.infrastructure.audit.AuditDetailJson;
import com.tzuchi.his.quality.inspection.application.common.AccessDeniedException;
import com.tzuchi.his.quality.inspection.application.common.ActorContext;
import com.tzuchi.his.quality.inspection.application.common.DomainRole;
import com.tzuchi.his.quality.inspection.application.common.RoleDeniedException;
import com.tzuchi.his.quality.inspection.application.reviewcase.dto.AnswerInput;
import com.tzuchi.his.quality.inspection.domain.common.DomainRuleViolationException;
import com.tzuchi.his.quality.inspection.domain.common.DomainStateConflictException;
import com.tzuchi.his.quality.inspection.domain.common.MedicalRecordType;
import com.tzuchi.his.quality.inspection.domain.common.ResourceNotFoundException;
import com.tzuchi.his.quality.inspection.domain.reviewcase.CaseStatus;
import com.tzuchi.his.quality.inspection.domain.reviewcase.ReviewCase;
import com.tzuchi.his.quality.inspection.domain.reviewcase.submission.AnswerItem;
import com.tzuchi.his.quality.inspection.domain.reviewcase.submission.ReviewSubmission;
import com.tzuchi.his.quality.inspection.domain.reviewcase.submission.SubmissionStatus;
import com.tzuchi.his.quality.inspection.domain.reviewcase.submission.event.ReviewSubmissionRevisedEvent;
import com.tzuchi.his.quality.inspection.domain.scoresheet.*;
import com.tzuchi.his.quality.inspection.testfixture.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import java.time.Clock;

class ReviseInitialReviewUseCaseTest {

    private InMemoryReviewCaseRepository caseRepo;
    private InMemoryReviewSubmissionRepository submissionRepo;
    private InMemoryScoreSheetRepository scoreSheetRepo;
    private CapturingDomainEventPublisher eventPublisher;
    private ReviseInitialReviewUseCase useCase;

    private static final String CASE_ID = "c1";
    private static final String SUBMISSION_ID = "sub-1";
    private static final String PROJECT_ID = "p1";
    private static final String HOSPITAL_ID = "H001";
    private static final String REVIEWER_ID = "reviewer-1";
    private static final String SCORE_SHEET_ID = "ss-1";

    @BeforeEach
    void setUp() {
        caseRepo = new InMemoryReviewCaseRepository();
        submissionRepo = new InMemoryReviewSubmissionRepository();
        scoreSheetRepo = new InMemoryScoreSheetRepository();
        eventPublisher = new CapturingDomainEventPublisher();
        ScoreCalculationService scoreCalcService = new ScoreCalculationService();
        useCase = new ReviseInitialReviewUseCase(
                caseRepo, submissionRepo, scoreSheetRepo, eventPublisher, scoreCalcService, Clock.systemDefaultZone(), () -> java.util.UUID.randomUUID().toString());
    }

    private ActorContext reviewer() {
        return new ActorContext(REVIEWER_ID, "Test Reviewer",
                EnumSet.of(DomainRole.REVIEWER), Optional.of(HOSPITAL_ID));
    }

    private ScoreSheetDefinition seedScoreSheet() {
        ScoreSheetDefinition ss = ScoreSheetDefinition.createDraft(SCORE_SHEET_ID, PROJECT_ID);
        ScoreSheetSection section = new ScoreSheetSection("sec-1", "Section 1");
        section.addItem(new ScoreItem("Q001", "Q001", "Bool Question", ScoreType.BOOLEAN,
                new BigDecimal("10"), new BigDecimal("1.0"),
                RequiredRule.ALWAYS_REQUIRED, null));
        section.addItem(new ScoreItem("Q002", "Q002", "Range Question", ScoreType.RANGE,
                new BigDecimal("20"), new BigDecimal("0.5"),
                RequiredRule.OPTIONAL, null));
        ss.addSection(section);
        ss.publishVersion();
        scoreSheetRepo.save(ss);
        return ss;
    }

    private ReviewCase seedCompletedCase() {
        ReviewCase rc = ReviewCase.createFromSampling(
                CASE_ID, "b1", PROJECT_ID, HOSPITAL_ID, "SK-001", MedicalRecordType.OUTPATIENT);
        rc.assignReviewer(REVIEWER_ID, Instant.parse("2026-02-01T23:59:00Z"), Instant.now());
        rc.startInitialReview(SUBMISSION_ID, com.tzuchi.his.quality.inspection.domain.scoresheet.ScoreSheetVersionId.of(SCORE_SHEET_ID, 1));
        rc.completeInitialReview(new BigDecimal("17.5"));
        caseRepo.save(rc);
        return rc;
    }

    private ReviewSubmission seedSubmittedSubmission() {
        ReviewSubmission sub = ReviewSubmission.createInitialDraft(
                SUBMISSION_ID, CASE_ID, REVIEWER_ID, com.tzuchi.his.quality.inspection.domain.scoresheet.ScoreSheetVersionId.of(SCORE_SHEET_ID, 1), Instant.now());
        List<AnswerItem> answers = Arrays.asList(
                AnswerItem.ofScored("Q001", "true", new BigDecimal("10.0")),
                AnswerItem.ofScored("Q002", "15", new BigDecimal("7.5"))
        );
        sub.updateDraft(answers, new BigDecimal("17.5"), "initial comment", Instant.now());
        sub.submit(Instant.now());
        submissionRepo.save(sub);
        return sub;
    }

    private List<AnswerInput> revisedAnswers() {
        return Arrays.asList(
                new AnswerInput("Q001", "true"),
                new AnswerInput("Q002", "18")
        );
    }

    @Test
    void revise_happyPath_createsNewSubmission() {
        seedScoreSheet();
        seedCompletedCase();
        seedSubmittedSubmission();

        RevisionResult result = useCase.execute(
                reviewer(), CASE_ID, SUBMISSION_ID, revisedAnswers(), "revised comment");

        assertNotNull(result.getNewSubmissionId());
        assertEquals(SUBMISSION_ID, result.getOldSubmissionId());
        assertEquals(2, result.getRevisionNo());
        assertEquals("SUBMITTED", result.getStatus());
        assertEquals("INITIAL", result.getStage());
        assertEquals(CASE_ID, result.getCaseId());

        // Old submission is SUPERSEDED
        ReviewSubmission oldSub = submissionRepo.store.get(SUBMISSION_ID);
        assertEquals(SubmissionStatus.SUPERSEDED, oldSub.getStatus());
        assertEquals(result.getNewSubmissionId(), oldSub.getSupersededBySubmissionId());

        // New submission exists and is SUBMITTED
        ReviewSubmission newSub = submissionRepo.store.get(result.getNewSubmissionId());
        assertNotNull(newSub);
        assertEquals(SubmissionStatus.SUBMITTED, newSub.getStatus());
        assertEquals(2, newSub.getRevisionNo());
        assertEquals("revised comment", newSub.getComment());

        // Case finalScore updated
        ReviewCase savedCase = caseRepo.store.get(CASE_ID);
        assertEquals(result.getTotalScore(), savedCase.getFinalScore());
        assertEquals(result.getNewSubmissionId(), savedCase.getLatestInitialSubmissionId());

        // Event published
        assertEquals(1, eventPublisher.events.size());
        assertInstanceOf(ReviewSubmissionRevisedEvent.class, eventPublisher.events.get(0));
    }

    @Test
    void revise_actorNotReviewer_throwsUnauthorized() {
        ActorContext manager = new ActorContext("u1", "Manager",
                EnumSet.of(DomainRole.HOSPITAL_MANAGER), Optional.of(HOSPITAL_ID));

        assertThrows(RoleDeniedException.class,
                () -> useCase.execute(manager, CASE_ID, SUBMISSION_ID, revisedAnswers(), null));
    }

    @Test
    void revise_caseNotFound_throwsNotFound() {
        assertThrows(ResourceNotFoundException.class,
                () -> useCase.execute(reviewer(), "nonexistent", SUBMISSION_ID, revisedAnswers(), null));
    }

    @Test
    void revise_caseClosed_throwsConflict() {
        seedScoreSheet();
        // Use reconstitute() since forceStatus is package-private in domain.reviewcase
        ReviewCase rc = ReviewCase.reconstitute(
                CASE_ID, "b1", PROJECT_ID, HOSPITAL_ID, "SK-001", MedicalRecordType.OUTPATIENT,
                CaseStatus.CLOSED, null, null,
                null, null, null, Instant.now(), null, null, null,
                null, null, null, null);
        caseRepo.save(rc);

        assertThrows(DomainStateConflictException.class,
                () -> useCase.execute(reviewer(), CASE_ID, SUBMISSION_ID, revisedAnswers(), null));
    }

    @Test
    void revise_caseCancelled_throwsConflict() {
        seedScoreSheet();
        // Use reconstitute() since forceStatus is package-private in domain.reviewcase
        ReviewCase rc = ReviewCase.reconstitute(
                CASE_ID, "b1", PROJECT_ID, HOSPITAL_ID, "SK-001", MedicalRecordType.OUTPATIENT,
                CaseStatus.CANCELLED, null, null,
                null, null, Instant.now(), null, null, null, null,
                null, null, null, null);
        caseRepo.save(rc);

        assertThrows(DomainStateConflictException.class,
                () -> useCase.execute(reviewer(), CASE_ID, SUBMISSION_ID, revisedAnswers(), null));
    }

    @Test
    void revise_submissionNotFound_throwsNotFound() {
        seedScoreSheet();
        seedCompletedCase();

        assertThrows(ResourceNotFoundException.class,
                () -> useCase.execute(reviewer(), CASE_ID, "nonexistent", revisedAnswers(), null));
    }

    @Test
    void revise_submissionCaseIdMismatch_throwsConflict_D083() {
        seedScoreSheet();
        seedCompletedCase();

        // Submission belongs to different case
        ReviewSubmission sub = ReviewSubmission.createInitialDraft(
                SUBMISSION_ID, "different-case", REVIEWER_ID, com.tzuchi.his.quality.inspection.domain.scoresheet.ScoreSheetVersionId.of(SCORE_SHEET_ID, 1), Instant.now());
        sub.submit(Instant.now());
        submissionRepo.save(sub);

        // D-083 第 4 點：不屬於本案一律 409 CONFLICT
        DomainStateConflictException e = assertThrows(DomainStateConflictException.class,
                () -> useCase.execute(reviewer(), CASE_ID, SUBMISSION_ID, revisedAnswers(), null));
        assertEquals("CONFLICT", e.getErrorCode());
    }

    @Test
    void revise_submissionNotInitialStage_throwsConflict_D083() {
        seedScoreSheet();
        seedCompletedCase();

        // Create a REREVIEW stage submission via reconstitute
        ReviewSubmission sub = ReviewSubmission.reconstitute(
                SUBMISSION_ID, CASE_ID, com.tzuchi.his.quality.inspection.domain.reviewcase.submission.ReviewStage.REREVIEW,
                REVIEWER_ID, SubmissionStatus.SUBMITTED, 1,
                Collections.emptyList(), BigDecimal.ZERO, null, Instant.now(),
                SCORE_SHEET_ID, null, null, Instant.now(), Instant.now());
        submissionRepo.save(sub);

        // D-083 第 4 點：不是初審一律 409 CONFLICT（SUBMISSION_NOT_INITIAL 停用）
        DomainStateConflictException e = assertThrows(DomainStateConflictException.class,
                () -> useCase.execute(reviewer(), CASE_ID, SUBMISSION_ID, revisedAnswers(), null));
        assertEquals("CONFLICT", e.getErrorCode());
    }

    @Test
    void revise_actorNotSubmissionOwner_throwsAccessDenied() {
        seedScoreSheet();
        seedCompletedCase();
        seedSubmittedSubmission();

        ActorContext other = new ActorContext("other-reviewer", "Other",
                EnumSet.of(DomainRole.REVIEWER), Optional.of(HOSPITAL_ID));

        assertThrows(AccessDeniedException.class,
                () -> useCase.execute(other, CASE_ID, SUBMISSION_ID, revisedAnswers(), null));
    }

    @Test
    void revise_submissionIsDraft_throwsConflict() {
        seedScoreSheet();
        seedCompletedCase();

        // Submission in DRAFT status (not submitted)
        ReviewSubmission sub = ReviewSubmission.createInitialDraft(
                SUBMISSION_ID, CASE_ID, REVIEWER_ID, com.tzuchi.his.quality.inspection.domain.scoresheet.ScoreSheetVersionId.of(SCORE_SHEET_ID, 1), Instant.now());
        submissionRepo.save(sub);

        assertThrows(DomainStateConflictException.class,
                () -> useCase.execute(reviewer(), CASE_ID, SUBMISSION_ID, revisedAnswers(), null));
    }

    @Test
    void revise_scoreSheetNotFound_throwsNotFound() {
        // Case is completed but score sheet is NOT seeded
        seedCompletedCase();
        seedSubmittedSubmission();

        assertThrows(ResourceNotFoundException.class,
                () -> useCase.execute(reviewer(), CASE_ID, SUBMISSION_ID, revisedAnswers(), null));
    }

    // --- D-083 ---

    @Test
    void revise_requiredItemMissing_rejectsWithoutMutation_D083() {
        seedScoreSheet();
        seedCompletedCase();
        seedSubmittedSubmission();

        DomainRuleViolationException e = assertThrows(DomainRuleViolationException.class,
                () -> useCase.execute(reviewer(), CASE_ID, SUBMISSION_ID,
                        Collections.singletonList(new AnswerInput("Q002", "18")), "revised"));
        assertEquals("REQUIRED_ITEMS_NOT_ANSWERED", e.getErrorCode());
        assertEquals(SubmissionStatus.SUBMITTED, submissionRepo.store.get(SUBMISSION_ID).getStatus());
        assertEquals(1, submissionRepo.store.size());
        assertTrue(eventPublisher.events.isEmpty());
    }

    @Test
    void revise_noChanges_rejectsWithoutMutation_D083() {
        seedScoreSheet();
        seedCompletedCase();
        seedSubmittedSubmission();

        // 答案順序不同、數值寫法不同仍視為相同（D-044）
        DomainStateConflictException e = assertThrows(DomainStateConflictException.class,
                () -> useCase.execute(reviewer(), CASE_ID, SUBMISSION_ID,
                        Arrays.asList(new AnswerInput("Q002", "15.0"), new AnswerInput("Q001", "true")),
                        "initial comment"));
        assertEquals("NO_CHANGES", e.getErrorCode());
        assertEquals(SubmissionStatus.SUBMITTED, submissionRepo.store.get(SUBMISSION_ID).getStatus());
        assertTrue(eventPublisher.events.isEmpty());
    }

    @Test
    void revise_commentOnlyChange_isAChange_D083() {
        seedScoreSheet();
        seedCompletedCase();
        seedSubmittedSubmission();

        RevisionResult result = useCase.execute(reviewer(), CASE_ID, SUBMISSION_ID,
                Arrays.asList(new AnswerInput("Q001", "true"), new AnswerInput("Q002", "15")), "new comment");
        assertEquals(2, result.getRevisionNo());
    }

    @Test
    void revise_fixedInitialReview_rejectsBeforeRequiredItems_D083() {
        seedScoreSheet();
        ReviewCase rc = seedCompletedCase();
        rc.fixInitialReview(SUBMISSION_ID, REVIEWER_ID, Instant.parse("2026-01-01T00:00:00Z"),
                new BigDecimal("17.5"), new BigDecimal("80"));
        caseRepo.save(rc);
        seedSubmittedSubmission();

        // 第 7 點：未固定的檢查在必答題之前
        DomainStateConflictException e = assertThrows(DomainStateConflictException.class,
                () -> useCase.execute(reviewer(), CASE_ID, SUBMISSION_ID, Collections.emptyList(), null));
        assertEquals("INVALID_STATE_TRANSITION", e.getErrorCode());
    }

    @Test
    void revise_eventCarriesProperties_D083() {
        seedScoreSheet();
        seedCompletedCase();
        seedSubmittedSubmission();

        RevisionResult result = useCase.execute(reviewer(), CASE_ID, SUBMISSION_ID, revisedAnswers(), "revised");

        ReviewSubmissionRevisedEvent event = (ReviewSubmissionRevisedEvent) eventPublisher.events.get(0);
        assertEquals(CASE_ID, event.getCaseId());
        assertEquals(SUBMISSION_ID, event.getOldSubmissionId());
        assertEquals(result.getNewSubmissionId(), event.getNewSubmissionId());
        assertEquals("INITIAL", event.getStage());
        assertEquals(2, event.getRevisionNo());
        assertEquals("{\"caseId\":\"" + CASE_ID + "\",\"oldSubmissionId\":\"" + SUBMISSION_ID
                + "\",\"stage\":\"INITIAL\",\"revisionNo\":2}", AuditDetailJson.write(event.getDetail()));
    }
}
