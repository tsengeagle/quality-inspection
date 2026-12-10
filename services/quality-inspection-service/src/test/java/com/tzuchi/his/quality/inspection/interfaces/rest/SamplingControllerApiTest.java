package com.tzuchi.his.quality.inspection.interfaces.rest;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.tzuchi.his.quality.inspection.TestTokenFactory;
import com.tzuchi.his.quality.inspection.domain.project.ReviewProjectRepository;
import com.tzuchi.his.quality.inspection.domain.sampling.ExecutionMode;
import com.tzuchi.his.quality.inspection.domain.sampling.RuleSnapshot;
import com.tzuchi.his.quality.inspection.domain.sampling.SamplingBatch;
import com.tzuchi.his.quality.inspection.domain.sampling.SamplingBatchRepository;
import com.tzuchi.his.quality.inspection.interfaces.rest.dto.CreateReviewProjectRequest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.Set;

import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import java.time.Instant;

@SpringBootTest
@AutoConfigureMockMvc
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_EACH_TEST_METHOD)
class SamplingControllerApiTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private SamplingBatchRepository batchRepository;

    @Autowired
    private ReviewProjectRepository projectRepository;

    @Test
    void previewSampling_activeProject_shouldReturn200WithCounts() throws Exception {
        String projectId = createAndActivateProject("Preview Test");

        mockMvc.perform(post("/review-projects/" + projectId + "/sampling/preview")
                        .header("api-key", TestTokenFactory.hospitalManagerToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.populationCount").exists())
                .andExpect(jsonPath("$.data.eligibleCount").exists())
                .andExpect(jsonPath("$.data.excludedCount").exists())
                .andExpect(jsonPath("$.data.sourceCaseKeys").doesNotExist());
    }

    @Test
    void getExecuteContext_activeProject_shouldReturnBootstrapContext() throws Exception {
        String projectId = createAndActivateProject("Execute Context Test");

        mockMvc.perform(get("/review-projects/" + projectId + "/sampling/execute-context")
                        .header("api-key", TestTokenFactory.hospitalManagerToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.projectId").value(projectId))
                .andExpect(jsonPath("$.data.projectName").value("Execute Context Test"))
                .andExpect(jsonPath("$.data.hospitalId").value("H001"))
                .andExpect(jsonPath("$.data.projectStatus").value("ACTIVE"))
                .andExpect(jsonPath("$.data.versionNo").value(1))
                .andExpect(jsonPath("$.data.scoreSheetId").value("ss-test"))
                .andExpect(jsonPath("$.data.previewReady").value(false))
                .andExpect(jsonPath("$.data.executing").value(false))
                .andExpect(jsonPath("$.data.executeFailed").value(false))
                .andExpect(jsonPath("$.data.executedBatchId").value(nullValue()))
                .andExpect(jsonPath("$.data.previewStats").value(nullValue()))
                .andExpect(jsonPath("$.data.postExecuteSummary").value(nullValue()));
    }

    @Test
    void getExecuteContext_deactivatedProject_shouldReportProjectNotActive_D118() throws Exception {
        String projectId = createAndActivateProject("Execute Context Deactivated Test");
        com.tzuchi.his.quality.inspection.domain.project.ReviewProject project =
                projectRepository.findById(projectId)
                        .orElseThrow(() -> new AssertionError("Project not found: " + projectId));
        project.deactivate();
        projectRepository.save(project);

        mockMvc.perform(get("/review-projects/" + projectId + "/sampling/execute-context")
                        .header("api-key", TestTokenFactory.hospitalManagerToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.projectStatus").value("DEACTIVATED"))
                .andExpect(jsonPath("$.data.blockedReason").value("PROJECT_NOT_ACTIVE"));
    }

    @Test
    void getExecuteContext_failedBatch_shouldReturnFailureSummary() throws Exception {
        String projectId = createAndActivateProject("Execute Context Failed Test");

        SamplingBatch failedBatch = SamplingBatch.start(
                "failed-context-batch", projectId, ExecutionMode.MANUAL,
                new RuleSnapshot("PV-" + projectId + "-v1", 1, "SS-001-v1", "MANUAL", null), Instant.now());
        failedBatch.fail("simulated failure", Instant.now());
        batchRepository.save(failedBatch);

        mockMvc.perform(get("/review-projects/" + projectId + "/sampling/execute-context")
                        .header("api-key", TestTokenFactory.hospitalManagerToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.executeFailed").value(true))
                .andExpect(jsonPath("$.data.postExecuteSummary.tone").value("failed"))
                .andExpect(jsonPath("$.data.postExecuteSummary.batchId").value("failed-context-batch"));
    }

    @Test
    void getExecuteContext_completedBatch_shouldReturnSuccessSummary() throws Exception {
        String projectId = createAndActivateProject("Execute Context Completed Test");

        MvcResult execResult = mockMvc.perform(
                        post("/review-projects/" + projectId + "/sampling/execute")
                                .header("api-key", TestTokenFactory.hospitalManagerToken()))
                .andExpect(status().isCreated())
                .andReturn();

        String batchId = objectMapper.readTree(
                execResult.getResponse().getContentAsString())
                .get("data").get("batchId").asText();

        mockMvc.perform(get("/review-projects/" + projectId + "/sampling/execute-context")
                        .header("api-key", TestTokenFactory.hospitalManagerToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.executedBatchId").value(batchId))
                .andExpect(jsonPath("$.data.postExecuteSummary.tone").value("success"))
                .andExpect(jsonPath("$.data.postExecuteSummary.batchId").value(batchId));
    }

    @Test
    void executeSampling_activeProject_shouldReturn201WithBatchId() throws Exception {
        String projectId = createAndActivateProject("Execute Test");

        mockMvc.perform(post("/review-projects/" + projectId + "/sampling/execute")
                        .header("api-key", TestTokenFactory.hospitalManagerToken()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.batchId").isNotEmpty());
    }

    @Test
    void retrySampling_failedBatch_shouldReturn201WithNewBatchId() throws Exception {
        String projectId = createAndActivateProject("Retry Test");

        SamplingBatch failedBatch = SamplingBatch.start(
                "test-failed-batch", projectId, ExecutionMode.MANUAL,
                new RuleSnapshot("PV-" + projectId + "-v1", 1, "SS-001-v1", "MANUAL", null), Instant.now());
        failedBatch.fail("simulated failure", Instant.now());
        batchRepository.save(failedBatch);

        MvcResult result = mockMvc.perform(
                        post("/sampling-batches/test-failed-batch/retry")
                                .header("api-key", TestTokenFactory.hospitalManagerToken()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.batchId").isNotEmpty())
                .andReturn();

        String newBatchId = objectMapper.readTree(
                result.getResponse().getContentAsString())
                .get("data").get("batchId").asText();
        assert !newBatchId.equals("test-failed-batch") : "Retry must produce a new batchId";
    }

    /**
     * D-088 第 4 點：失敗與重跑的批次沒有 use case 做得出來（D-086 第 1、2 點），
     * 這裡讓 HTTP 契約觀察到 failureReason、retryOfBatchId 有值的回應。
     */
    @Test
    void failedAndRetriedBatches_shouldShowFailureReasonAndRetryOf() throws Exception {
        String projectId = createAndActivateProject("Failed And Retried Test");

        SamplingBatch failedBatch = SamplingBatch.start(
                "failed-read-batch", projectId, ExecutionMode.MANUAL,
                new RuleSnapshot("PV-" + projectId + "-v1", 1, "SS-001-v1", "MANUAL", null), Instant.now());
        failedBatch.fail("simulated failure", Instant.now());
        batchRepository.save(failedBatch);

        MvcResult retry = mockMvc.perform(post("/sampling-batches/failed-read-batch/retry")
                        .header("api-key", TestTokenFactory.hospitalManagerToken()))
                .andExpect(status().isCreated())
                .andReturn();
        String retriedBatchId = objectMapper.readTree(retry.getResponse().getContentAsString())
                .get("data").get("batchId").asText();

        mockMvc.perform(get("/sampling-batches/failed-read-batch")
                        .header("api-key", TestTokenFactory.hospitalManagerToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("FAILED"))
                .andExpect(jsonPath("$.data.failureReason").value("simulated failure"));
        mockMvc.perform(get("/sampling-batches/failed-read-batch/export")
                        .header("api-key", TestTokenFactory.hospitalManagerToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.detail.failureReason").value("simulated failure"));
        mockMvc.perform(get("/sampling-batches/" + retriedBatchId)
                        .header("api-key", TestTokenFactory.hospitalManagerToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.retryOfBatchId").value("failed-read-batch"));
        mockMvc.perform(get("/sampling-batches/" + retriedBatchId + "/export")
                        .header("api-key", TestTokenFactory.hospitalManagerToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.detail.retryOfBatchId").value("failed-read-batch"));
        mockMvc.perform(get("/sampling-batches").param("projectId", projectId)
                        .header("api-key", TestTokenFactory.hospitalManagerToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[?(@.batchId == '" + retriedBatchId + "')].retryOfBatchId")
                        .value("failed-read-batch"));
        // D-147：SYSTEM_ADMIN 的 metadata 形狀也要觀察到 failureReason、retryOfBatchId 有值
        mockMvc.perform(get("/sampling-batches/failed-read-batch")
                        .header("api-key", TestTokenFactory.systemAdminToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.failureReason").value("simulated failure"))
                .andExpect(jsonPath("$.data.selectedCases").doesNotExist());
        mockMvc.perform(get("/sampling-batches/" + retriedBatchId)
                        .header("api-key", TestTokenFactory.systemAdminToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.retryOfBatchId").value("failed-read-batch"))
                .andExpect(jsonPath("$.data.selectedCases").doesNotExist());
    }

    @Test
    void retrySampling_completedBatch_shouldReturn422() throws Exception {
        String projectId = createAndActivateProject("Retry-Completed Test");

        MvcResult execResult = mockMvc.perform(
                        post("/review-projects/" + projectId + "/sampling/execute")
                                .header("api-key", TestTokenFactory.hospitalManagerToken()))
                .andExpect(status().isCreated())
                .andReturn();

        String batchId = objectMapper.readTree(
                execResult.getResponse().getContentAsString())
                .get("data").get("batchId").asText();

        mockMvc.perform(post("/sampling-batches/" + batchId + "/retry")
                        .header("api-key", TestTokenFactory.hospitalManagerToken()))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.error.code").value("BATCH_NOT_RETRYABLE"));
    }

    @Test
    void executeSampling_nonManagerRole_shouldReturn403() throws Exception {
        mockMvc.perform(post("/review-projects/any-id/sampling/execute")
                        .header("api-key", TestTokenFactory.unknownRoleToken())
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error.code").value("ROLE_DENIED"));
    }

    @Test
    void listBatches_shouldReturn200WithPage() throws Exception {
        String projectId = createAndActivateProject("List Test");

        mockMvc.perform(post("/review-projects/" + projectId + "/sampling/execute")
                        .header("api-key", TestTokenFactory.hospitalManagerToken()))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/sampling-batches")
                        .header("api-key", TestTokenFactory.hospitalManagerToken())
                        .param("projectId", projectId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.content").isArray())
                .andExpect(jsonPath("$.data.content[0].batchId").isNotEmpty())
                .andExpect(jsonPath("$.data.content[0].projectName").value("List Test"))
                .andExpect(jsonPath("$.data.content[0].projectVersionNumber").value(1))
                .andExpect(jsonPath("$.data.totalElements").value(1));
    }

    @Test
    void listBatches_systemAdminHospitalIdNarrows_managerHospitalIdIgnored() throws Exception {
        // D-047 第 1、2 點
        String projectId = createAndActivateProject("Scope Test");
        mockMvc.perform(post("/review-projects/" + projectId + "/sampling/execute")
                        .header("api-key", TestTokenFactory.hospitalManagerToken()))
                .andExpect(status().isCreated());
        String admin = TestTokenFactory.systemAdminToken();

        mockMvc.perform(get("/sampling-batches").header("api-key", admin).param("hospitalId", "H001"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.totalElements").value(1));
        mockMvc.perform(get("/sampling-batches").header("api-key", admin).param("hospitalId", "H002"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.totalElements").value(0));
        mockMvc.perform(get("/sampling-batches")
                        .header("api-key", TestTokenFactory.hospitalManagerToken()).param("hospitalId", "H002"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.totalElements").value(1));
    }

    @Test
    void listBatches_invalidStatus_shouldReturn400() throws Exception {
        mockMvc.perform(get("/sampling-batches")
                        .header("api-key", TestTokenFactory.hospitalManagerToken())
                        .param("status", "INVALID_STATUS"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.code").value("BAD_REQUEST"));
    }

    @Test
    void getBatchDetail_shouldReturn200WithDetail() throws Exception {
        String projectId = createAndActivateProject("Detail Test");

        MvcResult execResult = mockMvc.perform(
                        post("/review-projects/" + projectId + "/sampling/execute")
                                .header("api-key", TestTokenFactory.hospitalManagerToken()))
                .andExpect(status().isCreated())
                .andReturn();

        String batchId = objectMapper.readTree(
                execResult.getResponse().getContentAsString())
                .get("data").get("batchId").asText();

        mockMvc.perform(get("/sampling-batches/" + batchId)
                        .header("api-key", TestTokenFactory.hospitalManagerToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.batchId").value(batchId))
                .andExpect(jsonPath("$.data.projectId").value(projectId))
                .andExpect(jsonPath("$.data.status").value("COMPLETED"))
                .andExpect(jsonPath("$.data.ruleSnapshot.projectVersionId").isNotEmpty())
                .andExpect(jsonPath("$.data.selectedCases").isArray());
    }

    // D-147（漏網 E-15）：SYSTEM_ADMIN 讀到 metadata 形狀，回應裡沒有 selectedCases 這個欄位（SB-DET-02）。
    @Test
    void getBatchDetail_systemAdmin_hasNoSelectedCases() throws Exception {
        String projectId = createAndActivateProject("Detail Metadata Test");

        MvcResult execResult = mockMvc.perform(
                        post("/review-projects/" + projectId + "/sampling/execute")
                                .header("api-key", TestTokenFactory.hospitalManagerToken()))
                .andExpect(status().isCreated())
                .andReturn();

        String batchId = objectMapper.readTree(
                execResult.getResponse().getContentAsString())
                .get("data").get("batchId").asText();

        mockMvc.perform(get("/sampling-batches/" + batchId)
                        .header("api-key", TestTokenFactory.systemAdminToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.batchId").value(batchId))
                .andExpect(jsonPath("$.data.selectedCount").exists())
                .andExpect(jsonPath("$.data.selectedCases").doesNotExist());
    }

    // E-12：契約列舉的每個值都要有 HTTP 測試觀察到。排程的批次沒有經過 HTTP 的入口，直接存一筆已完成的再讀。
    @Test
    void getBatchDetail_completedScheduledBatch_reportsScheduledMode() throws Exception {
        String projectId = createAndActivateProject("Scheduled Batch Test");
        SamplingBatch batch = SamplingBatch.start("batch-scheduled", projectId, ExecutionMode.SCHEDULED,
                new RuleSnapshot("PV-" + projectId + "-v1", 1, "SS-001-v1", "SCHEDULED", null), Instant.now());
        batch.recordCandidateCount(10, 8, 2);
        batch.selectCases(java.util.List.of(new com.tzuchi.his.quality.inspection.domain.sampling.SelectedCaseRef(
                "MR-001", "H001", com.tzuchi.his.quality.inspection.domain.common.MedicalRecordType.OUTPATIENT)));
        batch.complete(Instant.now());
        batchRepository.save(batch);

        mockMvc.perform(get("/sampling-batches/batch-scheduled")
                        .header("api-key", TestTokenFactory.hospitalManagerToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("COMPLETED"))
                .andExpect(jsonPath("$.data.executionMode").value("SCHEDULED"));
    }

    // D-121：進行中的批次沒有完成時間，列表、明細、匯出的 finishedAt 都是 null。
    // 現在沒有任何行為會留下進行中的批次（執行與重跑都在一個交易內跑完），所以直接存一筆再讀（D-121 第 2 點）。
    @org.junit.jupiter.params.ParameterizedTest
    @org.junit.jupiter.params.provider.ValueSource(strings = {"STARTED", "COLLECTING_CANDIDATES", "SAMPLING"})
    void inProgressBatch_hasNoFinishedAt_inListDetailAndExport(String status) throws Exception {
        String projectId = createAndActivateProject("In Progress Batch " + status);
        String batchId = "batch-in-progress-" + status.toLowerCase();
        SamplingBatch batch = SamplingBatch.start(batchId, projectId, ExecutionMode.MANUAL,
                new RuleSnapshot("PV-" + projectId + "-v1", 1, "SS-001-v1", "MANUAL", null), Instant.now());
        if (!"STARTED".equals(status)) {
            batch.recordCandidateCount(10, 8, 2);
        }
        if ("SAMPLING".equals(status)) {
            batch.selectCases(java.util.List.of(new com.tzuchi.his.quality.inspection.domain.sampling.SelectedCaseRef(
                    "MR-IP-001", "H001", com.tzuchi.his.quality.inspection.domain.common.MedicalRecordType.OUTPATIENT)));
        }
        batchRepository.save(batch);
        String manager = TestTokenFactory.hospitalManagerToken();

        mockMvc.perform(get("/sampling-batches/" + batchId).header("api-key", manager))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value(status))
                .andExpect(jsonPath("$.data.startedAt").isNotEmpty())
                .andExpect(jsonPath("$.data.finishedAt").value(org.hamcrest.Matchers.nullValue()));

        // D-147：SYSTEM_ADMIN 的 metadata 形狀也要觀察到 finishedAt 是 null
        mockMvc.perform(get("/sampling-batches/" + batchId).header("api-key", TestTokenFactory.systemAdminToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.finishedAt").value(org.hamcrest.Matchers.nullValue()))
                .andExpect(jsonPath("$.data.selectedCases").doesNotExist());

        mockMvc.perform(get("/sampling-batches").param("projectId", projectId).header("api-key", manager))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].batchId").value(batchId))
                .andExpect(jsonPath("$.data.content[0].status").value(status))
                .andExpect(jsonPath("$.data.content[0].finishedAt").value(org.hamcrest.Matchers.nullValue()));

        mockMvc.perform(get("/sampling-batches/" + batchId + "/export").header("api-key", manager))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.detail.status").value(status))
                .andExpect(jsonPath("$.data.detail.finishedAt").value(org.hamcrest.Matchers.nullValue()));
    }

    @Test
    void getBatchDetail_notFound_shouldReturn404() throws Exception {
        mockMvc.perform(get("/sampling-batches/nonexistent")
                        .header("api-key", TestTokenFactory.hospitalManagerToken()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error.code").value("SAMPLING_BATCH_NOT_FOUND"));
    }

    @Test
    void exportBatchResult_shouldReturn200() throws Exception {
        String projectId = createAndActivateProject("Export Test");

        MvcResult execResult = mockMvc.perform(
                        post("/review-projects/" + projectId + "/sampling/execute")
                                .header("api-key", TestTokenFactory.hospitalManagerToken()))
                .andExpect(status().isCreated())
                .andReturn();

        String batchId = objectMapper.readTree(
                execResult.getResponse().getContentAsString())
                .get("data").get("batchId").asText();

        mockMvc.perform(get("/sampling-batches/" + batchId + "/export")
                        .header("api-key", TestTokenFactory.hospitalManagerToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.detail.batchId").value(batchId));
    }

    @Test
    void listBatches_systemAdmin_shouldReturn200() throws Exception {
        mockMvc.perform(get("/sampling-batches")
                        .header("api-key", TestTokenFactory.systemAdminToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.content").isArray());
    }

    @Test
    void listBatches_unknownRole_shouldReturn403() throws Exception {
        mockMvc.perform(get("/sampling-batches")
                        .header("api-key", TestTokenFactory.unknownRoleToken()))
                .andExpect(status().isForbidden());
    }

    // --- Helpers ---

    private String createAndActivateProject(String name) throws Exception {
        CreateReviewProjectRequest req = new CreateReviewProjectRequest();
        req.setName(name);
        req.setMedicalRecordTypes(Set.of("OUTPATIENT"));
        req.setQualityThreshold(new java.math.BigDecimal("5"));

        MvcResult result = mockMvc.perform(post("/review-projects")
                        .header("api-key", TestTokenFactory.hospitalManagerToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();

        String projectId = objectMapper.readTree(
                result.getResponse().getContentAsString())
                .get("data").get("projectId").asText();

        // 發布前必須已綁定評分表（D-041、RP-PUB-02）
        com.tzuchi.his.quality.inspection.domain.project.ReviewProject unbound =
                projectRepository.findById(projectId)
                        .orElseThrow(() -> new AssertionError("Project not found: " + projectId));
        unbound.bindScoreSheet("ss-test");
        projectRepository.save(unbound);

        mockMvc.perform(post("/review-projects/" + projectId + "/publish")
                        .header("api-key", TestTokenFactory.hospitalManagerToken()))
                .andExpect(status().isOk());

        // Activate directly via repository (no activate endpoint in B1/B2)
        com.tzuchi.his.quality.inspection.domain.project.ReviewProject project =
                projectRepository.findById(projectId)
                        .orElseThrow(() -> new AssertionError("Project not found: " + projectId));
        project.activate();
        projectRepository.save(project);

        return projectId;
    }
}
