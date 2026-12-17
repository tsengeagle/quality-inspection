package com.tzuchi.his.quality.inspection.reporting;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;

/** RC-SCD-07、RC-SCD-08：百分制的捨入與區間的邊界（範例只有 25、50、100 三個點）。 */
class GetScoreDistributionUseCaseTest {

    @ParameterizedTest(name = "{0} / {1} -> {2}%")
    @CsvSource({
            "5, 20, 25.00",
            "10.00, 20, 50.00",
            "20, 20, 100.00",
            "1, 3, 33.33",
            "2, 3, 66.67",
            // 先捨入再分組：99.995 捨入成 100.00
            "19.999, 20, 100.00",
            "0, 20, 0.00",
    })
    void percentageIsRoundedHalfUpToTwoDecimals(String score, String fullMarks, String expected) {
        assertThat(GetScoreDistributionUseCase.percentage(new BigDecimal(score), new BigDecimal(fullMarks), "c"))
                .isEqualByComparingTo(expected);
    }

    @ParameterizedTest(name = "{0}% -> bucket {1}")
    @CsvSource({
            "0.00, 0",
            "9.99, 0",
            "10.00, 1",
            "49.99, 4",
            "50.00, 5",
            "89.99, 8",
            "90.00, 9",
            "99.99, 9",
            "100.00, 9",
    })
    void bucketBoundariesAreLeftInclusiveAndHundredIsInTheLastBucket(String percentage, int bucket) {
        assertThat(GetScoreDistributionUseCase.bucketOf(new BigDecimal(percentage))).isEqualTo(bucket);
    }

    // RC-SCD-13（D-189 第 4 點）：只會來自 D-189 之前存下、有負權重的評分表
    @ParameterizedTest(name = "{0}% -> bucket {1}")
    @CsvSource({
            "-0.01, 0",
            "-5.00, 0",
            "-150.00, 0",
            "100.01, 9",
            "150.00, 9",
            "1000.00, 9",
    })
    void percentagesOutsideZeroToHundredGoToTheFirstOrTheLastBucket(String percentage, int bucket) {
        assertThat(GetScoreDistributionUseCase.bucketOf(new BigDecimal(percentage))).isEqualTo(bucket);
    }
}
