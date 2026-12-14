package com.tzuchi.his.quality.inspection.interfaces.rest;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.TextNode;
import com.tzuchi.his.quality.inspection.QualityInspectionApplication;
import com.tzuchi.his.quality.inspection.acceptance.http.HttpContract;
import com.tzuchi.his.quality.inspection.application.audit.GetCaseLifecycleUseCase;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.QueryTimeoutException;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.yaml.snakeyaml.Yaml;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;

/**
 * D-166（草稿 109）：沒有被接住的例外與框架自己產生的錯誤，回應是回應外殼。
 * 用真的伺服器（隨機埠）：不存在的路徑與一部分框架錯誤要經過 Spring 的錯誤轉送，MockMvc 看不到。
 * 代碼與狀態碼從 specs/http-common.yaml 讀（unexpected_error、transport_codes），不寫死。
 */
@SpringBootTest(classes = QualityInspectionApplication.class, webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class UnexpectedErrorEnvelopeHttpTest {

    private static final Path SPECS = Paths.get(System.getProperty("acceptance.specs.dir", "../../specs")).toAbsolutePath().normalize();
    private static final HttpContract CONTRACT = HttpContract.load(SPECS.resolve("http-common.yaml"), SPECS, SPECS);
    private static final String SECRET = "secret-detail-ORA-12899";
    private static final ObjectMapper JSON = new ObjectMapper();

    @Autowired private TestRestTemplate rest;
    @MockBean private GetCaseLifecycleUseCase lifecycle;

    static Stream<Arguments> unexpected() {
        return Stream.of(
                Arguments.of("RuntimeException", new RuntimeException(SECRET)),
                Arguments.of("NullPointerException", new NullPointerException(SECRET)),
                Arguments.of("DataIntegrityViolationException", new DataIntegrityViolationException(SECRET)),
                Arguments.of("QueryTimeoutException", new QueryTimeoutException(SECRET)),
                Arguments.of("IllegalStateException", new IllegalStateException(SECRET)),
                Arguments.of("IllegalArgumentException", new IllegalArgumentException(SECRET)));
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("unexpected")
    void anUnhandledExceptionIsTheUnexpectedErrorInTheEnvelope(String name, RuntimeException thrown) throws Exception {
        doThrow(thrown).when(lifecycle).execute(any(), any());
        Map.Entry<String, Integer> expected = CONTRACT.unexpectedError().orElseThrow();

        ResponseEntity<String> response = send(HttpMethod.GET, "/review-cases/c1/lifecycle", null, null);

        assertThat(response.getStatusCodeValue()).isEqualTo(expected.getValue());
        assertEnvelope(response, expected.getKey());
        assertThat(response.getBody()).doesNotContain(SECRET).doesNotContain(thrown.getClass().getSimpleName());
    }

    @Test
    void anUnknownPathIsNotFoundInTheEnvelope() throws Exception {
        assertTransport(send(HttpMethod.GET, "/no-such-resource", null, null), "NOT_FOUND");
    }

    @Test
    void aMethodThePathDoesNotAcceptIsMethodNotAllowedInTheEnvelope() throws Exception {
        assertTransport(send(HttpMethod.DELETE, "/review-cases/c1/lifecycle", null, null), "METHOD_NOT_ALLOWED");
    }

    @Test
    void aContentTypeTheEndpointDoesNotAcceptIsUnsupportedMediaTypeInTheEnvelope() throws Exception {
        assertTransport(send(HttpMethod.POST, "/review-projects", "text/plain", "x"), "UNSUPPORTED_MEDIA_TYPE");
    }

    private void assertTransport(ResponseEntity<String> response, String code) throws Exception {
        Integer status = transportCodes().get(code);
        assertThat(status).as("http-common.yaml 的 transport_codes 有 " + code).isNotNull();
        assertThat(response.getStatusCodeValue()).isEqualTo(status);
        assertEnvelope(response, code);
    }

    /** http-common.yaml 的 transport_codes：代碼 → 狀態碼。 */
    @SuppressWarnings("unchecked")
    private static Map<String, Integer> transportCodes() throws Exception {
        Map<String, Object> common = new Yaml().load(Files.readString(SPECS.resolve("http-common.yaml")));
        Map<String, Integer> codes = new HashMap<>();
        for (Map<String, Object> item : (List<Map<String, Object>>) common.get("transport_codes")) {
            codes.put((String) item.get("code"), (Integer) item.get("status"));
        }
        return codes;
    }

    private static void assertEnvelope(ResponseEntity<String> response, String code) throws Exception {
        JsonNode body = JSON.readTree(response.getBody());
        assertThat(body.path("success").asBoolean(true)).as(response.getBody()).isFalse();
        assertThat(body.path("data").isNull()).as(response.getBody()).isTrue();
        assertThat(body.path("error").path("code").asText()).as(response.getBody()).isEqualTo(code);
        assertThat(body.path("error").path("message").asText()).as(response.getBody()).isNotBlank();
    }

    private ResponseEntity<String> send(HttpMethod method, String path, String contentType, String body) {
        HttpHeaders headers = new HttpHeaders();
        headers.set("api-key", apiKey());
        if (contentType != null) {
            headers.set(HttpHeaders.CONTENT_TYPE, contentType);
        }
        return rest.exchange(path, method, new HttpEntity<>(body, headers), String.class);
    }

    /** 與閘道發的 JWT 同一個結構（見 acceptance 的 SpringHttpInvoker）：不驗簽，只讀 tz-user。 */
    private static String apiKey() {
        String tzUser = "{\"user\":{\"user_id\":\"u-m1\",\"user_name\":\"u-m1\",\"user_role\":"
                + "[{\"role_name\":\"HOSPITAL_MANAGER\",\"enabled\":true}],\"hospital_id\":\"H-01\"}}";
        String payload = "{\"iss\":\"api-gateway\",\"tz-user\":" + TextNode.valueOf(tzUser) + "}";
        return base64("{\"alg\":\"RS512\",\"typ\":\"JWT\"}") + "." + base64(payload) + ".test";
    }

    private static String base64(String s) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(s.getBytes(StandardCharsets.UTF_8));
    }
}
