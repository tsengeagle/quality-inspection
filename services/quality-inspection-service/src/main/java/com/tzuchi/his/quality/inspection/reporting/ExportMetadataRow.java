package com.tzuchi.his.quality.inspection.reporting;

import java.time.Instant;

/**
 * SYSTEM_ADMIN 的匯出的一列（D-100 第 7 點，RC-RPT-07）：只有白名單的欄位。
 * 沒有 projectId；initialScore、finalScore、maskedFields 都不輸出（不是輸出 null）。
 */
public class ExportMetadataRow implements ExportRowView {

    private final String caseId;
    private final String hospitalId;
    private final String status;
    private final String reviewerId;
    private final String rereviewerId;
    private final Instant createdAt;
    private final Instant closedAt;

    public ExportMetadataRow(ExportRow full) {
        this.caseId = full.getCaseId();
        this.hospitalId = full.getHospitalId();
        this.status = full.getStatus();
        this.reviewerId = full.getReviewerId();
        this.rereviewerId = full.getRereviewerId();
        this.createdAt = full.getCreatedAt();
        this.closedAt = full.getClosedAt();
    }

    @Override public String getCaseId() { return caseId; }
    @Override public String getHospitalId() { return hospitalId; }
    @Override public String getStatus() { return status; }
    @Override public String getReviewerId() { return reviewerId; }
    @Override public String getRereviewerId() { return rereviewerId; }
    @Override public Instant getCreatedAt() { return createdAt; }
    @Override public Instant getClosedAt() { return closedAt; }
}
