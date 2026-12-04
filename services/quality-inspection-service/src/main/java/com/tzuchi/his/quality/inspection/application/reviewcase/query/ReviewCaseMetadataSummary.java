package com.tzuchi.his.quality.inspection.application.reviewcase.query;

import java.time.Instant;

/**
 * SYSTEM_ADMIN 看到的案件列表的一筆（D-100 第 2 點，RC-LST-03）：只有白名單（permission-matrix §5.1）的欄位。
 * 沒有 projectId、medicalRecordType、sourceCaseKey、createdAt、assignedAt。
 */
public class ReviewCaseMetadataSummary implements ReviewCaseListItem {

    public static final String PROJECTION_TYPE = "METADATA_ONLY";

    private final String caseId;
    private final String batchId;
    private final String hospitalId;
    private final String status;
    private final String reviewerId;
    private final String rereviewerId;
    private final Instant dueAt;

    public ReviewCaseMetadataSummary(ReviewCaseSummary full) {
        this.caseId = full.getCaseId();
        this.batchId = full.getBatchId();
        this.hospitalId = full.getHospitalId();
        this.status = full.getStatus();
        this.reviewerId = full.getReviewerId();
        this.rereviewerId = full.getRereviewerId();
        this.dueAt = full.getDueAt();
    }

    @Override public String getCaseId() { return caseId; }
    @Override public String getBatchId() { return batchId; }
    @Override public String getHospitalId() { return hospitalId; }
    @Override public String getStatus() { return status; }
    @Override public String getReviewerId() { return reviewerId; }
    @Override public String getRereviewerId() { return rereviewerId; }
    @Override public Instant getDueAt() { return dueAt; }
    @Override public String getProjectionType() { return PROJECTION_TYPE; }
}
