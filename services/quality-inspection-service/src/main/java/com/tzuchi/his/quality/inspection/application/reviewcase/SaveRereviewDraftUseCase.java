package com.tzuchi.his.quality.inspection.application.reviewcase;

import com.tzuchi.his.quality.inspection.domain.common.DomainValidationException;
import com.tzuchi.his.quality.inspection.application.common.ActorContext;
import com.tzuchi.his.quality.inspection.application.common.AccessDeniedException;
import com.tzuchi.his.quality.inspection.application.common.DomainEventPublisher;
import com.tzuchi.his.quality.inspection.application.common.DomainRole;
import com.tzuchi.his.quality.inspection.application.reviewcase.dto.AnswerInput;
import com.tzuchi.his.quality.inspection.domain.common.DomainRuleViolationException;
import com.tzuchi.his.quality.inspection.domain.common.DomainStateConflictException;
import com.tzuchi.his.quality.inspection.domain.reviewcase.CaseStatus;
import com.tzuchi.his.quality.inspection.domain.reviewcase.submission.AnswerItem;
import com.tzuchi.his.quality.inspection.domain.reviewcase.submission.DraftContent;
import com.tzuchi.his.quality.inspection.domain.reviewcase.submission.ReviewStage;
import com.tzuchi.his.quality.inspection.domain.reviewcase.submission.SubmissionStatus;
import com.tzuchi.his.quality.inspection.domain.common.ResourceNotFoundException;
import com.tzuchi.his.quality.inspection.domain.reviewcase.ReviewCase;
import com.tzuchi.his.quality.inspection.domain.reviewcase.ReviewCaseRepository;
import com.tzuchi.his.quality.inspection.domain.reviewcase.submission.ReviewSubmission;
import com.tzuchi.his.quality.inspection.domain.reviewcase.submission.ReviewSubmissionRepository;
import com.tzuchi.his.quality.inspection.domain.reviewcase.submission.event.ReviewDraftSavedEvent;
import com.tzuchi.his.quality.inspection.domain.scoresheet.ScoreSheetDefinition;
import com.tzuchi.his.quality.inspection.domain.scoresheet.ScoreSheetRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.Collections;
import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;
import java.time.Clock;
import java.time.Instant;
import com.tzuchi.his.quality.inspection.application.common.IdGenerator;

@Service
public class SaveRereviewDraftUseCase {

    private final ReviewCaseRepository caseRepository;
    private final ReviewSubmissionRepository submissionRepository;
    private final ScoreSheetRepository scoreSheetRepository;
    private final ScoreCalculationService scoreCalculationService;
    private final DomainEventPublisher eventPublisher;
    private final Clock clock;
    private final IdGenerator idGenerator;

    public SaveRereviewDraftUseCase(ReviewCaseRepository caseRepository,
                                     ReviewSubmissionRepository submissionRepository,
                                     ScoreSheetRepository scoreSheetRepository,
                                     ScoreCalculationService scoreCalculationService,
                                     DomainEventPublisher eventPublisher,
                                     Clock clock,
                                    IdGenerator idGenerator) {
        this.idGenerator = idGenerator;
        this.caseRepository = caseRepository;
        this.submissionRepository = submissionRepository;
        this.scoreSheetRepository = scoreSheetRepository;
        this.scoreCalculationService = scoreCalculationService;
        this.eventPublisher = eventPublisher;
        this.clock = clock;
    }

    @Transactional
    public SaveDraftResult execute(ActorContext actor, String caseId, String submissionId,
                                   List<AnswerInput> answers, String comment) {
        Instant now = Instant.now(clock);
        actor.requireRole(DomainRole.REREVIEWER);
        ReviewCase reviewCase = caseRepository.findById(caseId)
                .orElseThrow(() -> new ResourceNotFoundException("CASE_NOT_FOUND", "ReviewCase not found: " + caseId));
        actor.requireHospitalScope(reviewCase.getHospitalId());
        // RC-RDR-10（D-088 第 13 點）：在狀態檢查之前
        if (submissionId == null || submissionId.isBlank() || answers == null) {
            throw new DomainValidationException("VALIDATION_ERROR", "submissionId and answers are required");
        }
        reviewCase.requireNotTerminal();
        if (reviewCase.getStatus() != CaseStatus.REREVIEW_IN_PROGRESS) {
            // D-069 第 3 點：複審的狀態錯誤共用一個代碼（422）
            throw new DomainRuleViolationException("CASE_NOT_IN_REREVIEW_STAGE",
                    "Case must be in REREVIEW_IN_PROGRESS to save a rereview draft");
        }
        if (reviewCase.getRereviewerAssignment() == null
                || !actor.getUserId().equals(reviewCase.getRereviewerAssignment().getReviewerId())) {
            throw new AccessDeniedException("NOT_ASSIGNED_REREVIEWER",
                    "Only the assigned rereviewer can save this draft");
        }
        ReviewSubmission submission = submissionRepository.findById(submissionId)
                .orElseThrow(() -> new ResourceNotFoundException("SUBMISSION_NOT_FOUND", "ReviewSubmission not found: " + submissionId));
        if (!reviewCase.getCaseId().equals(submission.getCaseId())
                || submission.getStage() != ReviewStage.REREVIEW) {
            throw new DomainStateConflictException("CONFLICT",
                    "Submission must belong to this case and REREVIEW stage");
        }
        if (!actor.getUserId().equals(submission.getReviewerId())) {
            throw new AccessDeniedException("NOT_SUBMISSION_OWNER",
                    "Only the submission owner can perform this operation");
        }
        if (submission.getStatus() != SubmissionStatus.DRAFT) {
            throw new DomainStateConflictException("SUBMISSION_NOT_DRAFT",
                    "Submission must be DRAFT");
        }
        if (!submission.getSubmissionId().equals(reviewCase.getLatestRereviewSubmissionId())
                || submission.getSupersededBySubmissionId() != null) {
            throw new DomainStateConflictException("CONFLICT",
                    "Submission is not the current rereview result");
        }

        // D-106 第 1、2 點（RC-RDR-11）：與初審相同，保存時檢查作答並計分；空的清單是清空作答，分數是 0。
        // D-069 第 7 點：分數不是輸入，由系統依這份提交的評分表版本計算。
        List<AnswerItem> scoredAnswers;
        BigDecimal totalScore;
        if (answers.isEmpty()) {
            scoredAnswers = Collections.emptyList();
            totalScore = BigDecimal.ZERO;
        } else {
            // 缺欄位的作答由計分時的檢查回 VALIDATION_ERROR
            List<AnswerItem> rawItems = RevisionChecks.rawAnswers(
                    answers.stream().filter(Objects::nonNull).collect(Collectors.toList()));
            ScoreSheetDefinition scoreSheet = scoreSheetRepository
                    .findByVersionId(submission.getBasedOnScoreSheetVersionId())
                    .orElseThrow(() -> new ResourceNotFoundException("SCORE_SHEET_NOT_FOUND",
                            "ScoreSheetDefinition not found: " + submission.getBasedOnScoreSheetVersionId()));
            // 計分先檢查作答，不合法回 VALIDATION_ERROR，在沒有變更的檢查之前
            ScoreResult result = scoreCalculationService.calculate(rawItems, scoreSheet);
            scoredAnswers = result.getScoredAnswers();
            totalScore = result.getTotalScore();
        }
        // D-038、D-044：原有檢查都通過之後，業務內容沒有變更就拒絕，不寫入。只比答案與評語（D-106 第 4 點）
        if (new DraftContent(raw(scoredAnswers), null, comment)
                .sameAs(new DraftContent(raw(submission.getAnswerSet()), null, submission.getComment()))) {
            throw new DomainStateConflictException("NO_CHANGES", "Draft content is unchanged");
        }

        submission.updateDraft(scoredAnswers, totalScore, comment, now);
        submissionRepository.save(submission);

        // D-076 第 1 點：與初審一致發 ReviewDraftSaved；D-106 第 5 點：detail 的 totalScore 是算出來的分數
        eventPublisher.publish(new ReviewDraftSavedEvent(
                this, idGenerator.newId(), now, actor.getUserId(), actor.getUserName(),
                reviewCase.getHospitalId(), caseId, submission.getSubmissionId(), totalScore));

        return new SaveDraftResult(
                submission.getSubmissionId(),
                submission.getStatus().name(),
                submission.getStage().name(),
                submission.getTotalScore());
    }

    private static List<AnswerItem> raw(List<AnswerItem> answers) {
        return answers.stream()
                .map(a -> AnswerItem.ofRaw(a.getItemId(), a.getAnswerValue()))
                .collect(Collectors.toList());
    }
}
