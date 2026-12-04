package com.tzuchi.his.quality.inspection.infrastructure.audit;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.util.Map;

/**
 * 事件的 detail 寫進稽核表之前變成 JSON 字串的地方（D-098 第 1、5 點）。
 *
 * <p>用專屬的、設定固定的 ObjectMapper，不用 Spring 容器裡共用的那一個：稽核的格式不受 HTTP 輸出設定的影響。
 * 鍵照 Map 的順序寫出；BigDecimal 照它自己的寫法（10.00 仍是 10.00）；null 寫成 JSON 的 null。
 */
public final class AuditDetailJson {

    private static final ObjectMapper MAPPER = new ObjectMapper();

    private AuditDetailJson() {}

    /** @return JSON 字串；detail 是 null 時回傳 null（稽核表的欄位留空） */
    public static String write(Map<String, Object> detail) {
        if (detail == null) {
            return null;
        }
        try {
            return MAPPER.writeValueAsString(detail);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Cannot serialize audit detail", e);
        }
    }
}