package com.tzuchi.his.quality.inspection.infrastructure.persistence.reviewcase;

import com.tzuchi.his.quality.inspection.application.common.Page;
import com.tzuchi.his.quality.inspection.application.reviewcase.query.*;
import com.tzuchi.his.quality.inspection.domain.reviewcase.CaseStatus;
import com.tzuchi.his.quality.inspection.infrastructure.persistence.project.ReviewProjectEntity;
import com.tzuchi.his.quality.inspection.infrastructure.persistence.submission.ReviewSubmissionEntity;
import org.springframework.stereotype.Component;

import javax.persistence.EntityManager;
import javax.persistence.TypedQuery;
import javax.persistence.criteria.*;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Component
public class ReviewCaseQueryAdapter implements ReviewCaseQueryPort, ReviewCaseAssignmentQueryPort {

    private final EntityManager em;

    public ReviewCaseQueryAdapter(EntityManager em) {
        this.em = em;
    }

    @Override
    public Page<ReviewCaseSummary> findCases(ReviewCaseQueryCriteria criteria) {
        CriteriaBuilder cb = em.getCriteriaBuilder();

        // Count
        CriteriaQuery<Long> countQuery = cb.createQuery(Long.class);
        Root<ReviewCaseEntity> countRoot = countQuery.from(ReviewCaseEntity.class);
        countQuery.select(cb.count(countRoot));
        countQuery.where(buildPredicates(cb, countRoot, criteria).toArray(new Predicate[0]));
        long total = em.createQuery(countQuery).getSingleResult();

        // Data
        CriteriaQuery<ReviewCaseEntity> dataQuery = cb.createQuery(ReviewCaseEntity.class);
        Root<ReviewCaseEntity> dataRoot = dataQuery.from(ReviewCaseEntity.class);
        dataQuery.where(buildPredicates(cb, dataRoot, criteria).toArray(new Predicate[0]));
        dataQuery.orderBy(cb.desc(dataRoot.get("caseId")));

        TypedQuery<ReviewCaseEntity> typedQuery = em.createQuery(dataQuery);
        typedQuery.setFirstResult(criteria.getPage() * criteria.getSize());
        typedQuery.setMaxResults(criteria.getSize());

        List<ReviewCaseSummary> content = typedQuery.getResultList().stream()
                .map(e -> toSummary(e, criteria.getViewerUserId()))
                .collect(Collectors.toList());

        return new Page<>(content, criteria.getPage(), criteria.getSize(), total);
    }

    @Override
    public Optional<ReviewCaseDetailView> findDetailById(String caseId) {
        ReviewCaseEntity entity = em.find(ReviewCaseEntity.class, caseId);
        if (entity == null) {
            return Optional.empty();
        }
        List<SubmissionSummaryItem> submissions = loadSubmissions(caseId);
        return Optional.of(toDetailView(entity, submissions));
    }

    @Override
    public Optional<AssignmentCaseSnapshotView> findAssignmentSnapshotById(String caseId) {
        ReviewCaseEntity entity = em.find(ReviewCaseEntity.class, caseId);
        if (entity == null) {
            return Optional.empty();
        }
        ReviewProjectEntity project = em.find(ReviewProjectEntity.class, entity.getProjectId());
        return Optional.of(new AssignmentCaseSnapshotView(
                entity.getCaseId(),
                entity.getProjectId(),
                project != null ? project.getName() : entity.getProjectId(),
                entity.getBatchId(),
                entity.getHospitalId(),
                entity.getSourceCaseKey(),
                entity.getMedicalRecordType(),
                entity.getStatus().name(),
                entity.getReviewerId(),
                entity.getReviewerAssignedAt(),
                entity.getDueAt(),
                entity.getRereviewerId(),
                entity.getRereviewerAssignedAt(),
                entity.getRereviewerDueAt()));
    }

    private List<Predicate> buildPredicates(CriteriaBuilder cb, Root<ReviewCaseEntity> root,
                                             ReviewCaseQueryCriteria criteria) {
        List<Predicate> predicates = new ArrayList<>();
        if (criteria.getHospitalId() != null) {
            predicates.add(cb.equal(root.get("hospitalId"), criteria.getHospitalId()));
        }
        if (criteria.getProjectId() != null) {
            predicates.add(cb.equal(root.get("projectId"), criteria.getProjectId()));
        }
        if (criteria.getBatchId() != null) {
            predicates.add(cb.equal(root.get("batchId"), criteria.getBatchId()));
        }
        if (criteria.getStatus() != null) {
            predicates.add(cb.equal(root.get("status"), criteria.getStatus()));
        }
        if (criteria.getReviewerId() != null) {
            predicates.add(cb.equal(root.get("reviewerId"), criteria.getReviewerId()));
        }
        if (criteria.getRereviewerId() != null) {
            predicates.add(cb.equal(root.get("rereviewerId"), criteria.getRereviewerId()));
        }
        if (criteria.getAwaitingActionOfUserId() != null) {
            // D-109（RC-LST-07）：等這個人處理的案件
            String me = criteria.getAwaitingActionOfUserId();
            predicates.add(cb.or(
                    // 他是初審醫師：待初審、初審中，或初審完成但還沒固定
                    cb.and(cb.equal(root.get("reviewerId"), me), cb.or(
                            root.get("status").in(CaseStatus.PENDING_INITIAL_REVIEW, CaseStatus.INITIAL_REVIEW_IN_PROGRESS),
                            cb.and(cb.equal(root.get("status"), CaseStatus.INITIAL_REVIEW_COMPLETED),
                                    cb.isNull(root.get("initialFixedAt"))))),
                    // 他是複審醫師：待複審、複審中
                    cb.and(cb.equal(root.get("rereviewerId"), me),
                            root.get("status").in(CaseStatus.PENDING_REREVIEW, CaseStatus.REREVIEW_IN_PROGRESS))));
        }
        if (criteria.getAssignedToUserId() != null) {
            // D-108（RC-LST-06）：目前的初審醫師或複審醫師是這個人
            predicates.add(cb.or(
                    cb.equal(root.get("reviewerId"), criteria.getAssignedToUserId()),
                    cb.equal(root.get("rereviewerId"), criteria.getAssignedToUserId())));
        }
        if (criteria.getMedicalRecordType() != null) {
            predicates.add(cb.equal(root.get("medicalRecordType"), criteria.getMedicalRecordType()));
        }
        if (criteria.getDueFrom() != null || criteria.getDueTo() != null) {
            // D-138（RC-LST-11）：目前階段的期限，與 currentStageDueAt 相同；是 null 的比較不成立，不列出
            Expression<Instant> due = cb.<Instant>selectCase()
                    .when(cb.and(root.get("status").in(CaseStatus.PENDING_REREVIEW, CaseStatus.REREVIEW_IN_PROGRESS),
                            cb.isNull(root.get("rereviewerId"))), cb.nullLiteral(Instant.class))
                    .when(root.get("status").in(CaseStatus.PENDING_REREVIEW, CaseStatus.REREVIEW_IN_PROGRESS),
                            root.<Instant>get("rereviewerDueAt"))
                    .otherwise(root.<Instant>get("dueAt"));
            if (criteria.getDueFrom() != null) {
                predicates.add(cb.greaterThanOrEqualTo(due, criteria.getDueFrom()));
            }
            if (criteria.getDueTo() != null) {
                predicates.add(cb.lessThan(due, criteria.getDueTo()));
            }
        }
        // D-140（RC-LST-13）：建立時間；是 null 的比較不成立，不列出
        if (criteria.getCreatedFrom() != null) {
            predicates.add(cb.greaterThanOrEqualTo(root.<Instant>get("createdAt"), criteria.getCreatedFrom()));
        }
        if (criteria.getCreatedTo() != null) {
            predicates.add(cb.lessThan(root.<Instant>get("createdAt"), criteria.getCreatedTo()));
        }
        return predicates;
    }

    private List<SubmissionSummaryItem> loadSubmissions(String caseId) {
        TypedQuery<ReviewSubmissionEntity> q = em.createQuery(
                "SELECT s FROM ReviewSubmissionEntity s WHERE s.caseId = :caseId ORDER BY s.revisionNo DESC",
                ReviewSubmissionEntity.class);
        q.setParameter("caseId", caseId);
        return q.getResultList().stream()
                .map(s -> new SubmissionSummaryItem(
                s.getSubmissionId(), s.getStage().name(), s.getReviewerId(),
                s.getRevisionNo(), s.getStatus().name(),
                s.getTotalScore(), s.getSubmittedAt()))
                .collect(Collectors.toList());
    }

    private ReviewCaseSummary toSummary(ReviewCaseEntity e, String viewerUserId) {
        return new ReviewCaseSummary(
                e.getCaseId(), e.getProjectId(), e.getBatchId(), e.getHospitalId(),
                e.getStatus().name(), e.getReviewerId(), e.getRereviewerId(),
                e.getMedicalRecordType(), e.getSourceCaseKey(),
                e.getCreatedAt(), e.getReviewerAssignedAt(), currentStageDueAt(e), null,
                isAwaiting(e, viewerUserId));
    }

    /**
     * RC-LST-10（D-135）：這一筆是否等這個人處理，條件與 RC-LST-07 的篩選（buildPredicates）相同。
     * 不回「初審是否已固定」本身，免得同院的人推出分數落在品質線哪一邊。
     */
    static boolean isAwaiting(ReviewCaseEntity e, String me) {
        if (me == null) return false;
        CaseStatus s = e.getStatus();
        if (me.equals(e.getReviewerId())
                && (s == CaseStatus.PENDING_INITIAL_REVIEW || s == CaseStatus.INITIAL_REVIEW_IN_PROGRESS
                    || (s == CaseStatus.INITIAL_REVIEW_COMPLETED && e.getInitialFixedAt() == null))) {
            return true;
        }
        return me.equals(e.getRereviewerId())
                && (s == CaseStatus.PENDING_REREVIEW || s == CaseStatus.REREVIEW_IN_PROGRESS);
    }

    /**
     * 列表與詳情的 dueAt 是目前階段的期限（D-110 的 RC-LST-08、D-111 的 RC-DTV-05）：待複審、複審中是複審期限，
     * 還沒有指派複審醫師時是 null；其他狀態是初審期限。
     */
    private static Instant currentStageDueAt(ReviewCaseEntity e) {
        switch (e.getStatus()) {
            case PENDING_REREVIEW:
            case REREVIEW_IN_PROGRESS:
                return e.getRereviewerId() == null ? null : e.getRereviewerDueAt();
            default:
                return e.getDueAt();
        }
    }

    private ReviewCaseDetailView toDetailView(ReviewCaseEntity e,
                                               List<SubmissionSummaryItem> submissions) {
        return new ReviewCaseDetailView(
                e.getCaseId(), e.getProjectId(), e.getBatchId(), e.getHospitalId(),
                e.getStatus().name(), e.getReviewerId(), e.getRereviewerId(),
                e.getMedicalRecordType(), e.getSourceCaseKey(),
                e.getInitialReviewScore(), e.getFinalScore(),
                e.getCreatedAt(), e.getReviewerAssignedAt(), currentStageDueAt(e),
            e.getClosedAt(), e.getCancelledAt(),
            e.getLatestInitialSubmissionId(), e.getScoreSheetVersionRef(), submissions,
            e.getLatestRereviewSubmissionId(), null, null, false, null, null)
                .withUpdatedAt(e.getUpdatedAt())
                .withInitialReviewFixed(e.getInitialFixedAt() != null);
    }
}
