package com.tzuchi.his.quality.inspection.application.reviewcase;

import java.util.List;
import com.tzuchi.his.quality.inspection.application.reviewcase.dto.AnswerInput;
import com.tzuchi.his.quality.inspection.application.common.ActorContext;
import com.tzuchi.his.quality.inspection.application.common.AccessDeniedException;
import com.tzuchi.his.quality.inspection.application.common.DomainRole;
import com.tzuchi.his.quality.inspection.application.common.RoleDeniedException;
import com.tzuchi.his.quality.inspection.domain.common.MedicalRecordType;
import com.tzuchi.his.quality.inspection.domain.reviewcase.ReviewCase;
import com.tzuchi.his.quality.inspection.domain.reviewcase.submission.ReviewSubmission;
import com.tzuchi.his.quality.inspection.domain.reviewcase.submission.SubmissionStatus;
import com.tzuchi.his.quality.inspection.testfixture.CapturingDomainEventPublisher;
import com.tzuchi.his.quality.inspection.testfixture.InMemoryReviewCaseRepository;
import com.tzuchi.his.quality.inspection.testfixture.InMemoryReviewSubmissionRepository;
import com.tzuchi.his.quality.inspection.testfixture.InMemoryScoreSheetRepository;
import com.tzuchi.his.quality.inspection.domain.common.DomainValidationException;
import com.tzuchi.his.quality.inspection.domain.scoresheet.ScoreItem;
import com.tzuchi.his.quality.inspection.domain.scoresheet.ScoreSheetDefinition;
import com.tzuchi.his.quality.inspection.domain.scoresheet.ScoreSheetSection;
import com.tzuchi.his.quality.inspection.domain.scoresheet.ScoreSheetVersionId;
import com.tzuchi.his.quality.inspection.domain.scoresheet.ScoreType;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Collections;
import java.util.EnumSet;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import java.time.Clock;

class SaveRereviewDraftUseCaseTest {

    private InMemoryReviewCaseRepository caseRepository;
    private InMemoryReviewSubmissionRepository submissionRepository;
    private InMemoryScoreSheetRepository scoreSheetRepository;
    private SaveRereviewDraftUseCase useCase;

    @BeforeEach
    void setUp() {
        caseRepository = new InMemoryReviewCaseRepository();
        submissionRepository = new InMemoryReviewSubmissionRepository();
        scoreSheetRepository = new InMemoryScoreSheetRepository();
        ScoreSheetDefinition ss = ScoreSheetDefinition.createDraft("ss-1", "p1");
        ScoreSheetSection section = new ScoreSheetSection("sec-1", "Section 1");
        section.addItem(new ScoreItem("Q001", "Q001", "Bool Question", ScoreType.BOOLEAN,
                new BigDecimal("10"), new BigDecimal("1.0")));
        section.addItem(new ScoreItem("Q002", "Q002", "Range Question", ScoreType.RANGE,
                new BigDecimal("20"), new BigDecimal("0.5")));
        ss.addSection(section);
        ss.publishVersion();
        scoreSheetRepository.save(ss);
        useCase = new SaveRereviewDraftUseCase(caseRepository, submissionRepository,
                scoreSheetRepository, new ScoreCalculationService(),
                new CapturingDomainEventPublisher(), Clock.systemDefaultZone(), () -> java.util.UUID.randomUUID().toString());
    }

    private ActorContext rereviewerActor() {
        return new ActorContext("rereviewer-1", "ReReviewer",
                EnumSet.of(DomainRole.REREVIEWER), Optional.of("H001"));
    }

    private void seedCaseAndDraft() {
        ReviewCase rc = ReviewCase.createFromSampling(
                "c1", "b1", "p1", "H001", "SK-001", MedicalRecordType.OUTPATIENT);
        rc.assignReviewer("reviewer-1", Instant.now(), Instant.now());
        rc.startInitialReview("sub-init", "ss-1");
        rc.completeInitialReview(new BigDecimal("90"));
        // D-054：先固定初審，才依品質線判斷流向。
        rc.fixInitialReview(rc.getLatestInitialSubmissionId(), "reviewer-1",
                java.time.Instant.parse("2026-01-01T00:00:00Z"), new BigDecimal("90"), new BigDecimal("80"));
        rc.assignRereviewer("rereviewer-1", Instant.parse("2026-06-30T23:59:00Z"), Instant.now());
        rc.startRereview("rereviewer-1");
        com.tzuchi.his.quality.inspection.domain.reviewcase.ReviewCaseTestSupport.pointRereviewAt(rc, "sub-r1");
        caseRepository.save(rc);

        ReviewSubmission draft = ReviewSubmission.createRereviewDraft("sub-r1", "c1", "rereviewer-1",
                ScoreSheetVersionId.of("ss-1", 1), Instant.now());
        submissionRepository.save(draft);
    }

    @Test
    void execute_happyPath_shouldSaveDraft() {
        seedCaseAndDraft();

        SaveDraftResult result = useCase.execute(rereviewerActor(), "c1", "sub-r1", Collections.emptyList(), "draft comment");

        assertNotNull(result.getSubmissionId());
        assertEquals("DRAFT", result.getStatus());
        assertEquals("REREVIEW", result.getStage());

        ReviewSubmission saved = submissionRepository.findById("sub-r1").orElseThrow();
        assertEquals(SubmissionStatus.DRAFT, saved.getStatus());
        assertEquals("draft comment", saved.getComment());
    }

    // D-106 第 3 點：開始複審時是 0
    @Test
    void newRereviewDraft_isScoredZero() {
        seedCaseAndDraft();

        assertEquals(0, BigDecimal.ZERO.compareTo(submissionRepository.findById("sub-r1").orElseThrow().getTotalScore()));
    }

    // D-106 第 2 點：保存時計分，與初審相同
    @Test
    void execute_withAnswers_shouldScoreTheDraft() {
        seedCaseAndDraft();

        SaveDraftResult result = useCase.execute(rereviewerActor(), "c1", "sub-r1",
                List.of(new AnswerInput("Q001", "true"), new AnswerInput("Q002", "15")), "draft comment");

        // Q001 BOOLEAN true：10 × 1.0；Q002 RANGE 15：15 × 0.5
        assertEquals(0, new BigDecimal("17.5").compareTo(result.getTotalScore()));
        ReviewSubmission saved = submissionRepository.findById("sub-r1").orElseThrow();
        assertEquals(0, new BigDecimal("17.5").compareTo(saved.getTotalScore()));
        assertEquals(2, saved.getAnswerSet().size());
    }

    // D-106 第 2 點：清空作答之後是 0
    @Test
    void execute_clearingTheAnswers_shouldScoreZero() {
        seedCaseAndDraft();
        useCase.execute(rereviewerActor(), "c1", "sub-r1", List.of(new AnswerInput("Q001", "true")), "c");

        SaveDraftResult result = useCase.execute(rereviewerActor(), "c1", "sub-r1", Collections.emptyList(), "c");

        assertEquals(0, BigDecimal.ZERO.compareTo(result.getTotalScore()));
    }

    // D-106 第 1 點（RC-RDR-11）：不合法的作答在保存時就擋下，不寫入
    @Test
    void execute_invalidAnswer_shouldRejectWithoutSaving() {
        seedCaseAndDraft();

        DomainValidationException ex = assertThrows(DomainValidationException.class,
                () -> useCase.execute(rereviewerActor(), "c1", "sub-r1",
                        List.of(new AnswerInput("Q002", "abc")), "draft comment"));
        assertEquals("VALIDATION_ERROR", ex.getErrorCode());
        assertNull(submissionRepository.findById("sub-r1").orElseThrow().getComment());
    }

    @Test
    void execute_wrongActor_shouldThrow() {
        seedCaseAndDraft();

        ActorContext wrongActor = new ActorContext("someone-else", "Other",
                EnumSet.of(DomainRole.REREVIEWER), Optional.of("H001"));
        // D-068 第 2 點
        AccessDeniedException ex = assertThrows(AccessDeniedException.class, () -> useCase.execute(wrongActor, "c1", "sub-r1", Collections.emptyList(), null));
        assertEquals("NOT_ASSIGNED_REREVIEWER", ex.getErrorCode());
    }

    @Test
    void execute_nonRereviewer_shouldThrow() {
        seedCaseAndDraft();

        ActorContext reviewer = new ActorContext("rereviewer-1", "Reviewer",
                EnumSet.of(DomainRole.REVIEWER), Optional.of("H001"));
        assertThrows(RoleDeniedException.class, () -> useCase.execute(reviewer, "c1", "sub-r1", Collections.emptyList(), null));
    }

    @Test
    void execute_wrongHospital_shouldThrowAccessDenied() {
        seedCaseAndDraft();

        ActorContext wrongHospital = new ActorContext("rereviewer-1", "ReReviewer",
                EnumSet.of(DomainRole.REREVIEWER), Optional.of("OTHER_HOSPITAL"));
        assertThrows(AccessDeniedException.class, () -> useCase.execute(wrongHospital, "c1", "sub-r1", Collections.emptyList(), null));
    }
}
