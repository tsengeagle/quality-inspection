package com.tzuchi.his.quality.inspection.interfaces.rest;

import com.tzuchi.his.quality.inspection.TestTokenFactory;
import com.tzuchi.his.quality.inspection.infrastructure.audit.AuditTrailEntity;
import com.tzuchi.his.quality.inspection.infrastructure.audit.AuditTrailJpaRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_EACH_TEST_METHOD)
class AuditApiTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private AuditTrailJpaRepository auditRepo;
    @Autowired private com.tzuchi.his.quality.inspection.domain.reviewcase.ReviewCaseRepository caseRepository;

    private final String hmToken = TestTokenFactory.hospitalManagerToken();
    private final String reviewerToken = TestTokenFactory.reviewerToken();

    private void seedAudit(String id, String entityType, String entityId, String action) {
        AuditTrailEntity e = new AuditTrailEntity();
        e.setId(id);
        e.setEntityType(entityType);
        e.setEntityId(entityId);
        e.setAction(action);
        e.setActorUserId("u1");
        e.setActorUserName("Test User");
        e.setHospitalId("H001");
        e.setOccurredAt(Instant.now());
        e.setDetail("{}");
        auditRepo.save(e);
    }

    @Test
    void listAuditTrails_returns200() throws Exception {
        seedAudit("a1", "ReviewCase", "c1", "ASSIGN_REVIEWER");

        mockMvc.perform(get("/audit-trails")
                        .header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1));
    }

    /** D-134：entityType 的每一個值（AuditEntityType）在稽核軌跡的回應裡都讀得到；action 是該類紀錄實際會寫的值。 */
    @ParameterizedTest
    @CsvSource({
            "ReviewProject, p1, CREATED",
            "ReviewSubmission, s1, DRAFT_SAVED",
            "SamplingBatch, b1, COMPLETED",
            "ScoreSheetDefinition, ss1, DRAFT_CREATED"
    })
    void listAuditTrails_returnsEachEntityType(String entityType, String entityId, String action) throws Exception {
        seedAudit("a1", entityType, entityId, action);

        mockMvc.perform(get("/audit-trails")
                        .header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].entityType").value(entityType))
                .andExpect(jsonPath("$.data.content[0].action").value(action));
    }

    @Test
    void listAuditTrails_reviewer_shouldReturn403() throws Exception {
        mockMvc.perform(get("/audit-trails")
                        .header("api-key", reviewerToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void getCaseLifecycle_returns200() throws Exception {
        // D-142 第 2 點：案件要存在，否則是 CASE_NOT_FOUND
        caseRepository.save(com.tzuchi.his.quality.inspection.domain.reviewcase.ReviewCase.createFromSampling(
                "c1", "b1", "p1", "H001", "SK-001",
                com.tzuchi.his.quality.inspection.domain.common.MedicalRecordType.OUTPATIENT));
        seedAudit("a1", "ReviewCase", "c1", "CREATED");
        seedAudit("a2", "ReviewCase", "c1", "ASSIGN_REVIEWER");

        mockMvc.perform(get("/review-cases/c1/lifecycle")
                        .header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").isArray())
                .andExpect(jsonPath("$.data.length()").value(2));
    }

    // D-142 第 2 點（RC-G-02）
    @Test
    void getCaseLifecycle_unknownCase_returns404() throws Exception {
        mockMvc.perform(get("/review-cases/no-such-case/lifecycle")
                        .header("api-key", hmToken))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error.code").value("CASE_NOT_FOUND"));
    }
}
