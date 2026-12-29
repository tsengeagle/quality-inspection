package com.tzuchi.his.quality.inspection.interfaces.rest;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.tzuchi.his.quality.inspection.TestTokenFactory;
import com.tzuchi.his.quality.inspection.interfaces.rest.dto.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.Map;
import java.util.Set;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_EACH_TEST_METHOD)
class ReviewProjectApiTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;

    private static final String BASE = "/review-projects";
    private String hmToken = TestTokenFactory.hospitalManagerToken();
    private String saToken = TestTokenFactory.systemAdminToken();

    // --- CREATE ---

    @Test
    void createProject_shouldReturn201() throws Exception {
        CreateReviewProjectRequest req = new CreateReviewProjectRequest();
        req.setName("Test Project");
        req.setDescription("A test description");
        req.setMedicalRecordTypes(Set.of("OUTPATIENT", "INPATIENT"));

        mockMvc.perform(post(BASE)
                        .header("api-key", hmToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.projectId").isNotEmpty())
                // api-spec §7.1：回應是 { projectId, status }，新建的專案是草稿
                .andExpect(jsonPath("$.data.status").value("DRAFT"));
    }

    @Test
    void createProject_withScoringInputs_shouldReturn201() throws Exception {
        String body = "{\"name\":\"門診\",\"medicalRecordTypes\":[\"OUTPATIENT\"],"
                + "\"qualityThreshold\":7,\"initialReviewWeight\":0.7,\"rereviewWeight\":0.3}";

        mockMvc.perform(post(BASE)
                        .header("api-key", hmToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated());
    }

    @Test
    void createProject_qualityThresholdOutOfRange_shouldReturn400ValidationError() throws Exception {
        // D-046、D-190: 品質線是 1 到 100 的整數（百分制），超出範圍或不是整數回 400 VALIDATION_ERROR
        for (String threshold : new String[] {"101", "0", "5.5"}) {
            String body = "{\"name\":\"門診\",\"medicalRecordTypes\":[\"OUTPATIENT\"],\"qualityThreshold\":" + threshold + "}";
            mockMvc.perform(post(BASE)
                            .header("api-key", hmToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"));
        }
    }

    @Test
    void createProject_withoutMedicalRecordTypes_shouldReturn400ValidationError() throws Exception {
        // D-040: 病歷類型至少一個；沒給或空集合都是 400 VALIDATION_ERROR
        for (String body : new String[] {"{\"name\":\"門診\",\"medicalRecordTypes\":[]}", "{\"name\":\"門診\"}"}) {
            mockMvc.perform(post(BASE)
                            .header("api-key", hmToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"));
        }
    }

    @Test
    void createProject_nullName_shouldReturn400() throws Exception {
        String body = "{\"medicalRecordTypes\":[\"OUTPATIENT\"]}";

        mockMvc.perform(post(BASE)
                        .header("api-key", hmToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest());
    }

    @Test
    void createProject_systemAdmin_shouldReturn403() throws Exception {
        CreateReviewProjectRequest req = new CreateReviewProjectRequest();
        req.setName("Test");
        req.setMedicalRecordTypes(Set.of("OUTPATIENT"));

        mockMvc.perform(post(BASE)
                        .header("api-key", saToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isForbidden());
    }

    // --- PUBLISH ---

    @Test
    void publishVersion_shouldReturn200() throws Exception {
        String projectId = createProjectAndGetId("Publish Test");
        bindScoreSheet(projectId);

        mockMvc.perform(post(BASE + "/" + projectId + "/publish")
                        .header("api-key", hmToken))
                .andExpect(status().isOk())
                // 沒有內容的端點也要有外殼（api-spec §4）
                .andExpect(jsonPath("$.success").value(true));
    }

    @Test
    void publishVersion_notFound_shouldReturn404() throws Exception {
        mockMvc.perform(post(BASE + "/no-such/publish")
                        .header("api-key", hmToken))
                .andExpect(status().isNotFound());
    }

    @Test
    void publishVersion_alreadyPublished_shouldReturn409() throws Exception {
        String projectId = createProjectAndGetId("Double Publish");
        bindScoreSheet(projectId);

        mockMvc.perform(post(BASE + "/" + projectId + "/publish")
                        .header("api-key", hmToken))
                .andExpect(status().isOk());

        mockMvc.perform(post(BASE + "/" + projectId + "/publish")
                        .header("api-key", hmToken))
                .andExpect(status().isConflict());
    }

    // --- UPDATE DRAFT ---

    @Test
    void updateDraft_shouldReturn200() throws Exception {
        String projectId = createProjectAndGetId("Before Update");

        UpdateReviewProjectRequest req = new UpdateReviewProjectRequest();
        req.setName("After Update");
        req.setDescription("Updated desc");
        req.setMedicalRecordTypes(Set.of("INPATIENT"));

        mockMvc.perform(put(BASE + "/" + projectId)
                        .header("api-key", hmToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isOk());
    }

    @Test
    void updateDraft_activeProject_shouldReturn409() throws Exception {
        String projectId = createActiveProject();

        UpdateReviewProjectRequest req = new UpdateReviewProjectRequest();
        req.setName("Changed");
        req.setMedicalRecordTypes(Set.of("OUTPATIENT"));

        mockMvc.perform(put(BASE + "/" + projectId)
                        .header("api-key", hmToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isConflict());
    }

    // --- BIND SCORE SHEET ---

    @Test
    void bindScoreSheet_shouldReturn200() throws Exception {
        String projectId = createProjectAndGetId("Bind Test");

        BindScoreSheetRequest req = new BindScoreSheetRequest();
        req.setScoreSheetVersionId(publishedScoreSheetVersion(projectId));

        mockMvc.perform(post(BASE + "/" + projectId + "/bind-score-sheet")
                        .header("api-key", hmToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isOk());
    }

    /** D-045 Pending／D-050 第 1 點：專案回應以 scoreSheetVersionId 回傳綁定的評分表版本 id，不再有 boundScoreSheetId。 */
    @Test
    void getProject_returnsTheBoundVersionAsScoreSheetVersionId() throws Exception {
        String projectId = createProjectAndGetId("Bound Version");
        String versionId = publishedScoreSheetVersion(projectId);
        BindScoreSheetRequest req = new BindScoreSheetRequest();
        req.setScoreSheetVersionId(versionId);
        mockMvc.perform(post(BASE + "/" + projectId + "/bind-score-sheet")
                        .header("api-key", hmToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isOk());

        mockMvc.perform(get(BASE + "/" + projectId).header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.scoreSheetVersionId").value(versionId))
                .andExpect(jsonPath("$.data.boundScoreSheetId").doesNotExist());
    }

    // D-148 第 2 點（漏網 E-16）：詳情與列表的每一項帶出計分輸入（D-043）
    @Test
    void getProject_carriesTheScoringInputs() throws Exception {
        String body = "{\"name\":\"計分輸入\",\"medicalRecordTypes\":[\"INPATIENT\",\"OUTPATIENT\"],"
                + "\"qualityThreshold\":7,\"initialReviewWeight\":0.7,\"rereviewWeight\":0.3}";
        MvcResult created = mockMvc.perform(post(BASE)
                        .header("api-key", hmToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();
        String projectId = objectMapper.readTree(created.getResponse().getContentAsString())
                .get("data").get("projectId").asText();

        mockMvc.perform(get(BASE + "/" + projectId).header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.medicalRecordTypes", contains("OUTPATIENT", "INPATIENT")))
                .andExpect(jsonPath("$.data.qualityThreshold").value(7))
                .andExpect(jsonPath("$.data.initialReviewWeight").value(0.7))
                .andExpect(jsonPath("$.data.rereviewWeight").value(0.3));
        mockMvc.perform(get(BASE).header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.items[0].qualityThreshold").value(7))
                .andExpect(jsonPath("$.data.items[0].medicalRecordTypes", contains("OUTPATIENT", "INPATIENT")));
    }

    // D-148 第 2 點：草稿還沒有品質線時是 null（D-046）；權重是預設的 0.50（D-020）
    @Test
    void getProject_withoutQualityThreshold_reportsNull() throws Exception {
        CreateReviewProjectRequest req = new CreateReviewProjectRequest();
        req.setName("沒有品質線");
        req.setMedicalRecordTypes(Set.of("OUTPATIENT"));
        MvcResult created = mockMvc.perform(post(BASE)
                        .header("api-key", hmToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();
        String projectId = objectMapper.readTree(created.getResponse().getContentAsString())
                .get("data").get("projectId").asText();

        mockMvc.perform(get(BASE + "/" + projectId).header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.qualityThreshold").value(nullValue()))
                .andExpect(jsonPath("$.data.initialReviewWeight").value(0.5))
                .andExpect(jsonPath("$.data.rereviewWeight").value(0.5));
        mockMvc.perform(get(BASE).header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.items[0].qualityThreshold").value(nullValue()));
    }

    // --- ACTIVATE ---

    @Test
    void activate_shouldReturn200() throws Exception {
        String projectId = createProjectAndGetId("Activate Test");
        bindScoreSheet(projectId);

        mockMvc.perform(post(BASE + "/" + projectId + "/publish")
                        .header("api-key", hmToken))
                .andExpect(status().isOk());

        mockMvc.perform(post(BASE + "/" + projectId + "/activate")
                        .header("api-key", hmToken))
                .andExpect(status().isOk())
                // 沒有內容的端點也要有外殼（api-spec §4）
                .andExpect(jsonPath("$.success").value(true));
    }

    @Test
    void publishVersion_noBoundScoreSheet_shouldReturn422() throws Exception {
        // D-041、RP-PUB-02：綁定的檢查從啟用移到發布，未綁定就發布不了，也就到不了啟用
        String projectId = createProjectAndGetId("No SS");

        mockMvc.perform(post(BASE + "/" + projectId + "/publish")
                        .header("api-key", hmToken))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.error.code").value("PROJECT_VERSION_NOT_PUBLISHABLE"));
    }

    @Test
    void publishVersion_noQualityThreshold_shouldReturn422() throws Exception {
        // D-046、RP-PUB-04
        String body = "{\"name\":\"No threshold\",\"medicalRecordTypes\":[\"OUTPATIENT\"]}";
        MvcResult result = mockMvc.perform(post(BASE)
                        .header("api-key", hmToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();
        String projectId = objectMapper.readTree(result.getResponse().getContentAsString())
                .get("data").get("projectId").asText();
        bindScoreSheet(projectId);

        mockMvc.perform(post(BASE + "/" + projectId + "/publish")
                        .header("api-key", hmToken))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.error.code").value("PROJECT_VERSION_NOT_PUBLISHABLE"));
    }

    // --- DEACTIVATE ---

    @Test
    void deactivate_shouldReturn200() throws Exception {
        String projectId = createActiveProject();

        mockMvc.perform(post(BASE + "/" + projectId + "/deactivate")
                        .header("api-key", hmToken))
                .andExpect(status().isOk())
                // 沒有內容的端點也要有外殼（api-spec §4）
                .andExpect(jsonPath("$.success").value(true));
    }

    @Test
    void deactivate_draftProject_shouldReturn409() throws Exception {
        String projectId = createProjectAndGetId("Draft Only");

        mockMvc.perform(post(BASE + "/" + projectId + "/deactivate")
                        .header("api-key", hmToken))
                .andExpect(status().isConflict());
    }

    // --- LIST ---

    @Test
    void listProjects_hospitalManager_shouldReturnOwnOnly() throws Exception {
        createProjectAndGetId("HM Project");

        mockMvc.perform(get(BASE)
                        .header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.items", hasSize(1)))   // D-062 第 1 點：{ items }
                .andExpect(jsonPath("$.data.items[0].name").value("HM Project"));
    }

    @Test
    void listProjects_systemAdmin_shouldReturnAll() throws Exception {
        createProjectAndGetId("SA Project");

        mockMvc.perform(get(BASE)
                        .header("api-key", saToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.items", hasSize(1)));
    }

    @Test
    void listProjects_itemCarriesDescriptionAndBoundScoreSheetVersion() throws Exception {
        // D-062 第 1 點：每一項與專案詳情相同。讓可為 null 的 description、scoreSheetVersionId 在列表裡出現非 null 的值（D-061 第 3 點、W-7）
        String projectId = createProjectAndGetId("Listed Project");
        UpdateReviewProjectRequest update = new UpdateReviewProjectRequest();
        update.setName("Listed Project");
        update.setDescription("列表說明");
        update.setMedicalRecordTypes(Set.of("OUTPATIENT"));
        mockMvc.perform(put(BASE + "/" + projectId)
                        .header("api-key", hmToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(update)))
                .andExpect(status().isOk());
        String versionId = publishedScoreSheetVersion(projectId);
        BindScoreSheetRequest bind = new BindScoreSheetRequest();
        bind.setScoreSheetVersionId(versionId);
        mockMvc.perform(post(BASE + "/" + projectId + "/bind-score-sheet")
                        .header("api-key", hmToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(bind)))
                .andExpect(status().isOk());

        mockMvc.perform(get(BASE).header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.items", hasSize(1)))
                .andExpect(jsonPath("$.data.items[0].description").value("列表說明"))
                .andExpect(jsonPath("$.data.items[0].scoreSheetVersionId").value(versionId));
    }

    // --- GET DETAIL ---

    @Test
    void getProject_shouldReturn200() throws Exception {
        String projectId = createProjectAndGetId("Detail Test");

        mockMvc.perform(get(BASE + "/" + projectId)
                        .header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.projectId").value(projectId))
                .andExpect(jsonPath("$.data.name").value("Detail Test"))
                .andExpect(jsonPath("$.data.status").value("DRAFT"));
    }

    @Test
    void getProject_withDescription_returnsDescription() throws Exception {
        CreateReviewProjectRequest req = new CreateReviewProjectRequest();
        req.setName("Described");
        req.setDescription("門診病歷品質");
        req.setMedicalRecordTypes(Set.of("OUTPATIENT"));
        String json = mockMvc.perform(post(BASE)
                        .header("api-key", hmToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        String projectId = objectMapper.readTree(json).at("/data/projectId").asText();

        mockMvc.perform(get(BASE + "/" + projectId)
                        .header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.description").value("門診病歷品質"));
    }

    @Test
    void getProject_notFound_shouldReturn404() throws Exception {
        mockMvc.perform(get(BASE + "/no-such")
                        .header("api-key", hmToken))
                .andExpect(status().isNotFound());
    }

    // --- GET VERSION ---

    @Test
    void getVersion_shouldReturn200() throws Exception {
        String projectId = createProjectAndGetId("Version Test");

        mockMvc.perform(get(BASE + "/" + projectId + "/version")
                        .header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.versionNumber").value(1))
                .andExpect(jsonPath("$.data.published").value(false));
    }

    // --- Helpers ---

    /** 為專案建立一份有一個題目的評分表並發布，回傳發布產生的版本 id（D-050 第 1、8 點：只能綁定已發布的版本）。 */
    private String publishedScoreSheetVersion(String projectId) throws Exception {
        MvcResult created = mockMvc.perform(post("/score-sheets")
                        .header("api-key", hmToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("projectId", projectId))))
                .andExpect(status().isCreated())
                .andReturn();
        String scoreSheetId = objectMapper.readTree(created.getResponse().getContentAsString())
                .path("data").path("scoreSheetId").asText();
        String body = "{\"addSections\":[{\"sectionId\":\"S1\",\"title\":\"完整性\",\"items\":["
                + "{\"itemId\":\"I1\",\"code\":\"C01\",\"title\":\"病歷完整性\",\"scoreType\":\"FIXED\","
                + "\"maxScore\":10,\"requiredRule\":\"ALWAYS_REQUIRED\"}]}]}";
        mockMvc.perform(put("/score-sheets/" + scoreSheetId)
                        .header("api-key", hmToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk());
        MvcResult published = mockMvc.perform(post("/score-sheets/" + scoreSheetId + "/publish")
                        .header("api-key", hmToken))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(published.getResponse().getContentAsString())
                .path("data").path("scoreSheetVersionId").asText();
    }

    private void bindScoreSheet(String projectId) throws Exception {
        BindScoreSheetRequest bindReq = new BindScoreSheetRequest();
        bindReq.setScoreSheetVersionId(publishedScoreSheetVersion(projectId));
        mockMvc.perform(post(BASE + "/" + projectId + "/bind-score-sheet")
                        .header("api-key", hmToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(bindReq)))
                .andExpect(status().isOk());
    }

    @Test
    void listProjects_systemAdminHospitalIdNarrows_managerHospitalIdIgnored() throws Exception {
        // D-047 第 1、2 點；api-spec.md §7.7 的 hospitalId 參數
        createProjectAndGetId("H001 的專案");
        String admin = TestTokenFactory.systemAdminToken();

        mockMvc.perform(get(BASE).header("api-key", admin))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.items", hasSize(1)));
        mockMvc.perform(get(BASE).header("api-key", admin).param("hospitalId", "H001"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.items", hasSize(1)));
        mockMvc.perform(get(BASE).header("api-key", admin).param("hospitalId", "H002"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.items", hasSize(0)));
        mockMvc.perform(get(BASE).header("api-key", hmToken).param("hospitalId", "H002"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.items", hasSize(1)));
    }

    private String createProjectAndGetId(String name) throws Exception {
        CreateReviewProjectRequest req = new CreateReviewProjectRequest();
        req.setName(name);
        req.setMedicalRecordTypes(Set.of("OUTPATIENT"));
        // D-046: 發布時品質線必填
        req.setQualityThreshold(new java.math.BigDecimal("5"));

        MvcResult result = mockMvc.perform(post(BASE)
                        .header("api-key", hmToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();

        Map<String, Object> body = objectMapper.readValue(
                result.getResponse().getContentAsString(),
                new com.fasterxml.jackson.core.type.TypeReference<Map<String, Object>>() {});
        @SuppressWarnings("unchecked")
        Map<String, Object> data = (Map<String, Object>) body.get("data");
        return (String) data.get("projectId");
    }

    // E-12：契約列舉的每個值都要有 HTTP 測試觀察到
    @Test
    void getProject_reportsActiveThenDeactivatedStatus() throws Exception {
        String projectId = createActiveProject();

        mockMvc.perform(get(BASE + "/" + projectId).header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ACTIVE"));

        mockMvc.perform(post(BASE + "/" + projectId + "/deactivate")
                        .header("api-key", hmToken))
                .andExpect(status().isOk());

        mockMvc.perform(get(BASE + "/" + projectId).header("api-key", hmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("DEACTIVATED"));
    }

    private String createActiveProject() throws Exception {
        String projectId = createProjectAndGetId("Active Project");
        bindScoreSheet(projectId);

        mockMvc.perform(post(BASE + "/" + projectId + "/publish")
                        .header("api-key", hmToken))
                .andExpect(status().isOk());

        mockMvc.perform(post(BASE + "/" + projectId + "/activate")
                        .header("api-key", hmToken))
                .andExpect(status().isOk());

        return projectId;
    }
}
