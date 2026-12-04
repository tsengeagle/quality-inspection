package com.tzuchi.his.quality.inspection.architecture.samples.jackson.infrastructure;

import com.fasterxml.jackson.databind.ObjectMapper;

/** 合規對照：這條規則不管 infrastructure。稽核的寫入端在這一層把事件的 detail 變成字串（D-098 第 5 點）。 */
public class AllowedAuditWriterUsesObjectMapper {
    private final ObjectMapper mapper = new ObjectMapper();

    int size() {
        return mapper.createObjectNode().size();
    }
}