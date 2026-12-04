package com.tzuchi.his.quality.inspection.application.reviewcase.query;

import com.tzuchi.his.quality.inspection.domain.scoresheet.ScoreItem;
import com.tzuchi.his.quality.inspection.domain.scoresheet.ScoreSheetSection;

import java.math.BigDecimal;
import java.util.List;
import java.util.stream.Collectors;

/**
 * GetReviewCaseScoreSheet 的輸出（specs/review-case/usecases.yaml，D-101 第 6 點）：
 * 案件的評分表版本與那份評分表的章節、題目。欄位與 score-sheet 的章節查詢相同（D-101 第 3 點）。
 */
public class ReviewCaseScoreSheetView {

    private final String caseId;
    private final String scoreSheetVersionId;
    private final List<Section> sections;

    public ReviewCaseScoreSheetView(String caseId, String scoreSheetVersionId, List<ScoreSheetSection> sections) {
        this.caseId = caseId;
        this.scoreSheetVersionId = scoreSheetVersionId;
        this.sections = sections.stream().map(Section::new).collect(Collectors.toUnmodifiableList());
    }

    public String getCaseId() { return caseId; }
    public String getScoreSheetVersionId() { return scoreSheetVersionId; }
    public List<Section> getSections() { return sections; }

    public static class Section {
        private final String sectionId;
        private final String title;
        private final List<Item> items;

        Section(ScoreSheetSection section) {
            this.sectionId = section.getSectionId();
            this.title = section.getTitle();
            this.items = section.getItems().stream().map(Item::new).collect(Collectors.toUnmodifiableList());
        }

        public String getSectionId() { return sectionId; }
        public String getTitle() { return title; }
        public List<Item> getItems() { return items; }
    }

    public static class Item {
        private final String itemId;
        private final String code;
        private final String title;
        private final String scoreType;
        private final BigDecimal maxScore;
        private final BigDecimal weight;
        private final String requiredRule;
        private final String conditionExpression;

        Item(ScoreItem item) {
            this.itemId = item.getItemId();
            this.code = item.getCode();
            this.title = item.getTitle();
            this.scoreType = item.getScoreType().name();
            this.maxScore = item.getMaxScore();
            this.weight = item.getWeight();
            this.requiredRule = item.getRequiredRule().name();
            this.conditionExpression = item.getConditionExpression();
        }

        public String getItemId() { return itemId; }
        public String getCode() { return code; }
        public String getTitle() { return title; }
        public String getScoreType() { return scoreType; }
        public BigDecimal getMaxScore() { return maxScore; }
        public BigDecimal getWeight() { return weight; }
        public String getRequiredRule() { return requiredRule; }
        public String getConditionExpression() { return conditionExpression; }
    }
}