package com.tzuchi.his.quality.inspection.interfaces.rest;

import com.tzuchi.his.quality.inspection.TestTokenFactory;
import com.tzuchi.his.quality.inspection.domain.reviewcase.CaseStatus;
import com.tzuchi.his.quality.inspection.domain.reviewcase.submission.ReviewStage;
import com.tzuchi.his.quality.inspection.domain.reviewcase.submission.SubmissionStatus;
import com.tzuchi.his.quality.inspection.infrastructure.persistence.reviewcase.ReviewCaseEntity;
import com.tzuchi.his.quality.inspection.infrastructure.persistence.reviewcase.ReviewCaseJpaRepository;
import com.tzuchi.his.quality.inspection.infrastructure.persistence.submission.ReviewSubmissionEntity;
import com.tzuchi.his.quality.inspection.infrastructure.persistence.submission.ReviewSubmissionJpaRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import com.tzuchi.his.quality.inspection.infrastructure.persistence.staffdirectory.HisStaffDirectoryEntity;
import com.tzuchi.his.quality.inspection.infrastructure.persistence.staffdirectory.HisStaffDirectoryJpaRepository;
import com.tzuchi.his.quality.inspection.application.reviewcase.query.AssignmentCandidateRole;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_EACH_TEST_METHOD)
class ReviewCaseQueryApiTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ReviewCaseJpaRepository caseRepo;
    @Autowired private ReviewSubmissionJpaRepository submissionRepo;
    @Autowired private HisStaffDirectoryJpaRepository staffDirectoryRepo;

    @BeforeEach
    void seedStaffDirectory() {
        staffDirectoryRepo.saveAll(List.of(
                new HisStaffDirectoryEntity("reviewer-1", "Dr. Reviewer One", "H001", AssignmentCandidateRole.REVIEWER, true),
                new HisStaffDirectoryEntity("reviewer-1", "Dr. Reviewer One", "H001", AssignmentCandidateRole.REREVIEWER, true),
                new HisStaffDirectoryEntity("reviewer-2", "Dr. Reviewer Two", "H001", AssignmentCandidateRole.REVIEWER, true),
                new HisStaffDirectoryEntity("rereviewer-1", "Dr. ReReviewer One", "H001", AssignmentCandidateRole.REREVIEWER, true)
        ));
    }

    private final String hmToken = TestTokenFactory.hospitalManagerToken();
    private final String reviewerToken = TestTokenFactory.reviewerToken();
    private final String rereviewerToken = TestTokenFactory.rereviewerToken();

    private void seedCase(String caseId, CaseStatus status) {
        ReviewCaseEntity e = new ReviewCaseEntity();
        e.setCaseId(caseId);
        e.setBatchId("b1");
        e.setProjectId("p1");
        e.setHospitalId("H001");
        e.setSourceCaseKey("SK-001");
        e.setMedicalRecordType("OUTPATIENT");
        e.setStatus(status);
        caseRepo.save(e);
    }

    private void seedSubmission(String submissionId, String caseId, ReviewStage stage,
                                String reviewerId, SubmissionStatus status,
                                int revisionNo, BigDecimal totalScore,
                                Instant submittedAt) {
        ReviewSubmissionEntity e = new ReviewSubmissionEntity();
        e.setSubmissionId(submissionId);
        e.setCaseId(caseId);
        e.setStage(stage);
        e.setReviewerId(reviewerId);
        e.setStatus(status);
        e.setRevisionNo(revisionNo);
        e.setTotalScore(totalScore);
        e.setSubmittedAt(submittedAt);
        submissionRepo.save(e);
    }

    /** D-134：medicalRecordType 的每一個值（MedicalRecordType）在案件列表的回應裡都讀得到。 */
    @ParameterizedTest
    @ValueSource(strings = {"OUTPATIENT", "INPATIENT", "EMERGENCY"})
    void listCases_returnsEachMedicalRecordType(String medicalRecordType) throws Exception {
        ReviewCaseEntity e = new ReviewCaseEntity();
        e.setCaseId("c1");
        e.setBatchId("b1");
        e.setProjectId("p1");
        e.setHospitalId("H001");
        e.setSourceCaseKey("SK-001");
        e.setMedicalRecordType(medicalRecordType);
        e.setStatus(CaseStatus.PENDING_INITIAL_REVIEW);
        caseRepo.save(e);

        mockMvc.perform(get("/review-cases")
                        .param("batchId", "b1")
                        .header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].medicalRecordType").value(medicalRecordType));
    }

    @Test
    void listCases_returnsPagedResult() throws Exception {
        seedCase("c1", CaseStatus.CLOSED);
        seedCase("c2", CaseStatus.PENDING_INITIAL_REVIEW);

        mockMvc.perform(get("/review-cases")
                .param("batchId", "b1")
                        .header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.totalElements").value(2))
                .andExpect(jsonPath("$.data.content").isArray());
    }

    @Test
    void listCases_filterByStatus() throws Exception {
        seedCase("c1", CaseStatus.CLOSED);
        seedCase("c2", CaseStatus.PENDING_INITIAL_REVIEW);

        mockMvc.perform(get("/review-cases")
                        .param("status", "CLOSED")
                        .header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].caseId").value("c1"));
    }

    @Test
    void listCases_invalidStatus_returns400() throws Exception {
        mockMvc.perform(get("/review-cases")
                        .param("status", "INVALID")
                        .header("api-key", hmToken))
                .andExpect(status().isBadRequest());
    }

    @Test
    void getCaseDetail_returnsDetail_D055() throws Exception {
        seedCase("c1", CaseStatus.CLOSED);

        // D-055：歷史完整且管理者不在複審指派歷史中 → 可完整讀取
        mockMvc.perform(get("/review-cases/c1")
                        .header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.caseId").value("c1"))
                .andExpect(jsonPath("$.data.status").value("CLOSED"));
    }

            @Test
            void getCaseDetail_returnsInitialBootstrapContextForReviewer_D055() throws Exception {
            ReviewCaseEntity e = new ReviewCaseEntity();
            e.setCaseId("c1");
            e.setBatchId("b1");
            e.setProjectId("p1");
            e.setHospitalId("H001");
            e.setSourceCaseKey("SK-001");
            e.setMedicalRecordType("OUTPATIENT");
            e.setStatus(CaseStatus.INITIAL_REVIEW_IN_PROGRESS);
            e.setReviewerId("reviewer-1");
            e.setLatestInitialSubmissionId("sub-init-draft");
            e.setScoreSheetVersionRef("ss-init-v1");
            caseRepo.save(e);
            seedSubmission("sub-init-draft", "c1", ReviewStage.INITIAL, "reviewer-1",
                SubmissionStatus.DRAFT, 1, BigDecimal.ZERO, null);

            // D-055：初審醫師本人、歷史完整 → 可讀取初審頁的 bootstrap context
            mockMvc.perform(get("/review-cases/c1")
                    .header("api-key", reviewerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.initialReviewContext.pageMode").value("EDIT_DRAFT"))
                .andExpect(jsonPath("$.data.initialReviewContext.hasDraft").value(true))
                .andExpect(jsonPath("$.data.initialReviewContext.hasSubmittedBase").value(false))
                .andExpect(jsonPath("$.data.initialReviewContext.scoreSheetVersionId").value("ss-init-v1"))
                .andExpect(jsonPath("$.data.initialReviewContext.currentSubmission.submissionId").value("sub-init-draft"))
                .andExpect(jsonPath("$.data.initialReviewContext.allowedActions[0]").value("SAVE_INITIAL_REVIEW_DRAFT"))
                .andExpect(jsonPath("$.data.initialReviewContext.allowedActions[1]").value("SUBMIT_INITIAL_REVIEW"));
            }

            @Test
            void getCaseDetail_closedCaseIsReadonlyForRereviewer_D032() throws Exception {
            ReviewCaseEntity e = new ReviewCaseEntity();
            e.setCaseId("c1");
            e.setBatchId("b1");
            e.setProjectId("p1");
            e.setHospitalId("H001");
            e.setSourceCaseKey("SK-001");
            e.setMedicalRecordType("OUTPATIENT");
            e.setStatus(CaseStatus.CLOSED);
            e.setReviewerId("reviewer-1");
            e.setRereviewerId("rereviewer-1");
            e.setLatestInitialSubmissionId("sub-init-1");
            e.setLatestRereviewSubmissionId("sub-rereview-1");
            e.setScoreSheetVersionRef("ss-rereview-v1");
            e.setInitialReviewScore(BigDecimal.valueOf(82));
            e.setFinalScore(BigDecimal.valueOf(85));
            caseRepo.save(e);
            seedSubmission("sub-init-1", "c1", ReviewStage.INITIAL, "reviewer-1",
                SubmissionStatus.SUBMITTED, 1, BigDecimal.valueOf(82),
                Instant.parse("2026-04-01T09:00:00Z"));
            seedSubmission("sub-rereview-1", "c1", ReviewStage.REREVIEW, "rereviewer-1",
                SubmissionStatus.SUBMITTED, 1, BigDecimal.valueOf(88),
                Instant.parse("2026-04-02T10:00:00Z"));

            mockMvc.perform(get("/review-cases/c1")
                    .header("api-key", rereviewerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.rereviewContext.pageMode").value("READONLY_BLOCKED"))
                .andExpect(jsonPath("$.data.rereviewContext.closedRevisionException").value(false))
                .andExpect(jsonPath("$.data.rereviewContext.blockedReason").value("CASE_ALREADY_CLOSED"))
                .andExpect(jsonPath("$.data.rereviewContext.basedOnVersion.submissionId").value("sub-rereview-1"))
                .andExpect(jsonPath("$.data.rereviewContext.initialSubmissionId").value("sub-init-1"))
                .andExpect(jsonPath("$.data.rereviewContext.initialReviewerId").value("reviewer-1"))
                .andExpect(jsonPath("$.data.rereviewContext.finalScore").isEmpty())
                // D-084 第 9 點：finalConclusion 已移除
                .andExpect(jsonPath("$.data.rereviewContext.finalConclusion").doesNotExist())
                .andExpect(jsonPath("$.data.finalConclusion").doesNotExist())
                .andExpect(jsonPath("$.data.rereviewRequired").doesNotExist())
                .andExpect(jsonPath("$.data.rereviewContext.allowedActions").isEmpty());
            }

    @Test
    void getCaseDetail_notFound_returns404() throws Exception {
        mockMvc.perform(get("/review-cases/missing")
                        .header("api-key", hmToken))
                .andExpect(status().isNotFound());
    }

    @Test
    void getAssignmentContext_returnsMixedAssignmentContext() throws Exception {
        ReviewCaseEntity e = new ReviewCaseEntity();
        e.setCaseId("c-assign");
        e.setBatchId("b1");
        e.setProjectId("p1");
        e.setHospitalId("H001");
        e.setSourceCaseKey("SK-001");
        e.setMedicalRecordType("OUTPATIENT");
        e.setStatus(CaseStatus.PENDING_REREVIEW);
        e.setReviewerId("reviewer-1");
        e.setReviewerAssignedAt(Instant.parse("2026-04-01T10:00:00Z"));
        e.setDueAt(Instant.parse("2026-04-10T23:59:00Z"));
        caseRepo.save(e);

        mockMvc.perform(get("/review-cases/c-assign/assignment-context")
                        .header("api-key", hmToken))
                .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.projectName").value("p1"))
            .andExpect(jsonPath("$.data.sourceCaseKey").value("SK-001"))
                .andExpect(jsonPath("$.data.pageMode").value("MIXED_ASSIGNMENT"))
                .andExpect(jsonPath("$.data.allowedActions[0]").value("ASSIGN_REREVIEWER"))
                .andExpect(jsonPath("$.data.currentReviewer.userId").value("reviewer-1"))
                .andExpect(jsonPath("$.data.currentReviewer.displayName").value("Dr. Reviewer One"))
                .andExpect(jsonPath("$.data.reviewerDueAt").value("2026-04-10T23:59:00Z"));
    }

    @Test
    void getAssignmentContext_closedCase_returnsBlockedContext() throws Exception {
        seedCase("c-blocked", CaseStatus.CLOSED);

        mockMvc.perform(get("/review-cases/c-blocked/assignment-context")
                        .header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.pageMode").value("READONLY_BLOCKED"))
                .andExpect(jsonPath("$.data.blocked").value(true))
                .andExpect(jsonPath("$.data.blockedReason").value("CASE_ALREADY_CLOSED"));
    }

    @Test
    void listAssignmentCandidates_returnsSelectableReviewerCandidates() throws Exception {
        seedCase("c-candidate", CaseStatus.SELECTED_PENDING_ASSIGNMENT);

        mockMvc.perform(get("/review-cases/c-candidate/assignment-candidates")
                        .param("role", "REVIEWER")
                        .header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].role").value("REVIEWER"))
                .andExpect(jsonPath("$.data[0].selectable").value(true));
    }

    @Test
    void listAssignmentCandidates_rereviewerSameAsReviewer_isBlocked() throws Exception {
        ReviewCaseEntity e = new ReviewCaseEntity();
        e.setCaseId("c-rereview");
        e.setBatchId("b1");
        e.setProjectId("p1");
        e.setHospitalId("H001");
        e.setSourceCaseKey("SK-001");
        e.setMedicalRecordType("OUTPATIENT");
        e.setStatus(CaseStatus.PENDING_REREVIEW);
        e.setReviewerId("reviewer-1");
        caseRepo.save(e);

        mockMvc.perform(get("/review-cases/c-rereview/assignment-candidates")
                        .param("role", "REREVIEWER")
                .param("keyword", "Dr. Reviewer One")
                        .header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].userId").value("reviewer-1"))
                .andExpect(jsonPath("$.data[0].selectable").value(false))
                .andExpect(jsonPath("$.data[0].blockedReason").value("REREVIEWER_SAME_AS_REVIEWER"));
    }

    @Test
    void listAssignmentCandidates_invalidRole_returns400() throws Exception {
        seedCase("c-invalid-role", CaseStatus.SELECTED_PENDING_ASSIGNMENT);

        mockMvc.perform(get("/review-cases/c-invalid-role/assignment-candidates")
                        .param("role", "INVALID")
                        .header("api-key", hmToken))
                .andExpect(status().isBadRequest());
    }

    // --- D-118：契約列舉的每個值都要有 HTTP 測試觀察到（E-12）---

    private ReviewCaseEntity newCase(String caseId, CaseStatus status, String reviewerId, String rereviewerId) {
        ReviewCaseEntity e = new ReviewCaseEntity();
        e.setCaseId(caseId);
        e.setBatchId("b1");
        e.setProjectId("p1");
        e.setHospitalId("H001");
        e.setSourceCaseKey("SK-001");
        e.setMedicalRecordType("OUTPATIENT");
        e.setStatus(status);
        // 指派一定帶指派時間（契約：currentReviewer.assignedAt 不可為 null）
        if (reviewerId != null) {
            e.setReviewerId(reviewerId);
            e.setReviewerAssignedAt(Instant.parse("2026-04-01T08:00:00Z"));
        }
        if (rereviewerId != null) {
            e.setRereviewerId(rereviewerId);
            e.setRereviewerAssignedAt(Instant.parse("2026-04-03T08:00:00Z"));
        }
        return e;
    }

    @Test
    void getCaseDetail_assignedReviewerWithoutSubmission_canStartInitialReview_D118() throws Exception {
        caseRepo.save(newCase("c1", CaseStatus.PENDING_INITIAL_REVIEW, "reviewer-1", null));

        mockMvc.perform(get("/review-cases/c1").header("api-key", reviewerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.initialReviewContext.pageMode").value("NEW_INITIAL_REVIEW"))
                .andExpect(jsonPath("$.data.initialReviewContext.blockedReason").isEmpty())
                .andExpect(jsonPath("$.data.initialReviewContext.allowedActions.length()").value(1))
                .andExpect(jsonPath("$.data.initialReviewContext.allowedActions[0]").value("START_INITIAL_REVIEW"));
    }

    @Test
    void getCaseDetail_completedUnfixedInitialReview_canReviseAndFix_D054_D118() throws Exception {
        ReviewCaseEntity e = newCase("c1", CaseStatus.INITIAL_REVIEW_COMPLETED, "reviewer-1", null);
        e.setLatestInitialSubmissionId("sub-init-1");
        caseRepo.save(e);
        seedSubmission("sub-init-1", "c1", ReviewStage.INITIAL, "reviewer-1",
                SubmissionStatus.SUBMITTED, 1, BigDecimal.valueOf(82), Instant.parse("2026-04-01T09:00:00Z"));

        mockMvc.perform(get("/review-cases/c1").header("api-key", reviewerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.initialReviewContext.pageMode").value("REVISION"))
                .andExpect(jsonPath("$.data.initialReviewContext.allowedActions.length()").value(2))
                .andExpect(jsonPath("$.data.initialReviewContext.allowedActions[0]").value("REVISE_INITIAL_REVIEW"))
                .andExpect(jsonPath("$.data.initialReviewContext.allowedActions[1]").value("FIX_INITIAL_REVIEW"));
    }

    @Test
    void getCaseDetail_formerReviewerAfterReassignment_isBlockedAsNotAssigned_D118() throws Exception {
        // reviewer-1 提交過初審，之後案件改派給 reviewer-2：仍可讀（提交者），但不是指派醫師
        caseRepo.save(newCase("c1", CaseStatus.PENDING_INITIAL_REVIEW, "reviewer-2", null));
        seedSubmission("sub-init-old", "c1", ReviewStage.INITIAL, "reviewer-1",
                SubmissionStatus.SUBMITTED, 1, BigDecimal.valueOf(70), Instant.parse("2026-04-01T09:00:00Z"));

        mockMvc.perform(get("/review-cases/c1").header("api-key", reviewerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.initialReviewContext.pageMode").value("READONLY_BLOCKED"))
                .andExpect(jsonPath("$.data.initialReviewContext.blockedReason").value("NOT_ASSIGNED_REVIEWER"))
                .andExpect(jsonPath("$.data.initialReviewContext.allowedActions").isEmpty());
    }

    @Test
    void getCaseDetail_closedCase_isBlockedForAssignedReviewer_D118() throws Exception {
        caseRepo.save(newCase("c1", CaseStatus.CLOSED, "reviewer-1", null));

        mockMvc.perform(get("/review-cases/c1").header("api-key", reviewerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.initialReviewContext.pageMode").value("READONLY_BLOCKED"))
                .andExpect(jsonPath("$.data.initialReviewContext.blockedReason").value("CASE_ALREADY_CLOSED"));
    }

    @Test
    void getCaseDetail_cancelledCase_isBlockedForAssignedReviewer_D118() throws Exception {
        caseRepo.save(newCase("c1", CaseStatus.CANCELLED, "reviewer-1", null));

        mockMvc.perform(get("/review-cases/c1").header("api-key", reviewerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.initialReviewContext.pageMode").value("READONLY_BLOCKED"))
                .andExpect(jsonPath("$.data.initialReviewContext.blockedReason").value("CASE_ALREADY_CANCELLED"));
    }

    @Test
    void getCaseDetail_fixedInitialReview_isBlockedForAssignedReviewer_D054_D118() throws Exception {
        ReviewCaseEntity e = newCase("c1", CaseStatus.PENDING_REREVIEW, "reviewer-1", null);
        e.setLatestInitialSubmissionId("sub-init-1");
        e.setInitialFixedAt(Instant.parse("2026-04-02T09:00:00Z"));
        e.setInitialFixedBy("reviewer-1");
        e.setInitialFixedSubmissionId("sub-init-1");
        caseRepo.save(e);
        seedSubmission("sub-init-1", "c1", ReviewStage.INITIAL, "reviewer-1",
                SubmissionStatus.SUBMITTED, 1, BigDecimal.valueOf(82), Instant.parse("2026-04-01T09:00:00Z"));

        mockMvc.perform(get("/review-cases/c1").header("api-key", reviewerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.initialReviewContext.pageMode").value("READONLY_BLOCKED"))
                .andExpect(jsonPath("$.data.initialReviewContext.blockedReason").value("INITIAL_REVIEW_FIXED"))
                .andExpect(jsonPath("$.data.initialReviewContext.allowedActions").isEmpty());
    }

    @Test
    void getCaseDetail_returnedCaseWithoutSubmission_isNotInInitialReviewStage_D118() throws Exception {
        caseRepo.save(newCase("c1", CaseStatus.RETURNED, "reviewer-1", null));

        mockMvc.perform(get("/review-cases/c1").header("api-key", reviewerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.initialReviewContext.pageMode").value("READONLY_BLOCKED"))
                .andExpect(jsonPath("$.data.initialReviewContext.blockedReason").value("CASE_NOT_IN_INITIAL_REVIEW_STAGE"));
    }

    @Test
    void getCaseDetail_cancelledCase_isBlockedForAssignedRereviewer_D118() throws Exception {
        caseRepo.save(newCase("c1", CaseStatus.CANCELLED, "reviewer-1", "rereviewer-1"));

        mockMvc.perform(get("/review-cases/c1").header("api-key", rereviewerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.rereviewContext.pageMode").value("READONLY_BLOCKED"))
                .andExpect(jsonPath("$.data.rereviewContext.blockedReason").value("CASE_ALREADY_CANCELLED"));
    }

    @Test
    void getCaseDetail_returnedCaseWithoutRereviewSubmission_isNotInRereviewStage_D118() throws Exception {
        caseRepo.save(newCase("c1", CaseStatus.RETURNED, "reviewer-1", "rereviewer-1"));

        mockMvc.perform(get("/review-cases/c1").header("api-key", rereviewerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.rereviewContext.pageMode").value("READONLY_BLOCKED"))
                .andExpect(jsonPath("$.data.rereviewContext.blockedReason").value("CASE_NOT_IN_REREVIEW_STAGE"));
    }

    @Test
    void getAssignmentContext_unassignedCase_allowsAssignReviewer_D118() throws Exception {
        seedCase("c-assign", CaseStatus.SELECTED_PENDING_ASSIGNMENT);

        mockMvc.perform(get("/review-cases/c-assign/assignment-context").header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.blocked").value(false))
                .andExpect(jsonPath("$.data.allowedActions.length()").value(1))
                .andExpect(jsonPath("$.data.allowedActions[0]").value("ASSIGN_REVIEWER"));
    }

    @Test
    void getAssignmentContext_pendingInitialReviewWithReviewer_allowsReassignReviewer_D118() throws Exception {
        caseRepo.save(newCase("c-assign", CaseStatus.PENDING_INITIAL_REVIEW, "reviewer-1", null));

        mockMvc.perform(get("/review-cases/c-assign/assignment-context").header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.blocked").value(false))
                .andExpect(jsonPath("$.data.allowedActions.length()").value(1))
                .andExpect(jsonPath("$.data.allowedActions[0]").value("REASSIGN_REVIEWER"));
    }

    @Test
    void getAssignmentContext_cancelledCase_returnsBlockedContext_D118() throws Exception {
        seedCase("c-blocked", CaseStatus.CANCELLED);

        mockMvc.perform(get("/review-cases/c-blocked/assignment-context").header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.blocked").value(true))
                .andExpect(jsonPath("$.data.blockedReason").value("CASE_ALREADY_CANCELLED"))
                .andExpect(jsonPath("$.data.allowedActions").isEmpty());
    }

    @Test
    void getAssignmentContext_initialReviewInProgress_isNotAssignable_D084_D118() throws Exception {
        caseRepo.save(newCase("c-blocked", CaseStatus.INITIAL_REVIEW_IN_PROGRESS, "reviewer-1", null));

        mockMvc.perform(get("/review-cases/c-blocked/assignment-context").header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.blocked").value(true))
                .andExpect(jsonPath("$.data.blockedReason").value("CASE_NOT_ASSIGNABLE_IN_CURRENT_STATUS"))
                .andExpect(jsonPath("$.data.allowedActions").isEmpty());
    }

    @Test
    void getAssignmentContext_pendingInitialReviewWithoutReviewer_reportsMissingAssignment_D118() throws Exception {
        seedCase("c-blocked", CaseStatus.PENDING_INITIAL_REVIEW);

        mockMvc.perform(get("/review-cases/c-blocked/assignment-context").header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.blocked").value(true))
                .andExpect(jsonPath("$.data.blockedReason").value("REVIEWER_ASSIGNMENT_MISSING"))
                .andExpect(jsonPath("$.data.allowedActions").isEmpty());
    }

    @Test
    void listAssignmentCandidates_inactiveStaff_isBlocked_D118() throws Exception {
        staffDirectoryRepo.save(new HisStaffDirectoryEntity(
                "reviewer-9", "Dr. Retired Nine", "H001", AssignmentCandidateRole.REVIEWER, false));
        seedCase("c-candidate", CaseStatus.SELECTED_PENDING_ASSIGNMENT);

        mockMvc.perform(get("/review-cases/c-candidate/assignment-candidates")
                        .param("role", "REVIEWER")
                        .param("keyword", "Dr. Retired Nine")
                        .header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].userId").value("reviewer-9"))
                .andExpect(jsonPath("$.data[0].selectable").value(false))
                .andExpect(jsonPath("$.data[0].blockedReason").value("CANDIDATE_INACTIVE"));
    }

    @Test
    void listAssignmentCandidates_reviewerOnClosedCase_initialAssignmentNotAllowed_D118() throws Exception {
        seedCase("c-candidate", CaseStatus.CLOSED);

        mockMvc.perform(get("/review-cases/c-candidate/assignment-candidates")
                        .param("role", "REVIEWER")
                        .param("keyword", "Dr. Reviewer Two")
                        .header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].userId").value("reviewer-2"))
                .andExpect(jsonPath("$.data[0].selectable").value(false))
                .andExpect(jsonPath("$.data[0].blockedReason").value("INITIAL_ASSIGNMENT_NOT_ALLOWED"));
    }

    @Test
    void listAssignmentCandidates_rereviewerBeforeRereviewStage_rereviewAssignmentNotAllowed_D118() throws Exception {
        seedCase("c-candidate", CaseStatus.SELECTED_PENDING_ASSIGNMENT);

        mockMvc.perform(get("/review-cases/c-candidate/assignment-candidates")
                        .param("role", "REREVIEWER")
                        .param("keyword", "Dr. ReReviewer One")
                        .header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].userId").value("rereviewer-1"))
                .andExpect(jsonPath("$.data[0].selectable").value(false))
                .andExpect(jsonPath("$.data[0].blockedReason").value("REREVIEW_ASSIGNMENT_NOT_ALLOWED"));
    }

    @Test
    void listAssignmentCandidates_rereviewerWhoReadInitialReview_isBlocked_D055_D084_D118() throws Exception {
        // reviewer-1 提交過初審，之後案件改派給 reviewer-2；reviewer-1 也在複審候選名單內
        caseRepo.save(newCase("c-rereview", CaseStatus.PENDING_REREVIEW, "reviewer-2", null));
        seedSubmission("sub-init-old", "c-rereview", ReviewStage.INITIAL, "reviewer-1",
                SubmissionStatus.SUBMITTED, 1, BigDecimal.valueOf(70), Instant.parse("2026-04-01T09:00:00Z"));

        // 讀取前：可選
        mockMvc.perform(get("/review-cases/c-rereview/assignment-candidates")
                        .param("role", "REREVIEWER")
                        .param("keyword", "Dr. Reviewer One")
                        .header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].userId").value("reviewer-1"))
                .andExpect(jsonPath("$.data[0].selectable").value(true));

        // reviewer-1 以初審身分讀取案件，留下讀取紀錄
        mockMvc.perform(get("/review-cases/c-rereview").header("api-key", reviewerToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/review-cases/c-rereview/assignment-candidates")
                        .param("role", "REREVIEWER")
                        .param("keyword", "Dr. Reviewer One")
                        .header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].userId").value("reviewer-1"))
                .andExpect(jsonPath("$.data[0].selectable").value(false))
                .andExpect(jsonPath("$.data[0].blockedReason").value("REREVIEWER_HAS_READ_INITIAL"));
    }
}
