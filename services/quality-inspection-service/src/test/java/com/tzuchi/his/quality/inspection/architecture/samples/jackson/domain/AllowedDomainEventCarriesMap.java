package com.tzuchi.his.quality.inspection.architecture.samples.jackson.domain;

import java.util.LinkedHashMap;
import java.util.Map;

/** 合規對照：domain 的事件帶結構化的資料（D-098 第 2 點），不碰 Jackson。 */
public class AllowedDomainEventCarriesMap {
    Map<String, Object> detail() {
        Map<String, Object> detail = new LinkedHashMap<>();
        detail.put("submissionId", "s1");
        return detail;
    }
}