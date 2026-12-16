package com.tzuchi.his.quality.inspection.application.common;

import java.time.Instant;
import java.util.List;

/**
 * D-187：評分分布的查詢埠。只回傳範圍內 {@code status = CLOSED} 的案件（RC-SCD-06），
 * 每一件帶初審分數、最終分數與所用評分表的滿分（RC-SCD-07、RC-SCD-09）。
 *
 * <p>院區由呼叫端決定並且一定要給（RC-SCD-03：只統計操作者院區，沒有跨院區的讀法）。
 * projectId 為 null 表示不限專案（RC-SCD-04）；from、to 都有值時只回傳 from ≤ createdAt &lt; to 的案件，
 * 都是 null 時不依時間篩選（RC-SCD-05）。from、to 只給一個由呼叫端先擋下。
 */
public interface ScoreDistributionQuery {

    List<ScoreDistributionRecord> findClosedCases(String hospitalId, String projectId, Instant from, Instant to);
}
