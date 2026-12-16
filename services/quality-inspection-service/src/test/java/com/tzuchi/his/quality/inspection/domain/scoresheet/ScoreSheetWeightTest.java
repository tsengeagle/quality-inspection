package com.tzuchi.his.quality.inspection.domain.scoresheet;

import com.tzuchi.his.quality.inspection.domain.common.DomainRuleViolationException;
import com.tzuchi.his.quality.inspection.domain.common.DomainValidationException;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * D-189：評分題目的權重要大於 0（SS-INV-08）。
 *
 * <p>SS-PUB-04 用 use case 做不出來：規則生效之後，新增或修改題目都會被 SS-UPD-15 擋下。
 * 這裡用從儲存的資料還原的草稿（{@code reconstitute} 不做輸入驗證）模擬規則生效之前存下的資料。
 */
class ScoreSheetWeightTest {

    @ParameterizedTest(name = "weight {0}")
    @ValueSource(strings = {"0", "-0.5"})
    void publishingRejectsADraftSavedWithANonPositiveWeight(String weight) {
        ScoreItem legacy = ScoreItem.reconstitute("I1", "record-complete", "病歷完整性", ScoreType.RANGE,
                new BigDecimal("20"), new BigDecimal(weight), RequiredRule.ALWAYS_REQUIRED, null);
        ScoreSheetDefinition draft = ScoreSheetDefinition.reconstitute("SS-1", "P-1", ScoreSheetStatus.DRAFT, 1,
                List.of(ScoreSheetSection.reconstitute("S1", "完整性", List.of(legacy))));

        DomainRuleViolationException e = assertThrows(DomainRuleViolationException.class, draft::publishVersion);
        assertEquals("SCORE_SHEET_NOT_PUBLISHABLE", e.getErrorCode());
        assertEquals(ScoreSheetStatus.DRAFT, draft.getStatus());
    }

    @Test
    void loadingADraftSavedWithANonPositiveWeightStillWorks() {
        // D-189 第 4 點：從資料庫載入時不檢查權重，既有的資料仍要能載入與查詢
        ScoreItem legacy = ScoreItem.reconstitute("I1", "record-complete", "病歷完整性", ScoreType.RANGE,
                new BigDecimal("20"), new BigDecimal("-1"), RequiredRule.ALWAYS_REQUIRED, null);
        assertEquals(0, legacy.getWeight().compareTo(new BigDecimal("-1")));
    }

    @ParameterizedTest(name = "weight {0}")
    @ValueSource(strings = {"0", "-0.0001", "-1"})
    void aNewItemRejectsANonPositiveWeight(String weight) {
        DomainValidationException e = assertThrows(DomainValidationException.class, () -> new ScoreItem(
                "I1", "record-complete", "病歷完整性", ScoreType.RANGE,
                new BigDecimal("20"), new BigDecimal(weight), RequiredRule.ALWAYS_REQUIRED, null));
        assertEquals("VALIDATION_ERROR", e.getErrorCode());
    }
}
