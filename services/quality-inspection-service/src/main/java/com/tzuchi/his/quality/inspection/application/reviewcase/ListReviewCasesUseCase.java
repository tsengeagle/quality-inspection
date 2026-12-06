package com.tzuchi.his.quality.inspection.application.reviewcase;

import com.tzuchi.his.quality.inspection.domain.common.DomainValidationException;
import com.tzuchi.his.quality.inspection.application.common.ActorContext;
import com.tzuchi.his.quality.inspection.application.common.DomainRole;
import com.tzuchi.his.quality.inspection.application.common.Page;
import com.tzuchi.his.quality.inspection.application.reviewcase.query.ReviewCaseListItem;
import com.tzuchi.his.quality.inspection.application.reviewcase.query.ReviewCaseMetadataSummary;
import com.tzuchi.his.quality.inspection.application.reviewcase.query.ReviewCaseQueryCriteria;
import com.tzuchi.his.quality.inspection.application.reviewcase.query.ReviewCaseQueryPort;
import com.tzuchi.his.quality.inspection.application.reviewcase.query.ReviewCaseSummary;
import com.tzuchi.his.quality.inspection.domain.reviewcase.CaseStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class ListReviewCasesUseCase {

    private final ReviewCaseQueryPort queryPort;

    public ListReviewCasesUseCase(ReviewCaseQueryPort queryPort) {
        this.queryPort = queryPort;
    }

    /**
     * 輸入依規格的名稱攤平（D-066 第 4 點）。沒給的條件是 null；page、size 沒給時是第 0 頁、每頁 20，size 上限 100。
     */
    public Page<ReviewCaseListItem> execute(ActorContext actor, String hospitalId, String projectId,
                                           String batchId, String status, String reviewerId,
                                           String rereviewerId, String medicalRecordType,
                                           Boolean assignedToMe, Boolean awaitingMyAction,
                                           Instant dueFrom, Instant dueTo,
                                           Instant createdFrom, Instant createdTo,
                                           Integer page, Integer size) {
        actor.requireAnyRole(
                DomainRole.HOSPITAL_MANAGER, DomainRole.REVIEWER,
                DomainRole.REREVIEWER, DomainRole.AUDITOR, DomainRole.SYSTEM_ADMIN);
        CaseStatus caseStatus = parseStatus(status);
        // RC-LST-12（D-138）：區間要先開始才結束，在角色檢查之後
        if (dueFrom != null && dueTo != null && !dueFrom.isBefore(dueTo)) {
            throw new DomainValidationException("BAD_REQUEST", "dueFrom must be before dueTo");
        }
        // RC-LST-14（D-140）：同上，SYSTEM_ADMIN 也檢查
        if (createdFrom != null && createdTo != null && !createdFrom.isBefore(createdTo)) {
            throw new DomainValidationException("BAD_REQUEST", "createdFrom must be before createdTo");
        }
        boolean metadataOnly = actor.hasRole(DomainRole.SYSTEM_ADMIN);

        ReviewCaseQueryCriteria criteria = new ReviewCaseQueryCriteria(
                actor.readScopeHospitalId(hospitalId), projectId, batchId, caseStatus,
                // RC-LST-05（D-100 第 5 點）：SYSTEM_ADMIN 帶 medicalRecordType 時不採用，當成沒有給
                reviewerId, rereviewerId, metadataOnly ? null : medicalRecordType,
                // RC-LST-06（D-108）：用登入者的身分，輸入不能指定別人
                Boolean.TRUE.equals(assignedToMe) ? actor.getUserId() : null,
                // RC-LST-07（D-109）：等登入者本人處理的案件，同樣不能指定別人
                Boolean.TRUE.equals(awaitingMyAction) ? actor.getUserId() : null,
                page == null ? 0 : page, size == null ? 0 : size)
                // RC-LST-10（D-135）：每一筆的 awaitingMyAction 對登入者本人計算
                .withViewerUserId(actor.getUserId())
                // RC-LST-11（D-138）：目前階段的期限落在區間內
                .withDueRange(dueFrom, dueTo)
                // RC-LST-13；RC-LST-15（D-140）：createdAt 不在 SYSTEM_ADMIN 的白名單，當成沒有給
                .withCreatedRange(metadataOnly ? null : createdFrom, metadataOnly ? null : createdTo);
        Page<ReviewCaseSummary> raw = queryPort.findCases(criteria);
        // RC-LST-03（D-100 第 2、4 點）：SYSTEM_ADMIN 的每一筆只有白名單的欄位；兩種形狀都帶 projectionType
        List<ReviewCaseListItem> enriched = raw.getContent().stream()
                .map(s -> metadataOnly ? new ReviewCaseMetadataSummary(s) : s.withProjectionType("FULL"))
                .collect(Collectors.toList());
        return new Page<>(enriched, raw.getPage(), raw.getSize(), raw.getTotalElements());
    }

    /** RC-LST-02（D-088 第 13 點）：不認得的 status 在角色檢查之後回 BAD_REQUEST。 */
    private static CaseStatus parseStatus(String status) {
        if (status == null) return null;
        try {
            return CaseStatus.valueOf(status);
        } catch (IllegalArgumentException e) {
            throw new DomainValidationException("BAD_REQUEST", "Invalid status: " + status);
        }
    }
}
