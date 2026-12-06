package com.tzuchi.his.quality.inspection.application.reviewcase.query;

import com.tzuchi.his.quality.inspection.domain.reviewcase.CaseStatus;

import java.time.Instant;

public class ReviewCaseQueryCriteria {

    private final String hospitalId;
    private final String projectId;
    private final String batchId;
    private final CaseStatus status;
    private final String reviewerId;
    private final String rereviewerId;
    private final String medicalRecordType;
    /** D-108（RC-LST-06）：有值時只列出目前的初審醫師或複審醫師是這個人的案件。 */
    private final String assignedToUserId;
    /** D-109（RC-LST-07）：有值時只列出等這個人處理的案件（他當初審醫師而初審還沒固定，或他當複審醫師而複審還沒結束）。 */
    private final String awaitingActionOfUserId;
    private final int page;
    private final int size;
    /** D-135（RC-LST-10）：每一筆的 awaitingMyAction 對這個人計算；null 時一律是 false。不篩選。 */
    private String viewerUserId;
    /** D-138（RC-LST-11）：目前階段的期限的區間，dueFrom 含、dueTo 不含；null 表示那一端不限。 */
    private Instant dueFrom;
    private Instant dueTo;
    /** D-140（RC-LST-13）：建立時間的區間，createdFrom 含、createdTo 不含；null 表示那一端不限。 */
    private Instant createdFrom;
    private Instant createdTo;

    public ReviewCaseQueryCriteria(String hospitalId, String projectId, String batchId,
                                    CaseStatus status, String reviewerId, String rereviewerId,
                                    String medicalRecordType, int page, int size) {
        this(hospitalId, projectId, batchId, status, reviewerId, rereviewerId, medicalRecordType, null, null, page, size);
    }

    public ReviewCaseQueryCriteria(String hospitalId, String projectId, String batchId,
                                    CaseStatus status, String reviewerId, String rereviewerId,
                                    String medicalRecordType, String assignedToUserId,
                                    String awaitingActionOfUserId, int page, int size) {
        this.hospitalId = hospitalId;
        this.projectId = projectId;
        this.batchId = batchId;
        this.status = status;
        this.reviewerId = reviewerId;
        this.rereviewerId = rereviewerId;
        this.medicalRecordType = medicalRecordType;
        this.assignedToUserId = assignedToUserId;
        this.awaitingActionOfUserId = awaitingActionOfUserId;
        this.page = Math.max(0, page);
        this.size = size > 0 ? Math.min(size, 100) : 20;
    }

    public ReviewCaseQueryCriteria withHospitalId(String hospitalId) {
        return new ReviewCaseQueryCriteria(hospitalId, projectId, batchId, status,
                reviewerId, rereviewerId, medicalRecordType, assignedToUserId, awaitingActionOfUserId, page, size)
                .withViewerUserId(viewerUserId).withDueRange(dueFrom, dueTo).withCreatedRange(createdFrom, createdTo);
    }

    public ReviewCaseQueryCriteria withCreatedRange(Instant createdFrom, Instant createdTo) {
        ReviewCaseQueryCriteria c = withDueRange(dueFrom, dueTo);
        c.createdFrom = createdFrom;
        c.createdTo = createdTo;
        return c;
    }

    public ReviewCaseQueryCriteria withDueRange(Instant dueFrom, Instant dueTo) {
        ReviewCaseQueryCriteria c = withViewerUserIdOnly(viewerUserId);
        c.dueFrom = dueFrom;
        c.dueTo = dueTo;
        c.createdFrom = createdFrom;
        c.createdTo = createdTo;
        return c;
    }

    public ReviewCaseQueryCriteria withViewerUserId(String viewerUserId) {
        ReviewCaseQueryCriteria c = withViewerUserIdOnly(viewerUserId);
        c.dueFrom = dueFrom;
        c.dueTo = dueTo;
        c.createdFrom = createdFrom;
        c.createdTo = createdTo;
        return c;
    }

    private ReviewCaseQueryCriteria withViewerUserIdOnly(String viewerUserId) {
        ReviewCaseQueryCriteria c = new ReviewCaseQueryCriteria(hospitalId, projectId, batchId, status,
                reviewerId, rereviewerId, medicalRecordType, assignedToUserId, awaitingActionOfUserId, page, size);
        c.viewerUserId = viewerUserId;
        return c;
    }

    public String getHospitalId() { return hospitalId; }
    public String getProjectId() { return projectId; }
    public String getBatchId() { return batchId; }
    public CaseStatus getStatus() { return status; }
    public String getReviewerId() { return reviewerId; }
    public String getRereviewerId() { return rereviewerId; }
    public String getMedicalRecordType() { return medicalRecordType; }
    public String getAssignedToUserId() { return assignedToUserId; }
    public String getAwaitingActionOfUserId() { return awaitingActionOfUserId; }
    public String getViewerUserId() { return viewerUserId; }
    public Instant getDueFrom() { return dueFrom; }
    public Instant getDueTo() { return dueTo; }
    public Instant getCreatedFrom() { return createdFrom; }
    public Instant getCreatedTo() { return createdTo; }
    public int getPage() { return page; }
    public int getSize() { return size; }
}
