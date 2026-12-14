package com.tzuchi.his.quality.inspection.interfaces.rest;

import com.fasterxml.jackson.databind.exc.InvalidFormatException;
import com.tzuchi.his.quality.inspection.interfaces.rest.dto.ApiResponse;
import org.junit.jupiter.api.Test;
import org.springframework.core.MethodParameter;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.mock.http.MockHttpInputMessage;
import org.springframework.validation.BeanPropertyBindingResult;
import org.springframework.web.bind.MethodArgumentNotValidException;

import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * 錯誤回應的外殼（api-spec §4）：欄位驗證失敗、沒有預期到的例外、讀不成時間的請求本文。
 * 2026-12-12 的變異測試：這幾條路徑沒有任何測試執行過。
 */
class GlobalExceptionHandlerErrorEnvelopeTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void fieldValidationFailureIs400ValidationErrorNamingEachField() throws Exception {
        BeanPropertyBindingResult binding = new BeanPropertyBindingResult(new Object(), "request");
        binding.addError(new org.springframework.validation.FieldError("request", "comment", "must not be blank"));
        binding.addError(new org.springframework.validation.FieldError("request", "answers", "must not be null"));
        MethodParameter parameter = new MethodParameter(Object.class.getMethod("equals", Object.class), 0);

        ResponseEntity<ApiResponse<Void>> response =
                handler.handleValidation(new MethodArgumentNotValidException(parameter, binding));

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getBody().isSuccess()).isFalse();
        assertThat(response.getBody().getError().getCode()).isEqualTo("VALIDATION_ERROR");
        assertThat(response.getBody().getError().getMessage())
                .isEqualTo("comment must not be blank; answers must not be null");
    }

    @Test
    void unexpectedIllegalArgumentIs500InternalErrorWithoutTheCause() throws Exception {
        ResponseEntity<ApiResponse<Void>> response =
                handler.handleUnexpected(new IllegalArgumentException("secret detail"));   // D-166：併進兜底

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR);
        assertThat(response.getBody().isSuccess()).isFalse();
        assertThat(response.getBody().getError().getCode()).isEqualTo("INTERNAL_ERROR");
        assertThat(response.getBody().getError().getMessage()).doesNotContain("secret detail");
    }

    @Test
    void unexpectedIllegalStateIs500InternalErrorWithoutTheCause() throws Exception {
        ResponseEntity<ApiResponse<Void>> response =
                handler.handleUnexpected(new IllegalStateException("secret detail"));   // D-166：併進兜底

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR);
        assertThat(response.getBody().isSuccess()).isFalse();
        assertThat(response.getBody().getError().getCode()).isEqualTo("INTERNAL_ERROR");
        assertThat(response.getBody().getError().getMessage()).doesNotContain("secret detail");
    }

    /** 本文整個就是一個時間（沒有欄位路徑）時，訊息用 value 當欄位名稱。 */
    @Test
    void unreadableTimeWithoutAFieldPathIs400ValidationErrorNamingValue() {
        InvalidFormatException cause = InvalidFormatException.from(null, "not a time", "2026-01-01T00:00:00", Instant.class);

        ResponseEntity<ApiResponse<Void>> response = handler.handleUnreadable(
                new HttpMessageNotReadableException("unreadable", cause, new MockHttpInputMessage(new byte[0])));

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getBody().getError().getCode()).isEqualTo("VALIDATION_ERROR");
        assertThat(response.getBody().getError().getMessage()).startsWith("value must be");
    }
}
