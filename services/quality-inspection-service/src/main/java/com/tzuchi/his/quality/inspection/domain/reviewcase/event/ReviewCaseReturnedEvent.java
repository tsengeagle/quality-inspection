package com.tzuchi.his.quality.inspection.domain.reviewcase.event;

import com.tzuchi.his.quality.inspection.domain.common.DomainEvent;

import java.time.Instant;

/**
 * Published when a case is returned to initial review.
 */
public class ReviewCaseReturnedEvent extends DomainEvent {

    // detail 以 JSON 序列化產生，理由含引號、反斜線、換行仍是合法 JSON（D-080 第 5 點）。
    private final String reason;

    public ReviewCaseReturnedEvent(Object source, String eventId, Instant occurredAt, String actorUserId, String actorUserName,
                                    String hospitalId, String caseId, String reason) {
        super(source, eventId, occurredAt, actorUserId, actorUserName,
              hospitalId, "ReviewCase", caseId, "RETURNED",
              detailOf("reason", reason));
        this.reason = reason;
    }

    public String getCaseId() { return getEntityId(); }
    public String getReason() { return reason; }
}
