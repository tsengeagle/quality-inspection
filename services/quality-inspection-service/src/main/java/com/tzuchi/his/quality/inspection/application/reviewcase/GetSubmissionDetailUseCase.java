package com.tzuchi.his.quality.inspection.application.reviewcase;

import com.tzuchi.his.quality.inspection.application.common.ActorContext;
import com.tzuchi.his.quality.inspection.application.common.DomainRole;
import com.tzuchi.his.quality.inspection.application.reviewcase.query.SubmissionDetailView;
import com.tzuchi.his.quality.inspection.application.reviewcase.query.WhitelistedSubmissionDetailView;
import com.tzuchi.his.quality.inspection.application.reviewcase.query.SubmissionQueryPort;
import com.tzuchi.his.quality.inspection.application.reviewcase.query.ReviewCaseQueryPort;
import com.tzuchi.his.quality.inspection.application.common.AccessDeniedException;
import com.tzuchi.his.quality.inspection.domain.common.ResourceNotFoundException;
import org.springframework.stereotype.Service;
import com.tzuchi.his.quality.inspection.application.reviewcase.query.ReviewCaseDetailView;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
// D-055 第 5 點：准許完整初審讀取時會寫入讀取者紀錄並遞增案件版本，所以是可寫入的交易；
// 紀錄在回應送出前 commit，commit 失敗即拒絕這次讀取。
@Transactional
public class GetSubmissionDetailUseCase {

    private final SubmissionQueryPort queryPort;

    private final ReviewCaseQueryPort caseQueryPort;
    private final ReviewReadAccessPolicy accessPolicy;

    public GetSubmissionDetailUseCase(SubmissionQueryPort queryPort, ReviewCaseQueryPort caseQueryPort,
                                      ReviewReadAccessPolicy accessPolicy) {
        this.queryPort = queryPort;
        this.caseQueryPort = caseQueryPort;
        this.accessPolicy = accessPolicy;
    }

    public SubmissionDetailView execute(ActorContext actor, String submissionId) {
        actor.requireAnyRole(
                DomainRole.HOSPITAL_MANAGER, DomainRole.REVIEWER,
                DomainRole.REREVIEWER, DomainRole.AUDITOR, DomainRole.SYSTEM_ADMIN);

        SubmissionDetailView view = queryPort.findDetailById(submissionId)
                .orElseThrow(() -> new ResourceNotFoundException("SUBMISSION_NOT_FOUND", "ReviewSubmission not found: " + submissionId));

        ReviewCaseDetailView caseView = caseQueryPort.findDetailById(view.getCaseId())
                .orElseThrow(() -> new ResourceNotFoundException("CASE_NOT_FOUND", "ReviewCase not found: " + view.getCaseId()));
        // D-122（RC-SBD-04）：還沒有送出的草稿只有作者本人讀得到。SYSTEM_ADMIN 只拿到白名單欄位，裡面沒有內容。
        // 要在 requireAccess 之前擋：它會替管理者、稽核、初審醫師寫入讀取者紀錄，被擋下的讀取不能留下紀錄。
        // 院區的檢查（RC-G-03）仍然在前面。
        actor.requireReadScope(caseView.getHospitalId());
        if ("DRAFT".equals(view.getStatus()) && !actor.hasRole(DomainRole.SYSTEM_ADMIN)
                && !actor.getUserId().equals(view.getReviewerId())) {
            throw new AccessDeniedException("Cannot read another user's draft submission");
        }
        DomainRole role = accessPolicy.requireAccess(actor, caseView);
        if (role == DomainRole.REREVIEWER && "REREVIEW".equals(view.getStage())
                && !actor.getUserId().equals(view.getReviewerId())) {
            throw new AccessDeniedException("Cannot read another rereviewer's submission content");
        }
        boolean shouldMask = !accessPolicy.canReadContent(role, actor.getUserId(), view.getStage(), view.getReviewerId());

        if (!shouldMask) {
            return view;
        }

        List<String> maskedFields = List.of("answers", "comment", "totalScore", "attachmentRefsJson");
        // D-084 第 4 點：SYSTEM_ADMIN 只取得白名單欄位（permission-matrix §5.1），沒有 createdAt
        if (role == DomainRole.SYSTEM_ADMIN) {
            return new WhitelistedSubmissionDetailView(view.getSubmissionId(), view.getCaseId(), view.getStage(),
                    view.getRevisionNo(), view.getStatus(), view.getReviewerId(), view.getSubmittedAt(), maskedFields);
        }
        return new SubmissionDetailView(
                view.getSubmissionId(),
                view.getCaseId(),
                view.getStage(),
                view.getRevisionNo(),
                view.getStatus(),
                view.getReviewerId(),
                null,
                null,
                null,
                null,
                view.getCreatedAt(),
                view.getSubmittedAt(),
                maskedFields);
    }
}
