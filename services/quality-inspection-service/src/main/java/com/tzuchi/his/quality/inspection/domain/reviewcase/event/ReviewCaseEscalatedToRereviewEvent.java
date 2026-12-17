package com.tzuchi.his.quality.inspection.domain.reviewcase.event;

import com.tzuchi.his.quality.inspection.domain.common.DomainEvent;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Map;

/**
 * 案件進入複審（domain-events.md §6.5，D-069 第 4 點）。固定初審時分數大於品質線自動進入，
 * 或管理者手工送複審；手工時 triggeredBySubmissionId、initialPercentScore、qualityThreshold 是 null（RC-SND-S2）。
 * D-190：自動進複審時多帶拿來比品質線的百分制分數 initialPercentScore（兩位小數），detail 多 percentScore（RC-FIX-S5、S8）。
 */
public class ReviewCaseEscalatedToRereviewEvent extends DomainEvent {

    private final String projectId;
    private final String triggeredBySubmissionId;
    private final BigDecimal initialScore;
    private final BigDecimal initialPercentScore;
    private final BigDecimal qualityThreshold;

    private ReviewCaseEscalatedToRereviewEvent(Object source, String eventId, Instant occurredAt, String actorUserId, String actorUserName,
                                               String hospitalId, String caseId, String projectId,
                                               String triggeredBySubmissionId, BigDecimal initialScore,
                                               BigDecimal initialPercentScore, BigDecimal qualityThreshold,
                                               Map<String, Object> detail) {
        super(source, eventId, occurredAt, actorUserId, actorUserName, hospitalId, "ReviewCase", caseId, "CASE_ESCALATED_TO_REREVIEW", detail);
        this.projectId = projectId;
        this.triggeredBySubmissionId = triggeredBySubmissionId;
        this.initialScore = initialScore;
        this.initialPercentScore = initialPercentScore;
        this.qualityThreshold = qualityThreshold;
    }

    /** 固定初審時，被固定那份提交的分數換算成百分制之後大於品質線（D-054 第 3 點、D-190 第 2 點）。 */
    public static ReviewCaseEscalatedToRereviewEvent onFix(Object source, String eventId, Instant occurredAt, String actorUserId, String actorUserName,
                                                           String hospitalId, String caseId, String projectId,
                                                           String fixedSubmissionId, BigDecimal initialScore,
                                                           BigDecimal initialPercentScore, BigDecimal qualityThreshold) {
        return new ReviewCaseEscalatedToRereviewEvent(source, eventId, occurredAt, actorUserId, actorUserName, hospitalId, caseId,
                projectId, fixedSubmissionId, initialScore, initialPercentScore, qualityThreshold,
                detailOf("score", initialScore, "percentScore", initialPercentScore, "threshold", qualityThreshold));
    }

    /** 管理者手工送複審。 */
    public static ReviewCaseEscalatedToRereviewEvent manual(Object source, String eventId, Instant occurredAt, String actorUserId, String actorUserName,
                                                            String hospitalId, String caseId, String projectId,
                                                            BigDecimal initialScore) {
        return new ReviewCaseEscalatedToRereviewEvent(source, eventId, occurredAt, actorUserId, actorUserName, hospitalId, caseId,
                projectId, null, initialScore, null, null, detailOf("trigger", "manual"));
    }

    public String getCaseId() { return getEntityId(); }
    public String getProjectId() { return projectId; }
    public String getTriggeredBySubmissionId() { return triggeredBySubmissionId; }
    public BigDecimal getInitialScore() { return initialScore; }
    public BigDecimal getInitialPercentScore() { return initialPercentScore; }
    public BigDecimal getQualityThreshold() { return qualityThreshold; }
}
