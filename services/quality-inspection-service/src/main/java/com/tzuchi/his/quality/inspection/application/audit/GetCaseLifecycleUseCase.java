package com.tzuchi.his.quality.inspection.application.audit;

import com.tzuchi.his.quality.inspection.application.common.ActorContext;
import com.tzuchi.his.quality.inspection.application.common.DomainRole;
import com.tzuchi.his.quality.inspection.application.common.AccessDeniedException;
import com.tzuchi.his.quality.inspection.domain.common.ResourceNotFoundException;
import com.tzuchi.his.quality.inspection.domain.reviewcase.ReviewCase;
import com.tzuchi.his.quality.inspection.domain.reviewcase.ReviewCaseRepository;
import com.tzuchi.his.quality.inspection.domain.reviewcase.submission.ReviewSubmissionRepository;
import com.tzuchi.his.quality.inspection.domain.reviewcase.submission.SubmissionStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.EnumSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class GetCaseLifecycleUseCase {

    private final AuditTrailQueryPort queryPort;
    /** D-142 第 3 點：角色只有這兩種的人，必須與本案有關。 */
    private static final Set<DomainRole> PHYSICIAN_ROLES = EnumSet.of(DomainRole.REVIEWER, DomainRole.REREVIEWER);

    private final ReviewCaseRepository caseRepository;
    private final ReviewSubmissionRepository submissionRepository;
    private final ScoredDetailMask scoredDetailMask;

    public GetCaseLifecycleUseCase(AuditTrailQueryPort queryPort, ReviewCaseRepository caseRepository,
                                   ReviewSubmissionRepository submissionRepository,
                                   ScoredDetailMask scoredDetailMask) {
        this.queryPort = queryPort;
        this.caseRepository = caseRepository;
        this.submissionRepository = submissionRepository;
        this.scoredDetailMask = scoredDetailMask;
    }

    public CaseLifecycle execute(ActorContext actor, String caseId) {
        actor.requireAnyRole(
                DomainRole.HOSPITAL_MANAGER, DomainRole.REVIEWER,
                DomainRole.REREVIEWER, DomainRole.AUDITOR, DomainRole.SYSTEM_ADMIN);
        // D-142 第 1～3 點（RC-G-02、RC-G-03、RC-LCY-06）：找不到案件、院區、與本案無關的醫師。
        ReviewCase reviewCase = caseRepository.findById(caseId)
                .orElseThrow(() -> new ResourceNotFoundException("CASE_NOT_FOUND", "ReviewCase not found: " + caseId));
        actor.requireReadScope(reviewCase.getHospitalId());
        if (PHYSICIAN_ROLES.containsAll(actor.getRoles()) && !relatedToCase(actor, reviewCase)) {
            throw new AccessDeniedException("Case is outside the actor's assignment/submission scope");
        }
        List<AuditTrailEntry> entries = queryPort.findLifecycleByEntityId("ReviewCase", caseId);
        // D-033：detail 會帶初審分數與 finalScore；只要持有複審醫師角色就不給，不論同時持有哪些角色。
        // api-spec：SYSTEM_ADMIN 在生命週期只取得 metadata。
        if (actor.hasRole(DomainRole.REREVIEWER) || actor.hasRole(DomainRole.SYSTEM_ADMIN)) {
            return new CaseLifecycle(entries.stream().map(AuditTrailEntry::withoutDetail).collect(Collectors.toList()));
        }
        // D-071：帶分數的那幾筆依 D-055 第 6 點遮罩。
        return new CaseLifecycle(scoredDetailMask.apply(actor, entries));
    }

    /** 本案的初審醫師、目前的複審醫師，或送出過本案任一階段的提交（與 RC-DET-02 的範圍相同）。 */
    private boolean relatedToCase(ActorContext actor, ReviewCase reviewCase) {
        String userId = actor.getUserId();
        if (reviewCase.getReviewerAssignment() != null
                && Objects.equals(userId, reviewCase.getReviewerAssignment().getReviewerId())) return true;
        if (reviewCase.getRereviewerAssignment() != null
                && Objects.equals(userId, reviewCase.getRereviewerAssignment().getReviewerId())) return true;
        return submissionRepository.findAllByCaseId(reviewCase.getCaseId()).stream()
                .anyMatch(s -> s.getStatus() != SubmissionStatus.DRAFT && Objects.equals(userId, s.getReviewerId()));
    }
}
