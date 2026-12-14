package com.tzuchi.his.quality.inspection.acceptance.http;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * HTTP 契約比對器（B-1：觀察）的行為。每一項都對應 docs/harness/13-http-contract-options.md 的一項設計。
 */
class HttpContractEvaluatorTest {

    private static final String COMMON = String.join("\n",
            "spec_version: 1",
            "kind: http-common",
            "envelope:",
            "  success: { success: 'true', data: $data, meta: 'null', error: 'null' }",
            "  error: { success: 'false', data: 'null', meta: 'null', error: { code: text, message: 'text?' } }",
            "status_by_category: { denied: 403, not_found: 404, invalid_input: 400, conflict: 409, rule_violation: 422 }",
            "transport_codes:",
            "  - { code: MISSING_API_KEY, status: 401 }");

    private static final String HTTP = String.join("\n",
            "spec_version: 1",
            "kind: http",
            "endpoints:",
            "  - usecase: ListThings",
            "    method: GET",
            "    path: /things",
            "    success:",
            "      status: 200",
            "      data:",
            "        items:",
            "          - thingId: id",
            "            status: enum ThingStatus",
            "            count: int",
            "            ratio: decimal",
            "            note: text?",
            "  - usecase: GetThingParts",
            "    method: GET",
            "    path: /things/{thingId}/parts",
            "    success:",
            "      status: 200",
            "      data: { thingId: id, parts: [ { partId: id } ] }",
            "  - usecase: GetThing",
            "    method: GET",
            "    path: /things/{thingId}",
            "    success: { status: 200, data: { thingId: id } }");

    private static final String USECASES = String.join("\n",
            "spec_version: 1",
            "kind: usecases",
            "error_codes:",
            "  - { code: THING_NOT_FOUND, category: not_found }",
            "  - { code: THING_LOCKED, category: rule_violation }",
            "usecases:",
            "  - name: ListThings",
            "  - name: GetThingParts",
            "  - name: GetThing");

    private static final String MODEL = String.join("\n",
            "spec_version: 1",
            "kind: aggregate",
            "enums:",
            "  - { name: ThingStatus, values: [DRAFT, PUBLISHED] }");

    private static HttpContract contract() {
        return contract(HTTP, USECASES);
    }

    private static HttpContract contract(String http, String usecases) {
        HttpContract c = HttpContract.parse(COMMON, Map.of("thing", http), Map.of("thing", usecases), Map.of("thing", MODEL));
        return c;
    }

    private static String ok(String data) {
        return "{\"success\":true,\"data\":" + data + ",\"meta\":null,\"error\":null}";
    }

    private static String err(String code) {
        return "{\"success\":false,\"data\":null,\"meta\":null,\"error\":{\"code\":\"" + code + "\",\"message\":\"m\"}}";
    }

    private static final String GOOD_LIST = ok("{\"items\":[{\"thingId\":\"T1\",\"status\":\"DRAFT\",\"count\":3,\"ratio\":0.5,\"note\":null}]}");
    private static final String GOOD_LIST_WITH_NOTE = ok("{\"items\":[{\"thingId\":\"T2\",\"status\":\"PUBLISHED\",\"count\":1,\"ratio\":1,\"note\":\"n\"}]}");
    private static final String GOOD_PARTS = ok("{\"thingId\":\"T1\",\"parts\":[{\"partId\":\"P1\"}]}");
    private static final String GOOD_THING = ok("{\"thingId\":\"T1\"}");

    /** 三個端點都觀察到一次正確的成功回應，陣列也都非空：沒有任何問題。 */
    private static HttpContractEvaluator fullyCovered(HttpContract c) {
        HttpContractEvaluator e = new HttpContractEvaluator(c);
        e.observe(new HttpObservation("GET", "/things", 200, GOOD_LIST));
        e.observe(new HttpObservation("GET", "/things", 200, GOOD_LIST_WITH_NOTE));
        e.observe(new HttpObservation("GET", "/things/T1/parts", 200, GOOD_PARTS));
        e.observe(new HttpObservation("GET", "/things/T1", 200, GOOD_THING));
        return e;
    }

    private static void assertProblem(HttpContractEvaluator e, String fragment) {
        List<String> problems = e.problems();
        assertTrue(problems.stream().anyMatch(p -> p.contains(fragment)),
                "預期有含「" + fragment + "」的問題，實際：" + problems);
    }

    @Test
    void contractLoadsWithoutProblems() {
        assertEquals(List.of(), contract().loadProblems());
        assertEquals(3, contract().endpoints().size());
    }

    @Test
    void fullyCoveredCorrectResponsesHaveNoProblems() {
        assertEquals(List.of(), fullyCovered(contract()).problems());
    }

    // ---------- E-03：回應形狀 ----------

    @Test
    void e03_listReturnedAsBareArrayIsAViolation() {
        HttpContractEvaluator e = fullyCovered(contract());
        e.observe(new HttpObservation("GET", "/things", 200,
                ok("[{\"thingId\":\"T1\",\"status\":\"DRAFT\",\"count\":3,\"ratio\":0.5,\"note\":null}]")));
        assertProblem(e, "GET /things");
        assertProblem(e, "$.data：預期物件，實際是陣列");
    }

    @Test
    void e03_sectionsReturnedAsBareArrayIsAViolation() {
        HttpContractEvaluator e = fullyCovered(contract());
        e.observe(new HttpObservation("GET", "/things/T1/parts", 200, ok("[{\"partId\":\"P1\"}]")));
        assertProblem(e, "GET /things/{thingId}/parts");
        assertProblem(e, "$.data：預期物件，實際是陣列");
    }

    @Test
    void extraFieldIsAViolation() {
        HttpContractEvaluator e = fullyCovered(contract());
        e.observe(new HttpObservation("GET", "/things/T1", 200, ok("{\"thingId\":\"T1\",\"hasExceptionEntry\":false}")));
        assertProblem(e, "$.data：契約沒有的欄位 hasExceptionEntry");
    }

    @Test
    void missingFieldIsAViolation() {
        HttpContractEvaluator e = fullyCovered(contract());
        e.observe(new HttpObservation("GET", "/things/T1", 200, ok("{}")));
        assertProblem(e, "$.data：缺少欄位 thingId");
    }

    @Test
    void nullOnlyAllowedWhenNullable() {
        HttpContractEvaluator e = fullyCovered(contract());
        e.observe(new HttpObservation("GET", "/things/T1", 200, ok("{\"thingId\":null}")));
        assertProblem(e, "$.data.thingId：不可為 null");
    }

    @Test
    void enumValueMustBeDefinedInModel() {
        HttpContractEvaluator e = fullyCovered(contract());
        e.observe(new HttpObservation("GET", "/things", 200,
                ok("{\"items\":[{\"thingId\":\"T1\",\"status\":\"FROZEN\",\"count\":3,\"ratio\":0.5,\"note\":null}]}")));
        assertProblem(e, "$.data.items[0].status：FROZEN 不是 ThingStatus 的值");
    }

    @Test
    void intRejectsFractionDecimalAcceptsInteger() {
        HttpContractEvaluator e = fullyCovered(contract());
        e.observe(new HttpObservation("GET", "/things", 200,
                ok("{\"items\":[{\"thingId\":\"T1\",\"status\":\"DRAFT\",\"count\":1.5,\"ratio\":10,\"note\":null}]}")));
        assertProblem(e, "$.data.items[0].count：預期整數");
        assertTrue(e.problems().stream().noneMatch(p -> p.contains("ratio")), e.problems().toString());
    }

    @Test
    void envelopeIsChecked() {
        HttpContractEvaluator e = fullyCovered(contract());
        e.observe(new HttpObservation("GET", "/things/T1", 200, "{\"thingId\":\"T1\"}"));
        assertProblem(e, "$：缺少欄位 success");
    }

    @Test
    void unexpectedSuccessStatusIsAViolation() {
        HttpContractEvaluator e = fullyCovered(contract());
        e.observe(new HttpObservation("GET", "/things/T1", 201, GOOD_THING));
        assertProblem(e, "成功狀態碼應為 200，實際 201");
    }

    // ---------- 錯誤回應 ----------

    @Test
    void errorStatusMustFollowCategoryOfCode() {
        HttpContractEvaluator e = fullyCovered(contract());
        e.observe(new HttpObservation("GET", "/things/T1", 404, err("THING_NOT_FOUND")));
        e.observe(new HttpObservation("GET", "/things/T1", 400, err("THING_LOCKED")));
        List<String> problems = e.problems();
        assertEquals(1, problems.size(), problems.toString());
        assertProblem(e, "THING_LOCKED 的分類是 rule_violation，狀態碼應為 422，實際 400");
    }

    @Test
    void transportCodeUsesItsOwnStatus() {
        HttpContractEvaluator e = fullyCovered(contract());
        e.observe(new HttpObservation("GET", "/things/T1", 401, err("MISSING_API_KEY")));
        assertEquals(List.of(), e.problems());
    }

    @Test
    void undefinedErrorCodeIsAViolation() {
        HttpContractEvaluator e = fullyCovered(contract());
        e.observe(new HttpObservation("GET", "/things/T1", 500, err("INTERNAL_ERROR")));
        assertProblem(e, "錯誤代碼 INTERNAL_ERROR 沒有定義");
    }

    @Test
    void errorEnvelopeIsChecked() {
        HttpContractEvaluator e = fullyCovered(contract());
        e.observe(new HttpObservation("GET", "/things/T1", 404, "{\"success\":false}"));
        assertProblem(e, "$：缺少欄位 error");
    }

    // ---------- B-1 的配套：涵蓋 ----------

    @Test
    void endpointWithoutObservedSuccessIsAProblem() {
        HttpContractEvaluator e = new HttpContractEvaluator(contract());
        e.observe(new HttpObservation("GET", "/things", 200, GOOD_LIST));
        e.observe(new HttpObservation("GET", "/things/T1/parts", 200, GOOD_PARTS));
        e.observe(new HttpObservation("GET", "/things/T1", 404, err("THING_NOT_FOUND")));
        assertProblem(e, "GET /things/{thingId}：沒有觀察到任何成功回應");
    }

    @Test
    void arrayNeverObservedNonEmptyIsAProblem() {
        HttpContractEvaluator e = new HttpContractEvaluator(contract());
        e.observe(new HttpObservation("GET", "/things", 200, ok("{\"items\":[]}")));
        e.observe(new HttpObservation("GET", "/things/T1/parts", 200, GOOD_PARTS));
        e.observe(new HttpObservation("GET", "/things/T1", 200, GOOD_THING));
        assertProblem(e, "GET /things：陣列 $.data.items 從未觀察到非空");
    }

    // ---------- 路徑對應 ----------

    @Test
    void pathMatchingUsesSegmentsAndIgnoresQueryString() {
        HttpContract c = contract();
        assertEquals("/things/{thingId}/parts", c.match("GET", "/things/T1/parts").get().path());
        assertEquals("/things/{thingId}", c.match("GET", "/things/T1").get().path());
        assertEquals("/things", c.match("GET", "/things?hospitalId=H1").get().path());
        assertTrue(c.match("POST", "/things").isEmpty());
        assertTrue(c.match("GET", "/others").isEmpty());
    }

    @Test
    void responsesToEndpointsOutsideTheContractAreIgnored() {
        HttpContractEvaluator e = fullyCovered(contract());
        e.observe(new HttpObservation("GET", "/others", 200, "[]"));
        assertEquals(List.of(), e.problems());
    }

    // ---------- 契約本身 ----------

    @Test
    void endpointMustBelongToAUseCaseOfItsAggregate() {
        HttpContract c = contract(HTTP.replace("usecase: GetThing\n", "usecase: GetOtherThing\n"), USECASES);
        assertTrue(c.loadProblems().stream().anyMatch(p -> p.contains("GetOtherThing 不在 thing 的 usecases.yaml")),
                c.loadProblems().toString());
    }

    @Test
    void unknownShapeTypeIsALoadProblem() {
        HttpContract c = contract(HTTP.replace("count: int", "count: integer"), USECASES);
        assertTrue(c.loadProblems().stream().anyMatch(p -> p.contains("不認得的型別 integer")),
                c.loadProblems().toString());
    }

    @Test
    void unknownEnumIsALoadProblem() {
        HttpContract c = contract(HTTP.replace("enum ThingStatus", "enum ThingState"), USECASES);
        assertTrue(c.loadProblems().stream().anyMatch(p -> p.contains("ThingState 沒有定義")),
                c.loadProblems().toString());
    }

    // ---------- D-115：別的目錄的列舉寫成「目錄.名稱」 ----------

    private static final String SHARED_MODEL = String.join("\n",
            "spec_version: 1",
            "kind: aggregate",
            "enums:",
            "  - { name: Kind, values: [A, B] }");

    private static HttpContract contractWithShared(String enumRef) {
        Map<String, String> models = new java.util.HashMap<>();
        models.put("thing", MODEL);
        models.put("shared", SHARED_MODEL);
        return HttpContract.parse(COMMON, Map.of("thing", HTTP.replace("enum ThingStatus", enumRef)),
                Map.of("thing", USECASES), models);
    }

    @Test
    void enumFromAnotherDirectoryIsCheckedAgainstThatDirectory() {
        HttpContract c = contractWithShared("enum shared.Kind");
        assertEquals(List.of(), c.loadProblems());
        HttpContractEvaluator good = new HttpContractEvaluator(c);
        good.observe(new HttpObservation("GET", "/things", 200, GOOD_LIST.replace("DRAFT", "A")));
        assertTrue(good.problems().stream().noneMatch(p -> p.contains("status")), good.problems().toString());

        HttpContractEvaluator bad = new HttpContractEvaluator(c);
        bad.observe(new HttpObservation("GET", "/things", 200, GOOD_LIST));
        assertProblem(bad, "$.data.items[0].status：DRAFT 不是 shared.Kind 的值");
    }

    @Test
    void enumFromAnotherDirectoryMayBeNullable() {
        HttpContract c = contractWithShared("enum shared.Kind?");
        assertEquals(List.of(), c.loadProblems());
        HttpContractEvaluator e = new HttpContractEvaluator(c);
        e.observe(new HttpObservation("GET", "/things", 200, GOOD_LIST.replace("\"DRAFT\"", "null")));
        assertTrue(e.problems().stream().noneMatch(p -> p.contains("items[0].status")), e.problems().toString());
    }

    @Test
    void unknownDirectoryOrEnumInAnotherDirectoryIsALoadProblem() {
        assertTrue(contractWithShared("enum shared.Nope").loadProblems().stream()
                .anyMatch(p -> p.contains("列舉 shared.Nope 沒有定義")));
        assertTrue(contractWithShared("enum nowhere.Kind").loadProblems().stream()
                .anyMatch(p -> p.contains("列舉 nowhere.Kind 沒有定義")));
        // 沒有寫目錄時只找同目錄：別的目錄的同名列舉不算
        assertTrue(contractWithShared("enum Kind").loadProblems().stream()
                .anyMatch(p -> p.contains("列舉 Kind 沒有定義")));
        assertTrue(contractWithShared("enum shared.sub.Kind").loadProblems().stream()
                .anyMatch(p -> p.contains("不認得的型別")));
    }

    @Test
    void ownDirectoryMayBeWrittenOut() {
        assertEquals(List.of(), contractWithShared("enum thing.ThingStatus").loadProblems());
    }

    @Test
    void loadReadsEnumsOfDirectoriesWithoutHttpContract(@org.junit.jupiter.api.io.TempDir java.nio.file.Path dir)
            throws java.io.IOException {
        java.nio.file.Files.writeString(dir.resolve("http-common.yaml"), COMMON);
        java.nio.file.Files.createDirectories(dir.resolve("thing"));
        java.nio.file.Files.writeString(dir.resolve("thing/http.yaml"), HTTP.replace("enum ThingStatus", "enum shared.Kind"));
        java.nio.file.Files.writeString(dir.resolve("thing/usecases.yaml"), USECASES);
        java.nio.file.Files.writeString(dir.resolve("thing/model.yaml"), MODEL);
        java.nio.file.Files.createDirectories(dir.resolve("shared"));
        java.nio.file.Files.writeString(dir.resolve("shared/model.yaml"), SHARED_MODEL);
        HttpContract c = HttpContract.load(dir.resolve("http-common.yaml"), dir, dir);
        assertEquals(List.of(), c.loadProblems());
    }

    @Test
    void duplicateEndpointIsALoadProblem() {
        String dup = HTTP + "\n  - usecase: GetThing\n    method: GET\n    path: /things/{id}\n    success: { status: 200, data: { thingId: id } }";
        HttpContract c = contract(dup, USECASES);
        assertTrue(c.loadProblems().stream().anyMatch(p -> p.contains("重複的端點 GET /things/{}")),
                c.loadProblems().toString());
    }

    // ---------- Copilot review（#93）----------

    @Test
    void trailingJsonAfterTheBodyIsAViolation() {
        HttpContractEvaluator e = fullyCovered(contract());
        e.observe(new HttpObservation("GET", "/things/T1", 200, GOOD_THING + "[]"));
        assertProblem(e, "GET /things/{thingId}");
        assertProblem(e, "回應不是單一 JSON 文件");
    }

    @Test
    void invalidShapesAreLoadProblemsAndObservingNeverThrows() {
        String broken = HTTP.replace("      data: { thingId: id, parts: [ { partId: id } ] }", "      data: { thingId: id, parts: [] }")
                .replace("count: int", "count: true");
        HttpContract c = contract(broken, USECASES);
        assertTrue(c.loadProblems().stream().anyMatch(p -> p.contains("陣列的形狀必須剛好一個元素")), c.loadProblems().toString());
        assertTrue(c.loadProblems().stream().anyMatch(p -> p.contains("形狀必須是對應表、清單或字串")), c.loadProblems().toString());
        HttpContractEvaluator e = fullyCovered(c);
        e.observe(new HttpObservation("GET", "/things/T1/parts", 200, GOOD_PARTS));
        assertTrue(e.problems().containsAll(c.loadProblems()), e.problems().toString());
    }

    // ---------- W-7（D-061 草案 Q-4）：可為 null 的欄位兩種值都要觀察到 ----------

    @Test
    void nullableFieldNeverObservedNonNullIsAProblem() {
        HttpContractEvaluator e = new HttpContractEvaluator(contract());
        e.observe(new HttpObservation("GET", "/things", 200, GOOD_LIST));
        e.observe(new HttpObservation("GET", "/things/T1/parts", 200, GOOD_PARTS));
        e.observe(new HttpObservation("GET", "/things/T1", 200, GOOD_THING));
        assertProblem(e, "GET /things：可為 null 的欄位 $.data.items[].note 從未觀察到非 null 的值");
    }

    @Test
    void nullableFieldNeverObservedNullIsAProblem() {
        HttpContractEvaluator e = new HttpContractEvaluator(contract());
        e.observe(new HttpObservation("GET", "/things", 200, GOOD_LIST_WITH_NOTE));
        e.observe(new HttpObservation("GET", "/things/T1/parts", 200, GOOD_PARTS));
        e.observe(new HttpObservation("GET", "/things/T1", 200, GOOD_THING));
        assertProblem(e, "GET /things：可為 null 的欄位 $.data.items[].note 從未觀察到 null");
    }

    @Test
    void coverageProblemsAreSeparateFromObservationProblems() {
        HttpContractEvaluator e = new HttpContractEvaluator(contract());
        e.observe(new HttpObservation("GET", "/things/T1", 200, ok("{}")));
        assertTrue(e.observationProblems().stream().anyMatch(p -> p.contains("缺少欄位 thingId")), e.observationProblems().toString());
        assertTrue(e.observationProblems().stream().noneMatch(p -> p.contains("沒有觀察到任何成功回應")), e.observationProblems().toString());
        assertTrue(e.coverageProblems().stream().anyMatch(p -> p.contains("GET /things：沒有觀察到任何成功回應")), e.coverageProblems().toString());
    }

    // ---------- D-088：對應表的鍵結尾加 ?，欄位的值（物件、陣列或純量）可以是 null ----------

    private static final String NULLABLE_HTTP = String.join("\n",
            "spec_version: 1",
            "kind: http",
            "endpoints:",
            "  - usecase: GetThing",
            "    method: GET",
            "    path: /things/{thingId}",
            "    success:",
            "      status: 200",
            "      data:",
            "        thingId: id",
            "        owner?: { userId: id, name: text }",
            "        tags?: [ text ]");

    private static HttpContract nullableContract() {
        return contract(NULLABLE_HTTP, USECASES);
    }

    @Test
    void nullableKeyAcceptsNullAndCoversBothValues() {
        HttpContract c = nullableContract();
        assertTrue(c.loadProblems().isEmpty(), c.loadProblems().toString());
        HttpContractEvaluator e = new HttpContractEvaluator(c);
        e.observe(new HttpObservation("GET", "/things/T1", 200, ok("{\"thingId\":\"T1\",\"owner\":null,\"tags\":null}")));
        e.observe(new HttpObservation("GET", "/things/T2", 200,
                ok("{\"thingId\":\"T2\",\"owner\":{\"userId\":\"u1\",\"name\":\"n\"},\"tags\":[\"a\"]}")));
        List<String> problems = e.problems().stream().filter(p -> p.startsWith("GET /things/{thingId}")).collect(java.util.stream.Collectors.toList());
        assertTrue(problems.isEmpty(), problems.toString());
    }

    @Test
    void nullableKeyStillChecksTheValueShape() {
        HttpContractEvaluator e = new HttpContractEvaluator(nullableContract());
        e.observe(new HttpObservation("GET", "/things/T1", 200, ok("{\"thingId\":\"T1\",\"owner\":{\"userId\":\"u1\"},\"tags\":null}")));
        assertProblem(e, "$.data.owner：缺少欄位 name");
    }

    @Test
    void nullableKeyIsStillRequiredAndNamedWithoutTheMark() {
        HttpContractEvaluator e = new HttpContractEvaluator(nullableContract());
        e.observe(new HttpObservation("GET", "/things/T1", 200, ok("{\"thingId\":\"T1\",\"tags\":null,\"owner?\":null}")));
        assertProblem(e, "$.data：缺少欄位 owner");
        assertProblem(e, "$.data：契約沒有的欄位 owner?");
    }

    @Test
    void nullableKeyNeverObservedNullOrNonNullIsAProblem() {
        HttpContractEvaluator e = new HttpContractEvaluator(nullableContract());
        e.observe(new HttpObservation("GET", "/things/T1", 200, ok("{\"thingId\":\"T1\",\"owner\":null,\"tags\":[\"a\"]}")));
        assertProblem(e, "可為 null 的欄位 $.data.owner 從未觀察到非 null 的值");
        assertProblem(e, "可為 null 的欄位 $.data.tags 從未觀察到 null");
    }

    @Test
    void nullableKeyWithNullableScalarIsALoadProblem() {
        HttpContract c = contract(NULLABLE_HTTP.replace("tags?: [ text ]", "note?: 'text?'"), USECASES);
        assertTrue(c.loadProblems().stream().anyMatch(p -> p.contains("note：鍵結尾的 ? 不能與 text? 一起用")), c.loadProblems().toString());
    }

    // ---------- D-088：一個端點有幾種形狀（variants），每筆回應剛好符合其中一種 ----------

    private static final String VARIANT_HTTP = String.join("\n",
            "spec_version: 1",
            "kind: http",
            "endpoints:",
            "  - usecase: GetThing",
            "    method: GET",
            "    path: /things/{thingId}",
            "    success:",
            "      status: 200",
            "      variants:",
            "        - name: full",
            "          data: { thingId: id, secret: text, note: 'text?' }",
            "        - name: masked",
            "          data: { thingId: id, maskedFields: [ text ] }");

    private static HttpContract variantContract() {
        return contract(VARIANT_HTTP, USECASES);
    }

    private static List<String> problemsOf(HttpContractEvaluator e, String key) {
        return e.problems().stream().filter(p -> p.startsWith(key)).collect(java.util.stream.Collectors.toList());
    }

    @Test
    void variantsMatchEachResponseToExactlyOneShape() {
        HttpContract c = variantContract();
        assertTrue(c.loadProblems().isEmpty(), c.loadProblems().toString());
        HttpContractEvaluator e = new HttpContractEvaluator(c);
        e.observe(new HttpObservation("GET", "/things/T1", 200, ok("{\"thingId\":\"T1\",\"secret\":\"s\",\"note\":null}")));
        e.observe(new HttpObservation("GET", "/things/T1", 200, ok("{\"thingId\":\"T1\",\"secret\":\"s\",\"note\":\"n\"}")));
        e.observe(new HttpObservation("GET", "/things/T2", 200, ok("{\"thingId\":\"T2\",\"maskedFields\":[\"secret\"]}")));
        assertTrue(problemsOf(e, "GET /things/{thingId}").isEmpty(), e.problems().toString());
    }

    @Test
    void aResponseMatchingNoVariantReportsTheClosestOne() {
        HttpContractEvaluator e = new HttpContractEvaluator(variantContract());
        e.observe(new HttpObservation("GET", "/things/T1", 200, ok("{\"thingId\":\"T1\",\"maskedFields\":[\"secret\"],\"secret\":\"s\"}")));
        assertProblem(e, "不符合任何一種形狀；最接近的是 masked");
        assertProblem(e, "$.data：契約沒有的欄位 secret");
    }

    @Test
    void eachVariantMustBeObservedAndCoveredOnItsOwn() {
        HttpContractEvaluator e = new HttpContractEvaluator(variantContract());
        e.observe(new HttpObservation("GET", "/things/T1", 200, ok("{\"thingId\":\"T1\",\"secret\":\"s\",\"note\":null}")));
        assertProblem(e, "GET /things/{thingId}（masked）：沒有觀察到這種形狀的成功回應");
        assertProblem(e, "GET /things/{thingId}（full）：可為 null 的欄位 $.data.note 從未觀察到非 null 的值");
    }

    // ---------- D-094：過渡中的形狀（transition）不檢查涵蓋，但回應仍要剛好符合一種 ----------

    private static final String TRANSITION_HTTP = VARIANT_HTTP.replace(
            "        - name: masked\n",
            "        - name: masked\n          transition: D-094\n");

    @Test
    void aTransitionVariantIsNotRequiredToBeObservedButIsListed() {
        HttpContract c = contract(TRANSITION_HTTP, USECASES);
        assertTrue(c.loadProblems().isEmpty(), c.loadProblems().toString());
        HttpContractEvaluator e = new HttpContractEvaluator(c);
        e.observe(new HttpObservation("GET", "/things/T1", 200, ok("{\"thingId\":\"T1\",\"secret\":\"s\",\"note\":null}")));
        e.observe(new HttpObservation("GET", "/things/T1", 200, ok("{\"thingId\":\"T1\",\"secret\":\"s\",\"note\":\"n\"}")));
        assertTrue(e.coverageProblems().isEmpty(), e.coverageProblems().toString());
        assertEquals(List.of("GET /things/{thingId}（masked）：D-094 過渡中，涵蓋沒有評估（觀察到 0 次）"), e.transitions());
    }

    @Test
    void aTransitionVariantStillTakesPartInMatching() {
        HttpContractEvaluator e = new HttpContractEvaluator(contract(TRANSITION_HTTP, USECASES));
        e.observe(new HttpObservation("GET", "/things/T2", 200, ok("{\"thingId\":\"T2\",\"maskedFields\":[\"secret\"]}")));
        e.observe(new HttpObservation("GET", "/things/T3", 200, ok("{\"thingId\":\"T3\",\"other\":1}")));
        assertProblem(e, "不符合任何一種形狀");
        assertTrue(e.transitions().get(0).endsWith("（觀察到 1 次）"), e.transitions().toString());
    }

    @Test
    void theNonTransitionVariantsAreStillCovered() {
        HttpContractEvaluator e = new HttpContractEvaluator(contract(TRANSITION_HTTP, USECASES));
        e.observe(new HttpObservation("GET", "/things/T2", 200, ok("{\"thingId\":\"T2\",\"maskedFields\":[\"secret\"]}")));
        assertProblem(e, "GET /things/{thingId}（full）：沒有觀察到這種形狀的成功回應");
    }

    @Test
    void aTransitionMustNameADecision() {
        HttpContract c = contract(TRANSITION_HTTP.replace("transition: D-094", "transition: soon"), USECASES);
        assertTrue(c.loadProblems().stream().anyMatch(p -> p.contains("transition 必須是裁決編號")), c.loadProblems().toString());
        HttpContract extra = contract(TRANSITION_HTTP.replace("transition: D-094", "transition: D-094\n          note: x"), USECASES);
        assertTrue(extra.loadProblems().stream().anyMatch(p -> p.contains("可以另有 transition")), extra.loadProblems().toString());
    }

    // ---------- D-100：幾種形狀只差在陣列的項目時，空的陣列兩種都符合，不算違反 ----------

    private static String listVariants(String full, String meta) {
        return String.join("\n",
                "spec_version: 1",
                "kind: http",
                "endpoints:",
                "  - usecase: GetThing",
                "    method: GET",
                "    path: /things/{thingId}",
                "    success:",
                "      status: 200",
                "      variants:",
                "        - name: full",
                "          data: " + full,
                "        - name: meta",
                "          data: " + meta);
    }

    private static final String LIST_VARIANT_HTTP = listVariants(
            "{ items: [ { id: id, secret: text } ], total: int }",
            "{ items: [ { id: id } ], total: int }");

    @Test
    void anEmptyArrayMatchingSeveralVariantsIsNotAViolationAndCountsForNone() {
        HttpContract c = contract(LIST_VARIANT_HTTP, USECASES);
        assertTrue(c.loadProblems().isEmpty(), c.loadProblems().toString());
        HttpContractEvaluator e = new HttpContractEvaluator(c);
        e.observe(new HttpObservation("GET", "/things/T1", 200, ok("{\"items\":[],\"total\":0}")));
        assertTrue(e.problems().stream().noneMatch(p -> p.contains("同時符合")), e.problems().toString());
        assertProblem(e, "GET /things/{thingId}（full）：沒有觀察到這種形狀的成功回應");
        assertProblem(e, "GET /things/{thingId}（meta）：沒有觀察到這種形狀的成功回應");
    }

    @Test
    void aNonEmptyArrayIsStillMatchedToExactlyOneVariant() {
        HttpContractEvaluator e = new HttpContractEvaluator(contract(LIST_VARIANT_HTTP, USECASES));
        e.observe(new HttpObservation("GET", "/things/T1", 200, ok("{\"items\":[],\"total\":0}")));
        e.observe(new HttpObservation("GET", "/things/T1", 200, ok("{\"items\":[{\"id\":\"a\"}],\"total\":1}")));
        e.observe(new HttpObservation("GET", "/things/T1", 200, ok("{\"items\":[{\"id\":\"a\",\"secret\":\"s\"}],\"total\":1}")));
        assertTrue(problemsOf(e, "GET /things/{thingId}").isEmpty(), e.problems().toString());
        e.observe(new HttpObservation("GET", "/things/T1", 200, ok("{\"items\":[{\"id\":\"a\",\"other\":1}],\"total\":1}")));
        assertProblem(e, "不符合任何一種形狀");
    }

    @Test
    void anEmptyArrayDoesNotExcuseVariantsThatAlsoDifferElsewhere() {
        HttpContractEvaluator e = new HttpContractEvaluator(contract(listVariants(
                "{ items: [ { id: id, secret: text } ], note: text }",
                "{ items: [ { id: id } ], note: 'text?' }"), USECASES));
        e.observe(new HttpObservation("GET", "/things/T1", 200, ok("{\"items\":[],\"note\":\"n\"}")));
        assertProblem(e, "同時符合不只一種形狀（full、meta）");
    }

    @Test
    void anEmptyArrayInsideAnArrayItemIsNotExcused() {
        HttpContractEvaluator e = new HttpContractEvaluator(contract(listVariants(
                "{ groups: [ { items: [ { id: id, secret: text } ] } ] }",
                "{ groups: [ { items: [ { id: id } ] } ] }"), USECASES));
        e.observe(new HttpObservation("GET", "/things/T1", 200, ok("{\"groups\":[{\"items\":[]}]}")));
        assertProblem(e, "同時符合不只一種形狀（full、meta）");
    }

    @Test
    void ambiguousVariantsAreAProblem() {
        HttpContract c = contract(VARIANT_HTTP.replace("{ thingId: id, maskedFields: [ text ] }", "{ thingId: id, secret: text, note: 'text?' }"), USECASES);
        HttpContractEvaluator e = new HttpContractEvaluator(c);
        e.observe(new HttpObservation("GET", "/things/T1", 200, ok("{\"thingId\":\"T1\",\"secret\":\"s\",\"note\":null}")));
        assertProblem(e, "同時符合不只一種形狀（full、masked）");
    }

    @Test
    void variantsNeedAtLeastTwoNamedShapesAndExcludeData() {
        HttpContract one = contract(VARIANT_HTTP.replace(String.join("\n",
                "        - name: masked",
                "          data: { thingId: id, maskedFields: [ text ] }"), ""), USECASES);
        assertTrue(one.loadProblems().stream().anyMatch(p -> p.contains("variants 至少要有兩種形狀")), one.loadProblems().toString());
        HttpContract both = contract(VARIANT_HTTP.replace("      variants:", "      data: { thingId: id }\n      variants:"), USECASES);
        assertTrue(both.loadProblems().stream().anyMatch(p -> p.contains("data 或 variants 其中一個")), both.loadProblems().toString());
    }

    // D-166：沒有被接住的例外的代碼與狀態碼
    @Test
    void unexpectedErrorIsReadFromTheCommonLayer() {
        HttpContract c = HttpContract.parse(COMMON + "\nunexpected_error: { code: INTERNAL_ERROR, status: 500 }\n",
                Map.of("thing", HTTP), Map.of("thing", USECASES), Map.of("thing", MODEL));
        assertEquals(List.of(), c.loadProblems());
        assertEquals(Map.entry("INTERNAL_ERROR", 500), c.unexpectedError().orElseThrow());
        assertTrue(contract(HTTP, USECASES).unexpectedError().isEmpty(), "沒有寫時是 empty");
    }

    @Test
    void unexpectedErrorMustNotAlsoBeATransportCode() {
        HttpContract c = HttpContract.parse(COMMON + "\nunexpected_error: { code: MISSING_API_KEY, status: 500 }\n",
                Map.of("thing", HTTP), Map.of("thing", USECASES), Map.of("thing", MODEL));
        assertTrue(c.loadProblems().stream().anyMatch(p -> p.contains("不可以也列在 transport_codes")), c.loadProblems().toString());
    }

    @Test
    void unexpectedErrorNeedsCodeAndIntegerStatus() {
        HttpContract c = HttpContract.parse(COMMON + "\nunexpected_error: { code: INTERNAL_ERROR, status: '500' }\n",
                Map.of("thing", HTTP), Map.of("thing", USECASES), Map.of("thing", MODEL));
        assertTrue(c.loadProblems().stream().anyMatch(p -> p.contains("unexpected_error 要有 code 與整數 status")), c.loadProblems().toString());
    }

    @Test
    void useCaseSpecsInFormatV2AreReadable() {
        HttpContract c = HttpContract.parse(COMMON, Map.of("thing", HTTP),
                Map.of("thing", USECASES.replace("spec_version: 1", "spec_version: 2")),
                Map.of("thing", MODEL.replace("spec_version: 1", "spec_version: 2")));
        assertTrue(c.loadProblems().isEmpty(), c.loadProblems().toString());
        HttpContract bad = HttpContract.parse(COMMON, Map.of("thing", HTTP.replace("spec_version: 1", "spec_version: 2")),
                Map.of("thing", USECASES), Map.of("thing", MODEL));
        assertTrue(bad.loadProblems().stream().anyMatch(p -> p.contains("thing/http.yaml：spec_version 必須是 1")), bad.loadProblems().toString());
    }

    // ---------- D-101：還沒有建構的新端點，整個端點標 transition，沒有觀察到成功回應不算涵蓋問題 ----------

    private static final String NEW_ENDPOINT_HTTP = HTTP.replace(
            "    success: { status: 200, data: { thingId: id } }",
            "    success: { status: 200, transition: D-101, data: { thingId: id, parts: [ { partId: id } ], note: 'text?' } }");

    @Test
    void anEndpointInTransitionNeedsNoObservationButIsListed() {
        HttpContract c = contract(NEW_ENDPOINT_HTTP, USECASES);
        assertTrue(c.loadProblems().isEmpty(), c.loadProblems().toString());
        HttpContractEvaluator e = new HttpContractEvaluator(c);
        e.observe(new HttpObservation("GET", "/things", 200, GOOD_LIST));
        e.observe(new HttpObservation("GET", "/things", 200, GOOD_LIST_WITH_NOTE));
        e.observe(new HttpObservation("GET", "/things/T1/parts", 200, GOOD_PARTS));
        assertTrue(e.coverageProblems().isEmpty(), e.coverageProblems().toString());
        assertEquals(List.of("GET /things/{thingId}：D-101 過渡中，涵蓋沒有評估（觀察到 0 次）"), e.transitions());
    }

    @Test
    void anEndpointInTransitionIsStillCheckedWhenObserved() {
        HttpContractEvaluator e = new HttpContractEvaluator(contract(NEW_ENDPOINT_HTTP, USECASES));
        e.observe(new HttpObservation("GET", "/things/T1", 200, ok("{\"thingId\":\"T1\",\"parts\":[],\"note\":null,\"extra\":1}")));
        assertProblem(e, "extra");
        e.observe(new HttpObservation("GET", "/things/T1", 200, ok("{\"thingId\":\"T1\",\"parts\":[],\"note\":null}")));
        // 過渡中不評估涵蓋：陣列是空的、note 只觀察到 null，都不列為涵蓋問題
        assertTrue(e.coverageProblems().stream().noneMatch(p -> p.startsWith("GET /things/{thingId}：")), e.coverageProblems().toString());
        assertEquals(List.of("GET /things/{thingId}：D-101 過渡中，涵蓋沒有評估（觀察到 1 次）"), e.transitions());
    }

    @Test
    void anEndpointWithoutTransitionStillNeedsAnObservation() {
        HttpContractEvaluator e = new HttpContractEvaluator(contract());
        e.observe(new HttpObservation("GET", "/things", 200, GOOD_LIST));
        assertTrue(e.coverageProblems().contains("GET /things/{thingId}：沒有觀察到任何成功回應"), e.coverageProblems().toString());
    }

    @Test
    void anEndpointTransitionMustNameADecisionAndCannotBeCombinedWithVariants() {
        HttpContract bad = contract(NEW_ENDPOINT_HTTP.replace("transition: D-101", "transition: soon"), USECASES);
        assertTrue(bad.loadProblems().stream().anyMatch(p -> p.contains("transition 必須是裁決編號")), bad.loadProblems().toString());
        HttpContract both = contract(VARIANT_HTTP.replace("      variants:", "      transition: D-101\n      variants:"), USECASES);
        assertTrue(both.loadProblems().stream().anyMatch(p -> p.contains("有 variants 時 transition 寫在各個形狀上")), both.loadProblems().toString());
    }

    // ---------- D-120：成功回應用到的列舉，每個值都要觀察到 ----------

    private static final String LIST_DRAFT_WITH_NOTE = ok("{\"items\":[{\"thingId\":\"T2\",\"status\":\"DRAFT\",\"count\":1,\"ratio\":1,\"note\":\"n\"}]}");

    /** 其他涵蓋都滿足，只有 ThingStatus 的 PUBLISHED 沒有出現過。 */
    private static HttpContractEvaluator publishedNeverObserved(HttpContract c) {
        HttpContractEvaluator e = new HttpContractEvaluator(c);
        e.observe(new HttpObservation("GET", "/things", 200, GOOD_LIST));
        e.observe(new HttpObservation("GET", "/things", 200, LIST_DRAFT_WITH_NOTE));
        e.observe(new HttpObservation("GET", "/things/T1/parts", 200, GOOD_PARTS));
        e.observe(new HttpObservation("GET", "/things/T1", 200, GOOD_THING));
        return e;
    }

    private static HttpContract contractWithUnobserved(String unobserved) {
        return HttpContract.parse(COMMON, Map.of("thing", HTTP), Map.of("thing", USECASES), Map.of("thing", MODEL), unobserved);
    }

    @Test
    void d120_enumValueNeverObservedIsACoverageProblem() {
        HttpContractEvaluator e = publishedNeverObserved(contract());
        assertEquals(List.of(), e.observationProblems());
        assertEquals(1, e.coverageProblems().size(), e.coverageProblems().toString());
        assertTrue(e.coverageProblems().get(0).contains("列舉 thing.ThingStatus 的值 PUBLISHED 從未在成功回應觀察到"),
                e.coverageProblems().toString());
    }

    @Test
    void d120_valueObservedInAnyFieldOfAnyEndpointCounts() {
        String http = HTTP.replace("    success: { status: 200, data: { thingId: id } }",
                "    success: { status: 200, data: { thingId: id, status: enum ThingStatus } }");
        HttpContractEvaluator e = publishedNeverObserved(contract(http, USECASES));
        e.observe(new HttpObservation("GET", "/things/T1", 200, ok("{\"thingId\":\"T1\",\"status\":\"PUBLISHED\"}")));
        assertEquals(List.of(), e.coverageProblems());
    }

    @Test
    void d120_invalidValueDoesNotCountAsObserved() {
        HttpContractEvaluator e = publishedNeverObserved(contract());
        e.observe(new HttpObservation("GET", "/things", 200, GOOD_LIST.replace("DRAFT", "FROZEN")));
        assertTrue(e.coverageProblems().stream().anyMatch(p -> p.contains("的值 PUBLISHED 從未")), e.coverageProblems().toString());
        assertTrue(e.coverageProblems().stream().noneMatch(p -> p.contains("FROZEN")), e.coverageProblems().toString());
    }

    @Test
    void d120_enumFromAnotherDirectoryIsNamedByThatDirectory() {
        HttpContract c = contractWithShared("enum shared.Kind");
        HttpContractEvaluator e = new HttpContractEvaluator(c);
        e.observe(new HttpObservation("GET", "/things", 200, GOOD_LIST.replace("DRAFT", "A")));
        assertTrue(e.coverageProblems().stream().anyMatch(p -> p.contains("列舉 shared.Kind 的值 B 從未在成功回應觀察到")),
                e.coverageProblems().toString());
        assertTrue(e.coverageProblems().stream().noneMatch(p -> p.contains("的值 A ")), e.coverageProblems().toString());
        // 沒有被任何成功形狀用到的列舉不檢查
        assertTrue(e.coverageProblems().stream().noneMatch(p -> p.contains("ThingStatus")), e.coverageProblems().toString());
    }

    @Test
    void d120_enumUsedOnlyByShapesInTransitionIsNotChecked() {
        String http = HTTP.replace("    success:\n      status: 200\n      data:\n        items:",
                "    success:\n      status: 200\n      transition: D-120\n      data:\n        items:");
        HttpContract c = contract(http, USECASES);
        assertEquals(List.of(), c.loadProblems());
        assertTrue(publishedNeverObserved(c).coverageProblems().stream().noneMatch(p -> p.contains("列舉")),
                publishedNeverObserved(c).coverageProblems().toString());
    }

    @Test
    void d120_listedValueIsNotAProblem() {
        HttpContract c = contractWithUnobserved("# 到不了的值\n\nthing.ThingStatus.PUBLISHED  D-120\n");
        assertEquals(List.of(), c.loadProblems());
        assertEquals(List.of(), publishedNeverObserved(c).problems());
    }

    @Test
    void d120_listedValueThatIsObservedShouldBeRemoved() {
        HttpContract c = contractWithUnobserved("thing.ThingStatus.PUBLISHED D-120\n");
        HttpContractEvaluator e = fullyCovered(c);
        assertEquals(List.of(), e.observationProblems());
        assertEquals(1, e.coverageProblems().size(), e.coverageProblems().toString());
        assertTrue(e.coverageProblems().get(0).contains("thing.ThingStatus.PUBLISHED 已經觀察到，可以刪掉這一行"),
                e.coverageProblems().toString());
    }

    @Test
    void d120_listedValueOfAnEnumThatIsNotCheckedShouldBeRemoved() {
        Map<String, String> models = new java.util.HashMap<>();
        models.put("thing", MODEL);
        models.put("shared", SHARED_MODEL);
        HttpContract c = HttpContract.parse(COMMON, Map.of("thing", HTTP), Map.of("thing", USECASES), models,
                "shared.Kind.B D-120\n");
        assertEquals(List.of(), c.loadProblems());
        HttpContractEvaluator e = fullyCovered(c);
        assertEquals(1, e.coverageProblems().size(), e.coverageProblems().toString());
        assertTrue(e.coverageProblems().get(0).contains("shared.Kind.B：沒有成功回應的形狀用到 shared.Kind，可以刪掉這一行"),
                e.coverageProblems().toString());
    }

    @Test
    void d120_malformedListIsALoadProblem() {
        List<String> p = contractWithUnobserved(String.join("\n",
                "thing.ThingStatus.PUBLISHED",              // 沒有裁決
                "thing.ThingStatus.FROZEN D-120",           // 沒有這個值
                "thing.Nope.X D-120",                       // 沒有這個列舉
                "ThingStatus.DRAFT D-120",                  // 沒有寫目錄
                "thing.ThingStatus.DRAFT D-120",
                "thing.ThingStatus.DRAFT D-120",            // 重複
                "thing.ThingStatus.DRAFT D-120 多的")).loadProblems();
        assertTrue(p.stream().anyMatch(x -> x.contains("第 1 行") && x.contains("格式")), p.toString());
        assertTrue(p.stream().anyMatch(x -> x.contains("第 2 行") && x.contains("thing.ThingStatus 沒有 FROZEN 這個值")), p.toString());
        assertTrue(p.stream().anyMatch(x -> x.contains("第 3 行") && x.contains("沒有 thing.Nope 這個列舉")), p.toString());
        assertTrue(p.stream().anyMatch(x -> x.contains("第 4 行")), p.toString());
        assertTrue(p.stream().noneMatch(x -> x.contains("第 5 行")), p.toString());
        assertTrue(p.stream().anyMatch(x -> x.contains("第 6 行") && x.contains("重複")), p.toString());
        assertTrue(p.stream().anyMatch(x -> x.contains("第 7 行") && x.contains("格式")), p.toString());
    }

    @Test
    void d120_loadReadsTheListNextToTheContract(@org.junit.jupiter.api.io.TempDir java.nio.file.Path dir) throws Exception {
        java.nio.file.Files.createDirectories(dir.resolve("thing"));
        java.nio.file.Files.writeString(dir.resolve("http-common.yaml"), COMMON);
        java.nio.file.Files.writeString(dir.resolve("thing/http.yaml"), HTTP);
        java.nio.file.Files.writeString(dir.resolve("thing/usecases.yaml"), USECASES);
        java.nio.file.Files.writeString(dir.resolve("thing/model.yaml"), MODEL);
        HttpContract without = HttpContract.load(dir.resolve("http-common.yaml"), dir, dir);
        assertEquals(1, publishedNeverObserved(without).coverageProblems().size());

        java.nio.file.Files.writeString(dir.resolve("enum-values-unobserved.txt"), "thing.ThingStatus.PUBLISHED D-120\n");
        HttpContract with = HttpContract.load(dir.resolve("http-common.yaml"), dir, dir);
        assertEquals(List.of(), with.loadProblems());
        assertEquals(List.of(), publishedNeverObserved(with).problems());
    }

    // ---- D-124：時間的型別 ----

    private static final String HTTP_WITH_TIMES = HTTP.replace(
            "    success: { status: 200, data: { thingId: id } }",
            "    success: { status: 200, data: { thingId: id, madeAt: datetime, doneAt: 'datetime?', note: text } }");

    private static String thingAt(String madeAt, String doneAt, String note) {
        return ok("{\"thingId\":\"T1\",\"madeAt\":" + madeAt + ",\"doneAt\":" + doneAt + ",\"note\":" + note + "}");
    }

    private static HttpContractEvaluator observedThing(String madeAt, String doneAt, String note) {
        HttpContract c = contract(HTTP_WITH_TIMES, USECASES);
        assertEquals(List.of(), c.loadProblems());
        HttpContractEvaluator e = new HttpContractEvaluator(c);
        e.observe(new HttpObservation("GET", "/things/T1", 200, thingAt(madeAt, doneAt, note)));
        return e;
    }

    @ParameterizedTest
    @ValueSource(strings = {"2026-11-19T11:00:00Z", "2026-11-19T19:00:00+08:00", "2026-11-19T11:00:00.123456Z",
            "2026-11-19T11:00Z", "2026-11-19T06:00:00-05:00"})
    void d124_datetimeAcceptsIso8601WithZone(String value) {
        HttpContractEvaluator e = observedThing("\"" + value + "\"", "\"" + value + "\"", "\"n\"");
        assertEquals(List.of(), e.observationProblems());
    }

    @ParameterizedTest
    @ValueSource(strings = {"\"2026-11-19T11:00:00\"", "\"2026-11-19T11:00\"", "\"2026-11-19\"", "\"2026-11-19 11:00:00Z\"",
            "\"2026-13-45T11:00:00Z\"", "\"2026-11-19T25:00:00Z\"", "\"2026-11-19T11:00:00+0800\"", "\"yesterday\"", "\"\"",
            "1795086000", "1795086000.5", "true", "[2026,11,19,11,0]"})
    void d124_datetimeRejectsEverythingElse(String json) {
        HttpContractEvaluator e = observedThing(json, "null", "\"n\"");
        assertTrue(e.observationProblems().stream().anyMatch(p -> p.contains("$.data.madeAt：預期帶時區的時間")), e.observationProblems().toString());
    }

    @Test
    void d124_datetimeFollowsTheSameNullRulesAsOtherScalars() {
        HttpContractEvaluator e = observedThing("null", "null", "\"n\"");
        assertTrue(e.observationProblems().stream().anyMatch(p -> p.contains("$.data.madeAt：不可為 null")), e.observationProblems().toString());
        assertTrue(e.observationProblems().stream().noneMatch(p -> p.contains("doneAt")), e.observationProblems().toString());
        // 可為 null 的時間與別的欄位一樣：null 與非 null 都要觀察到
        assertTrue(e.coverageProblems().stream().anyMatch(p -> p.contains("doneAt")), e.coverageProblems().toString());
        e.observe(new HttpObservation("GET", "/things/T1", 200,
                thingAt("\"2026-11-19T11:00:00Z\"", "\"2026-11-19T12:00:00Z\"", "\"n\"")));
        assertTrue(e.coverageProblems().stream().noneMatch(p -> p.contains("doneAt")), e.coverageProblems().toString());
    }

    @ParameterizedTest
    @ValueSource(strings = {"2026-11-19T11:00:00Z", "2026-11-19T11:00:00", "2026-11-19T11:00", "2026-11-19T19:00:00+08:00"})
    void d124_textOrIdThatLooksLikeATimeMustBeDeclaredDatetime(String value) {
        HttpContractEvaluator e = observedThing("\"2026-11-19T11:00:00Z\"", "null", "\"" + value + "\"");
        assertTrue(e.observationProblems().stream().anyMatch(p -> p.contains("$.data.note：看起來是時間")
                && p.contains("datetime")), e.observationProblems().toString());
        HttpContractEvaluator id = new HttpContractEvaluator(contract(HTTP_WITH_TIMES, USECASES));
        id.observe(new HttpObservation("GET", "/things/" + value, 200,
                thingAt("\"2026-11-19T11:00:00Z\"", "null", "\"n\"").replace("\"T1\"", "\"" + value + "\"")));
        assertTrue(id.observationProblems().stream().anyMatch(p -> p.contains("$.data.thingId：看起來是時間")), id.observationProblems().toString());
    }

    @ParameterizedTest
    @ValueSource(strings = {"於 2026-11-19T11:00:00 完成", "2026-11-19", "11:00:00", "T1"})
    void d124_textThatOnlyMentionsATimeIsStillText(String value) {
        HttpContractEvaluator e = observedThing("\"2026-11-19T11:00:00Z\"", "null", "\"" + value + "\"");
        assertEquals(List.of(), e.observationProblems());
    }
}
