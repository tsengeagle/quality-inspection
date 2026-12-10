package com.tzuchi.his.quality.inspection.domain.common;

/**
 * Thrown when an input value is malformed or out of range (error category invalid_input).
 * Maps to HTTP 400 Bad Request.
 */
public class DomainValidationException extends RuntimeException {

    private final String errorCode;

    public DomainValidationException(String errorCode, String message) {
        super(message);
        this.errorCode = errorCode;
    }

    public String getErrorCode() { return errorCode; }

    /**
     * D-149：文字超過上限時是 VALIDATION_ERROR。以 Unicode 字元計算（不是 bytes），照輸入原樣，不先去掉空白；
     * null 不檢查（有沒有值由各自的規則決定）。
     */
    public static void requireAtMost(String value, int max, String field) {
        if (value != null && value.codePointCount(0, value.length()) > max) {
            throw new DomainValidationException("VALIDATION_ERROR", field + " must be at most " + max + " characters");
        }
    }
}
