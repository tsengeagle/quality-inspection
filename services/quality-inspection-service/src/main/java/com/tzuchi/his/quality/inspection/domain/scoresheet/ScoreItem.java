package com.tzuchi.his.quality.inspection.domain.scoresheet;

import com.tzuchi.his.quality.inspection.domain.common.DomainValidationException;

import java.math.BigDecimal;
import java.util.Objects;

/**
 * A single scorable item within a score sheet section.
 */
public class ScoreItem {

    private String itemId;
    private String code;
    private String title;
    private ScoreType scoreType;
    private BigDecimal maxScore;
    private BigDecimal weight;
    private RequiredRule requiredRule;
    private String conditionExpression;

    protected ScoreItem() {
        // for JPA
    }

    /**
     * 欄位驗證依 D-050 第 4 點（SS-UPD-04、06、07、08）與 D-189（SS-UPD-15：weight 有給時要大於 0），違反時回 VALIDATION_ERROR。
     * 沒有輸入 weight 時為 1（SS-UPD-S3）。requiredRule 不是 CONDITIONAL 時，空白的 conditionExpression 視為沒有值。
     */
    public ScoreItem(String itemId, String code, String title,
                     ScoreType scoreType, BigDecimal maxScore, BigDecimal weight,
                     RequiredRule requiredRule, String conditionExpression) {
        requireText(itemId, "itemId");
        requireText(code, "code");
        requireText(title, "title");
        requireAtMost(code, "code");
        requireAtMost(title, "title");
        requireAtMost(conditionExpression, "conditionExpression");
        requireValue(scoreType, "scoreType");
        requireValue(maxScore, "maxScore");
        requireValue(requiredRule, "requiredRule");
        if (maxScore.compareTo(BigDecimal.ZERO) < 0) {
            throw invalid("maxScore must not be negative");
        }
        if (weight != null && weight.signum() <= 0) {
            throw invalid("weight must be greater than 0");
        }
        boolean hasExpression = conditionExpression != null && !conditionExpression.isBlank();
        if (requiredRule == RequiredRule.CONDITIONAL && !hasExpression) {
            throw invalid("conditionExpression must not be blank when requiredRule is CONDITIONAL");
        }
        if (requiredRule != RequiredRule.CONDITIONAL && hasExpression) {
            throw invalid("conditionExpression is only allowed when requiredRule is CONDITIONAL");
        }
        this.itemId = itemId;
        this.code = code;
        this.title = title;
        this.scoreType = scoreType;
        this.maxScore = maxScore;
        this.weight = weight != null ? weight : BigDecimal.ONE;
        this.requiredRule = requiredRule;
        this.conditionExpression = hasExpression ? conditionExpression : null;
    }

    /**
     * 從原始輸入建立題目（D-089 第 3 點）：scoreType、requiredRule 在 SS-UPD-04 那一步檢查，
     * 沒給回 VALIDATION_ERROR，不是列舉的值回 BAD_REQUEST（SS-UPD-13）。其餘同建構子。
     */
    public static ScoreItem fromInput(String itemId, String code, String title,
                                      String scoreType, BigDecimal maxScore, BigDecimal weight,
                                      String requiredRule, String conditionExpression) {
        requireText(itemId, "itemId");
        requireText(code, "code");
        requireText(title, "title");
        ScoreType type = parse(ScoreType.class, scoreType, "scoreType");
        requireValue(maxScore, "maxScore");
        RequiredRule rule = parse(RequiredRule.class, requiredRule, "requiredRule");
        return new ScoreItem(itemId, code, title, type, maxScore, weight, rule, conditionExpression);
    }

    private static <E extends Enum<E>> E parse(Class<E> type, String value, String field) {
        requireValue(value, field);
        try {
            return Enum.valueOf(type, value);
        } catch (IllegalArgumentException e) {
            throw new DomainValidationException("BAD_REQUEST", "Invalid " + field + ": " + value);
        }
    }

    /**
     * 從已儲存的資料還原，不做新輸入的欄位驗證：舊版允許的資料（例如非 CONDITIONAL 卻有 conditionExpression）
     * 仍要能載入、查詢，並透過更新修正。FOR INFRASTRUCTURE USE ONLY。
     */
    public static ScoreItem reconstitute(String itemId, String code, String title,
                                         ScoreType scoreType, BigDecimal maxScore, BigDecimal weight,
                                         RequiredRule requiredRule, String conditionExpression) {
        ScoreItem item = new ScoreItem();
        item.itemId = itemId;
        item.code = code;
        item.title = title;
        item.scoreType = scoreType;
        item.maxScore = maxScore;
        item.weight = weight != null ? weight : BigDecimal.ONE; // 與先前載入時的行為相同
        item.requiredRule = requiredRule;
        item.conditionExpression = conditionExpression;
        return item;
    }

    static void requireText(String value, String field) {
        if (value == null || value.isBlank()) {
            throw invalid(field + " must not be blank");
        }
    }

    /** D-149：章節標題、題目的代碼、標題、條件式最多 255 字（SS-UPD-14）。 */
    static void requireAtMost(String value, String field) {
        DomainValidationException.requireAtMost(value, 255, field);
    }

    private static void requireValue(Object value, String field) {
        if (value == null) {
            throw invalid(field + " must not be null");
        }
    }

    static DomainValidationException invalid(String message) {
        return new DomainValidationException("VALIDATION_ERROR", message);
    }

    public ScoreItem(String itemId, String code, String title,
                     ScoreType scoreType, BigDecimal maxScore, BigDecimal weight) {
        this(itemId, code, title, scoreType, maxScore, weight,
             RequiredRule.ALWAYS_REQUIRED, null);
    }

    public String getItemId() { return itemId; }
    public String getCode() { return code; }
    public String getTitle() { return title; }
    public ScoreType getScoreType() { return scoreType; }
    public BigDecimal getMaxScore() { return maxScore; }
    public BigDecimal getWeight() { return weight; }
    public RequiredRule getRequiredRule() { return requiredRule; }
    public String getConditionExpression() { return conditionExpression; }
}
