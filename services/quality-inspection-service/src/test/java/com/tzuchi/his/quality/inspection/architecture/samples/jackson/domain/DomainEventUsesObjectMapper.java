package com.tzuchi.his.quality.inspection.architecture.samples.jackson.domain;

import com.fasterxml.jackson.databind.ObjectMapper;

/**
 * 違規樣本：domain 的事件自己用 ObjectMapper 產生稽核的 detail（D-098 第 7 點）。
 *
 * <p>D-098 之前這是合規對照（那時 domain 不在 ARCH-06 的範圍）。事件現在帶結構化的資料，
 * 序列化是 infrastructure 稽核寫入端的事。
 */
public class DomainEventUsesObjectMapper {
    private final ObjectMapper mapper = new ObjectMapper();

    int size() {
        return mapper.createObjectNode().size();
    }
}