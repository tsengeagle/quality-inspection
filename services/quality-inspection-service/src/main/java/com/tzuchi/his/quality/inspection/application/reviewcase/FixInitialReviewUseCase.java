package com.tzuchi.his.quality.inspection.application.reviewcase;

import com.tzuchi.his.quality.inspection.application.common.AccessDeniedException;
import com.tzuchi.his.quality.inspection.application.common.ActorContext;
import com.tzuchi.his.quality.inspection.application.common.DomainEventPublisher;
import com.tzuchi.his.quality.inspection.application.common.DomainRole;
import com.tzuchi.his.quality.inspection.domain.common.DomainStateConflictException;
import com.tzuchi.his.quality.inspection.domain.common.ResourceNotFoundException;
import com.tzuchi.his.quality.inspection.domain.project.ReviewProject;
import com.tzuchi.his.quality.inspection.domain.project.ReviewProjectRepository;
import com.tzuchi.his.quality.inspection.domain.reviewcase.CaseStatus;
import com.tzuchi.his.quality.inspection.domain.reviewcase.ReviewCase;
import com.tzuchi.his.quality.inspection.domain.reviewcase.ReviewCaseRepository;
import com.tzuchi.his.quality.inspection.domain.reviewcase.event.ReviewCaseEscalatedToRereviewEvent;
import com.tzuchi.his.quality.inspection.domain.reviewcase.event.InitialReviewFixedEvent;
import com.tzuchi.his.quality.inspection.domain.reviewcase.submission.ReviewStage;
import com.tzuchi.his.quality.inspection.domain.reviewcase.submission.ReviewSubmission;
import com.tzuchi.his.quality.inspection.domain.reviewcase.submission.ReviewSubmissionRepository;
import com.tzuchi.his.quality.inspection.domain.reviewcase.submission.SubmissionStatus;
import com.tzuchi.his.quality.inspection.domain.scoresheet.ScoreItem;
import com.tzuchi.his.quality.inspection.domain.scoresheet.ScoreSheetDefinition;
import com.tzuchi.his.quality.inspection.domain.scoresheet.ScoreSheetRepository;
import com.tzuchi.his.quality.inspection.domain.scoresheet.ScoreSheetSection;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import com.tzuchi.his.quality.inspection.application.common.IdGenerator;

/**
 * 固定初審（D-031、DD-03、D-054）。檢查順序依 D-024：角色 → 載入 → 院區 → 領域規則；
 * 領域規則的順序與錯誤代碼依 D-054 第 6 點。分數 > 品質線時固定後進複審（第 3 點）。
 * D-190：拿來比的是百分制的分數＝被固定那份提交的分數 ÷ 案件所用評分表的滿分 × 100，四捨五入到兩位小數（HALF_UP）；
 * 滿分的定義同 RC-SCD-07（各題 maxScore × weight 的總和）。滿分是 0 沒有百分制，不進複審（RC-FIX-S2）。
 */
@Service
public class FixInitialReviewUseCase {

    private static final BigDecimal HUNDRED = new BigDecimal("100");

    private final ReviewCaseRepository caseRepository;
    private final ReviewSubmissionRepository submissionRepository;
    private final ReviewProjectRepository projectRepository;
    private final ScoreSheetRepository scoreSheetRepository;
    private final DomainEventPublisher eventPublisher;
    private final Clock clock;
    private final IdGenerator idGenerator;

    public FixInitialReviewUseCase(ReviewCaseRepository caseRepository,
                                   ReviewSubmissionRepository submissionRepository,
                                   ReviewProjectRepository projectRepository,
                                   ScoreSheetRepository scoreSheetRepository,
                                   DomainEventPublisher eventPublisher,
                                   Clock clock,
                                   IdGenerator idGenerator) {
        this.idGenerator = idGenerator;
        this.caseRepository = caseRepository;
        this.submissionRepository = submissionRepository;
        this.projectRepository = projectRepository;
        this.scoreSheetRepository = scoreSheetRepository;
        this.eventPublisher = eventPublisher;
        this.clock = clock;
    }

    @Transactional
    public FixInitialReviewResult execute(ActorContext actor, String caseId, String submissionId) {
        Instant now = Instant.now(clock);
        actor.requireRole(DomainRole.REVIEWER);

        ReviewCase reviewCase = caseRepository.findById(caseId)
                .orElseThrow(() -> new ResourceNotFoundException("CASE_NOT_FOUND", "Case not found: " + caseId));
        ReviewSubmission submission = submissionRepository.findById(submissionId)
                .orElseThrow(() -> new ResourceNotFoundException("SUBMISSION_NOT_FOUND",
                        "Submission not found: " + submissionId));

        actor.requireHospitalScope(reviewCase.getHospitalId());
        reviewCase.requireFixable();

        if (!reviewCase.getCaseId().equals(submission.getCaseId())
                || submission.getStage() != ReviewStage.INITIAL
                || submission.getStatus() == SubmissionStatus.SUPERSEDED
                || submission.getSupersededBySubmissionId() != null
                || !submission.getSubmissionId().equals(reviewCase.getLatestInitialSubmissionId())) {
            throw new DomainStateConflictException("CONFLICT",
                    "Submission is not the current initial review result of this case");
        }
        if (submission.getStatus() != SubmissionStatus.SUBMITTED) {
            throw new DomainStateConflictException("SUBMISSION_NOT_SUBMITTED", "Submission must be SUBMITTED");
        }
        if (!actor.getUserId().equals(submission.getReviewerId())) {
            throw new AccessDeniedException("NOT_SUBMISSION_OWNER",
                    "Only the submission owner can perform this operation");
        }

        ReviewProject project = projectRepository.findById(reviewCase.getProjectId())
                .orElseThrow(() -> new ResourceNotFoundException("PROJECT_NOT_FOUND",
                        "Project not found: " + reviewCase.getProjectId()));
        Instant fixedAt = now.truncatedTo(ChronoUnit.MICROS);
        BigDecimal qualityThreshold = project.getCurrentVersion().getQualityThreshold();
        BigDecimal percentScore = percentScoreOf(submission.getTotalScore(), fullMarksOf(reviewCase));

        reviewCase.fixInitialReview(submission.getSubmissionId(), actor.getUserId(), fixedAt,
                percentScore, qualityThreshold);
        caseRepository.save(reviewCase);

        eventPublisher.publish(new InitialReviewFixedEvent(this, idGenerator.newId(), now, actor.getUserId(), actor.getUserName(),
                reviewCase.getHospitalId(), reviewCase.getCaseId(), submission.getSubmissionId()));
        if (reviewCase.getStatus() == CaseStatus.PENDING_REREVIEW) {
            eventPublisher.publish(ReviewCaseEscalatedToRereviewEvent.onFix(this, idGenerator.newId(), now, actor.getUserId(), actor.getUserName(),
                    reviewCase.getHospitalId(), reviewCase.getCaseId(), reviewCase.getProjectId(),
                    submission.getSubmissionId(), submission.getTotalScore(), percentScore, qualityThreshold));
        }

        return new FixInitialReviewResult(reviewCase.getCaseId(), reviewCase.getStatus().name(),
                submission.getSubmissionId(), fixedAt);
    }

    /** RC-SCD-07：案件所用評分表（開始初審時記在案件上的版本）各題 maxScore × weight 的總和，不四捨五入。 */
    private BigDecimal fullMarksOf(ReviewCase reviewCase) {
        String versionRef = reviewCase.getScoreSheetVersionRef();
        ScoreSheetDefinition sheet = scoreSheetRepository.findByVersionId(versionRef)
                .orElseThrow(() -> new IllegalStateException(
                        "Score sheet version not found for case " + reviewCase.getCaseId() + ": " + versionRef));
        BigDecimal total = BigDecimal.ZERO;
        for (ScoreSheetSection section : sheet.getSections()) {
            for (ScoreItem item : section.getItems()) {
                total = total.add(item.getMaxScore().multiply(item.getWeight()));
            }
        }
        return total;
    }

    /** D-190 第 2、4 點：分數 ÷ 滿分 × 100，四捨五入到兩位小數（HALF_UP），先乘再除；滿分是 0 回傳 null（沒有百分制）。 */
    static BigDecimal percentScoreOf(BigDecimal score, BigDecimal fullMarks) {
        if (fullMarks.signum() == 0) {
            return null;
        }
        return score.multiply(HUNDRED).divide(fullMarks, 2, RoundingMode.HALF_UP);
    }
}
