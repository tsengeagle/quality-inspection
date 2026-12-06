package com.tzuchi.his.quality.inspection.application.reviewcase.query;

import java.time.Instant;

public class ReviewCaseSummary implements ReviewCaseListItem {

    private final String caseId;
    private final String projectId;
    private final String batchId;
    private final String hospitalId;
    private final String status;
    private final String reviewerId;
    private final String rereviewerId;
    private final String medicalRecordType;
    private final String sourceCaseKey;
    private final Instant createdAt;
    private final Instant assignedAt;
    private final Instant dueAt;
    private final String projectionType;
    /** D-135（RC-LST-10）：這一筆是否等登入者本人處理。 */
    private final boolean awaitingMyAction;

    public ReviewCaseSummary(String caseId, String projectId, String batchId,
                              String hospitalId, String status, String reviewerId,
                              String rereviewerId, String medicalRecordType,
                              String sourceCaseKey, Instant createdAt,
                              Instant assignedAt, Instant dueAt,
                              String projectionType) {
        this(caseId, projectId, batchId, hospitalId, status, reviewerId, rereviewerId,
                medicalRecordType, sourceCaseKey, createdAt, assignedAt, dueAt, projectionType, false);
    }

    public ReviewCaseSummary(String caseId, String projectId, String batchId,
                              String hospitalId, String status, String reviewerId,
                              String rereviewerId, String medicalRecordType,
                              String sourceCaseKey, Instant createdAt,
                              Instant assignedAt, Instant dueAt,
                              String projectionType, boolean awaitingMyAction) {
        this.caseId = caseId;
        this.projectId = projectId;
        this.batchId = batchId;
        this.hospitalId = hospitalId;
        this.status = status;
        this.reviewerId = reviewerId;
        this.rereviewerId = rereviewerId;
        this.medicalRecordType = medicalRecordType;
        this.sourceCaseKey = sourceCaseKey;
        this.createdAt = createdAt;
        this.assignedAt = assignedAt;
        this.dueAt = dueAt;
        this.projectionType = projectionType;
        this.awaitingMyAction = awaitingMyAction;
    }

    public String getCaseId() { return caseId; }
    public String getProjectId() { return projectId; }
    public String getBatchId() { return batchId; }
    public String getHospitalId() { return hospitalId; }
    public String getStatus() { return status; }
    public String getReviewerId() { return reviewerId; }
    public String getRereviewerId() { return rereviewerId; }
    public String getMedicalRecordType() { return medicalRecordType; }
    public String getSourceCaseKey() { return sourceCaseKey; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getAssignedAt() { return assignedAt; }
    public Instant getDueAt() { return dueAt; }
    public String getProjectionType() { return projectionType; }
    public boolean isAwaitingMyAction() { return awaitingMyAction; }

    public ReviewCaseSummary withProjectionType(String projectionType) {
        return new ReviewCaseSummary(
                this.caseId, this.projectId, this.batchId, this.hospitalId,
                this.status, this.reviewerId, this.rereviewerId,
                this.medicalRecordType, this.sourceCaseKey,
                this.createdAt, this.assignedAt, this.dueAt,
                projectionType, this.awaitingMyAction);
    }
}
