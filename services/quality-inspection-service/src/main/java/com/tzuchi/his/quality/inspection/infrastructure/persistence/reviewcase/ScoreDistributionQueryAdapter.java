package com.tzuchi.his.quality.inspection.infrastructure.persistence.reviewcase;

import com.tzuchi.his.quality.inspection.application.common.ScoreDistributionQuery;
import com.tzuchi.his.quality.inspection.application.common.ScoreDistributionRecord;
import com.tzuchi.his.quality.inspection.domain.reviewcase.CaseStatus;
import com.tzuchi.his.quality.inspection.domain.scoresheet.ScoreSheetVersionId;
import com.tzuchi.his.quality.inspection.infrastructure.persistence.scoresheet.ScoreItemEntity;
import com.tzuchi.his.quality.inspection.infrastructure.persistence.scoresheet.ScoreSheetEntity;
import com.tzuchi.his.quality.inspection.infrastructure.persistence.scoresheet.ScoreSheetSectionEntity;
import org.springframework.stereotype.Component;

import javax.persistence.EntityManager;
import javax.persistence.PersistenceContext;
import javax.persistence.TypedQuery;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * D-187：評分分布的查詢。範圍內已結案的案件，加上各自所用評分表的滿分（RC-SCD-07）。
 *
 * <p>只讀取，不經過寫入側的 repository（QUC-P3）。案件所用的評分表是開始初審時記在案件上的版本 id
 * （{@code scoreSheetVersionRef}），同一個版本的滿分只算一次。
 */
@Component
public class ScoreDistributionQueryAdapter implements ScoreDistributionQuery {

    @PersistenceContext
    private EntityManager entityManager;

    @Override
    public List<ScoreDistributionRecord> findClosedCases(String hospitalId, String projectId, Instant from, Instant to) {
        Objects.requireNonNull(hospitalId, "hospitalId");
        if ((from == null) != (to == null)) {
            throw new IllegalStateException("from and to must be given together");
        }
        StringBuilder jpql = new StringBuilder("select e from ReviewCaseEntity e where e.status = :status and e.hospitalId = :hospitalId");
        if (projectId != null) jpql.append(" and e.projectId = :projectId");
        if (from != null) jpql.append(" and e.createdAt >= :from and e.createdAt < :to");
        jpql.append(" order by e.caseId asc");

        TypedQuery<ReviewCaseEntity> q = entityManager.createQuery(jpql.toString(), ReviewCaseEntity.class)
                .setParameter("status", CaseStatus.CLOSED)
                .setParameter("hospitalId", hospitalId);
        if (projectId != null) q.setParameter("projectId", projectId);
        if (from != null) q.setParameter("from", from).setParameter("to", to);

        Map<String, BigDecimal> fullMarksByVersion = new HashMap<>();
        List<ScoreDistributionRecord> out = new ArrayList<>();
        for (ReviewCaseEntity e : q.getResultList()) {
            BigDecimal fullMarks = fullMarksByVersion.computeIfAbsent(e.getScoreSheetVersionRef(),
                    ref -> fullMarksOf(ref, e.getCaseId()));
            out.add(new ScoreDistributionRecord(e.getCaseId(), e.getInitialReviewScore(), e.getFinalScore(), fullMarks));
        }
        return out;
    }

    /** RC-SCD-07：滿分是評分表各題「maxScore × weight」的總和。 */
    private BigDecimal fullMarksOf(String versionRef, String caseId) {
        ScoreSheetVersionId version = ScoreSheetVersionId.parse(versionRef)
                .orElseThrow(() -> new IllegalStateException(
                        "Closed case " + caseId + " has no valid score sheet version: " + versionRef));
        ScoreSheetEntity sheet = entityManager.find(ScoreSheetEntity.class, version.getScoreSheetId());
        if (sheet == null || sheet.getVersion() != version.getVersionNo()) {
            throw new IllegalStateException("Score sheet version not found for closed case " + caseId + ": " + versionRef);
        }
        BigDecimal total = BigDecimal.ZERO;
        for (ScoreSheetSectionEntity section : sheet.getSections()) {
            for (ScoreItemEntity item : section.getItems()) {
                total = total.add(item.getMaxScore().multiply(item.getWeight()));
            }
        }
        return total;
    }
}
