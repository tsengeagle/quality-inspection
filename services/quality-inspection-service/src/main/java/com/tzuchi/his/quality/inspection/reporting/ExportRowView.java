package com.tzuchi.his.quality.inspection.reporting;

import java.time.Instant;

/**
 * 匯出的一列（D-100 第 7 點）。兩種形狀共有的欄位：
 * {@link ExportRow}（full）與 {@link ExportMetadataRow}（metadata，SYSTEM_ADMIN 的白名單）。
 */
public interface ExportRowView {
    String getCaseId();
    String getHospitalId();
    String getStatus();
    String getReviewerId();
    String getRereviewerId();
    Instant getCreatedAt();
    Instant getClosedAt();
}
