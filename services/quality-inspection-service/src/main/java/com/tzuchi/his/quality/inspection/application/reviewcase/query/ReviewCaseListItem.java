package com.tzuchi.his.quality.inspection.application.reviewcase.query;

import java.time.Instant;

/**
 * 案件列表的一筆（D-100 第 2、4 點）。兩種形狀共有的欄位：
 * {@link ReviewCaseSummary}（FULL）與 {@link ReviewCaseMetadataSummary}（METADATA_ONLY，SYSTEM_ADMIN 的白名單）。
 */
public interface ReviewCaseListItem {
    String getCaseId();
    String getBatchId();
    String getHospitalId();
    String getStatus();
    String getReviewerId();
    String getRereviewerId();
    Instant getDueAt();
    String getProjectionType();
}
