package com.tzuchi.his.quality.inspection.application.common;

import java.math.BigDecimal;
import java.util.Objects;

/**
 * D-187：評分分布用的一件已結案案件。放在 application.common，因為 reporting 只能依賴 application.common（ARCH-05、D-048）。
 *
 * <ul>
 *   <li>{@code initialScore}：被固定的那份初審提交的分數（RC-SCD-09）。結案的案件一定已固定初審，
 *       固定之後初審分數不能再改（RC-INV-04），所以就是案件上的初審分數。</li>
 *   <li>{@code finalScore}：案件的 finalScore（RC-INV-03）。</li>
 *   <li>{@code fullMarks}：案件所用評分表各題 maxScore × weight 的總和（RC-SCD-07），不四捨五入。</li>
 * </ul>
 */
public final class ScoreDistributionRecord {

    private final String caseId;
    private final BigDecimal initialScore;
    private final BigDecimal finalScore;
    private final BigDecimal fullMarks;

    public ScoreDistributionRecord(String caseId, BigDecimal initialScore, BigDecimal finalScore, BigDecimal fullMarks) {
        this.caseId = Objects.requireNonNull(caseId, "caseId");
        this.initialScore = initialScore;
        this.finalScore = finalScore;
        this.fullMarks = Objects.requireNonNull(fullMarks, "fullMarks");
    }

    public String getCaseId() { return caseId; }
    public BigDecimal getInitialScore() { return initialScore; }
    public BigDecimal getFinalScore() { return finalScore; }
    public BigDecimal getFullMarks() { return fullMarks; }
}
