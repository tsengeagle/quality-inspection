package com.tzuchi.his.quality.inspection.domain.reviewcase.event;

import com.tzuchi.his.quality.inspection.domain.common.DomainEvent;

import java.time.Instant;

/**
 * Published when a case reviewer is changed (reassigned)（domain-events.md §6.15，D-082 第 6 點）.
 */
public class ReviewCaseReassignedEvent extends DomainEvent {

    // detail 以 JSON 序列化產生；dueAt 輸出 UTC（憲法第一條）。
    private final String previousReviewerId;
    private final String newReviewerId;
    private final Instant dueAt;

    public ReviewCaseReassignedEvent(Object source, String eventId, Instant occurredAt, String actorUserId, String actorUserName,
                                      String hospitalId, String caseId,
                                      String previousReviewerId, String newReviewerId,
                                      Instant dueAt) {
        super(source, eventId, occurredAt, actorUserId, actorUserName,
              hospitalId, "ReviewCase", caseId, "REASSIGNED",
              detailOf("previousReviewerId", previousReviewerId, "newReviewerId", newReviewerId,
                      "dueAt", dueAt == null ? null : dueAt.toString()));
        this.previousReviewerId = previousReviewerId;
        this.newReviewerId = newReviewerId;
        this.dueAt = dueAt;
    }

    public String getCaseId() { return getEntityId(); }
    public String getPreviousReviewerId() { return previousReviewerId; }
    public String getNewReviewerId() { return newReviewerId; }
    public Instant getDueAt() { return dueAt; }
}
