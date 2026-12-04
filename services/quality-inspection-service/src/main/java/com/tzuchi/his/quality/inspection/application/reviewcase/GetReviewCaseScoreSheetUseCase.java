package com.tzuchi.his.quality.inspection.application.reviewcase;

import com.tzuchi.his.quality.inspection.application.common.AccessDeniedException;
import com.tzuchi.his.quality.inspection.application.common.ActorContext;
import com.tzuchi.his.quality.inspection.application.common.DomainRole;
import com.tzuchi.his.quality.inspection.application.reviewcase.query.ReviewCaseScoreSheetView;
import com.tzuchi.his.quality.inspection.domain.common.ResourceNotFoundException;
import com.tzuchi.his.quality.inspection.domain.project.ReviewProject;
import com.tzuchi.his.quality.inspection.domain.project.ReviewProjectRepository;
import com.tzuchi.his.quality.inspection.domain.reviewcase.ReviewCase;
import com.tzuchi.his.quality.inspection.domain.reviewcase.ReviewCaseRepository;
import com.tzuchi.his.quality.inspection.domain.reviewcase.submission.ReviewStage;
import com.tzuchi.his.quality.inspection.domain.reviewcase.submission.ReviewSubmission;
import com.tzuchi.his.quality.inspection.domain.reviewcase.submission.ReviewSubmissionRepository;
import com.tzuchi.his.quality.inspection.domain.reviewcase.submission.SubmissionStatus;
import com.tzuchi.his.quality.inspection.domain.scoresheet.ScoreSheetDefinition;
import com.tzuchi.his.quality.inspection.domain.scoresheet.ScoreSheetRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Objects;

/**
 * D-101：審查醫師作答時的題目來源。以案件為範圍，回傳案件的評分表版本的章節與題目。
 * 依 D-102，查詢可以用寫入側的 repository 依 id 載入單一 aggregate 做授權與組 view。
 */
@Service
@Transactional(readOnly = true)
public class GetReviewCaseScoreSheetUseCase {

    private final ReviewCaseRepository caseRepository;
    private final ReviewSubmissionRepository submissionRepository;
    private final ScoreSheetRepository scoreSheetRepository;
    private final ReviewProjectRepository projectRepository;

    public GetReviewCaseScoreSheetUseCase(ReviewCaseRepository caseRepository,
                                          ReviewSubmissionRepository submissionRepository,
                                          ScoreSheetRepository scoreSheetRepository,
                                          ReviewProjectRepository projectRepository) {
        this.projectRepository = projectRepository;
        this.caseRepository = caseRepository;
        this.submissionRepository = submissionRepository;
        this.scoreSheetRepository = scoreSheetRepository;
    }

    public ReviewCaseScoreSheetView execute(ActorContext actor, String caseId) {
        // D-024：角色 → 載入 → 院區。SYSTEM_ADMIN 不在這支查詢的角色裡（D-101 第 2 點）
        actor.requireAnyRole(DomainRole.HOSPITAL_MANAGER, DomainRole.REVIEWER,
                DomainRole.REREVIEWER, DomainRole.AUDITOR);
        ReviewCase reviewCase = caseRepository.findById(caseId)
                .orElseThrow(() -> new ResourceNotFoundException("CASE_NOT_FOUND", "ReviewCase not found: " + caseId));
        // RC-CSS-06：照操作者的院區判斷；SYSTEM_ADMIN 的跨院區讀取不適用，所以不用 requireReadScope
        actor.requireHospitalScope(reviewCase.getHospitalId());
        // RC-CSS-01、02：只要有一個角色符合就通過，不因為多角色拒絕
        if (!mayRead(actor, reviewCase)) {
            throw new AccessDeniedException("Case is outside the actor's assignment/submission scope");
        }
        // RC-CSS-04：不寫入讀取者紀錄。RC-CSS-03：不限案件的狀態
        String versionId = scoreSheetVersionOf(reviewCase);
        // D-101 第 7 點之 5：案件一定有評分表版本，找不到屬於資料毀損，不立規則、不加錯誤代碼
        ScoreSheetDefinition scoreSheet = scoreSheetRepository.findByVersionId(versionId)
                .orElseThrow(() -> new IllegalStateException(
                        "Score sheet version of case " + caseId + " not found: " + versionId));
        return new ReviewCaseScoreSheetView(reviewCase.getCaseId(), versionId, scoreSheet.getSections());
    }

    /**
     * 案件的評分表版本。案件在開始初審時才把版本記在自己身上（StartInitialReview 從專案取得）；
     * 在那之前（還沒有分派、還沒有開始、沒有開始就取消）用專案綁定的版本，也就是開始初審時會記下的那一個。
     * 專案啟用之後不能改綁、評分表不開放改版（D-094 第 1、3 點），所以兩者是同一個值。
     */
    private String scoreSheetVersionOf(ReviewCase reviewCase) {
        if (reviewCase.getScoreSheetVersionRef() != null) {
            return reviewCase.getScoreSheetVersionRef();
        }
        return projectRepository.findById(reviewCase.getProjectId())
                .map(ReviewProject::getScoreSheetVersionRef)
                .orElseThrow(() -> new IllegalStateException(
                        "Project of case " + reviewCase.getCaseId() + " not found: " + reviewCase.getProjectId()));
    }

    /** RC-CSS-02 的條件，與案件詳情的 RC-DET-02 相同。 */
    private boolean mayRead(ActorContext actor, ReviewCase reviewCase) {
        if (actor.hasRole(DomainRole.HOSPITAL_MANAGER) || actor.hasRole(DomainRole.AUDITOR)) {
            return true;
        }
        String userId = actor.getUserId();
        String reviewer = reviewCase.getReviewerAssignment() == null ? null
                : reviewCase.getReviewerAssignment().getReviewerId();
        String rereviewer = reviewCase.getRereviewerAssignment() == null ? null
                : reviewCase.getRereviewerAssignment().getReviewerId();
        if (actor.hasRole(DomainRole.REVIEWER) && Objects.equals(userId, reviewer)) {
            return true;
        }
        if (actor.hasRole(DomainRole.REREVIEWER) && Objects.equals(userId, rereviewer)) {
            return true;
        }
        List<ReviewSubmission> submissions = submissionRepository.findAllByCaseId(reviewCase.getCaseId());
        return (actor.hasRole(DomainRole.REVIEWER) && submittedBy(submissions, ReviewStage.INITIAL, userId))
                || (actor.hasRole(DomainRole.REREVIEWER) && submittedBy(submissions, ReviewStage.REREVIEW, userId));
    }

    private static boolean submittedBy(List<ReviewSubmission> submissions, ReviewStage stage, String userId) {
        return submissions.stream().anyMatch(s -> s.getStage() == stage
                && (s.getStatus() == SubmissionStatus.SUBMITTED || s.getStatus() == SubmissionStatus.SUPERSEDED)
                && Objects.equals(userId, s.getReviewerId()));
    }
}