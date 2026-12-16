package com.tzuchi.his.quality.inspection.reporting;

import com.tzuchi.his.quality.inspection.application.common.ActorContext;
import com.tzuchi.his.quality.inspection.application.common.DomainRole;
import com.tzuchi.his.quality.inspection.application.common.ScoreDistributionQuery;
import com.tzuchi.his.quality.inspection.application.common.ScoreDistributionRecord;
import com.tzuchi.his.quality.inspection.domain.common.DomainValidationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * 評分分布（specs/review-case 的 GetScoreDistribution，D-187）。
 *
 * <p>只讀取：不寫入初審讀取者紀錄、不遞增案件版本、不發事件（RC-SCD-12），所以是 {@code readOnly} 的交易。
 * 不遮罩：分布只含已結案的案件、只輸出區間與件數，是 D-055 第 6 點的例外（RC-SCD-11、D-187 第 6 點），
 * 範圍只限這支查詢。
 */
@Service
@Transactional(readOnly = true)
public class GetScoreDistributionUseCase {

    static final int BUCKET_COUNT = 10;
    static final int BUCKET_WIDTH = 10;
    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

    private final ScoreDistributionQuery query;

    public GetScoreDistributionUseCase(ScoreDistributionQuery query) {
        this.query = query;
    }

    /**
     * 檢查的順序：角色（RC-G-01）→ from、to（RC-SCD-01、RC-SCD-02）。
     * SYSTEM_ADMIN 不能執行（D-187 第 5 點），所以沒有院區的輸入：一律是操作者的院區（RC-SCD-03）。
     */
    public ScoreDistribution execute(ActorContext actor, String projectId, Instant from, Instant to) {
        actor.requireAnyRole(DomainRole.HOSPITAL_MANAGER, DomainRole.AUDITOR);
        if ((from == null) != (to == null)) {
            throw new DomainValidationException("BAD_REQUEST", "from and to must be given together");
        }
        if (from != null && !from.isBefore(to)) {
            throw new DomainValidationException("BAD_REQUEST", "from must be earlier than to");
        }
        // RC-SCD-03：不用 readScopeHospitalId，同時有 SYSTEM_ADMIN 角色的操作者也只看自己的院區
        String hospitalId = actor.requireHospitalId();

        List<ScoreDistributionRecord> closed = query.findClosedCases(hospitalId, projectId, from, to);
        long[] initial = new long[BUCKET_COUNT];
        long[] fin = new long[BUCKET_COUNT];
        long excluded = 0;
        for (ScoreDistributionRecord r : closed) {
            // RC-SCD-10：滿分是 0 的評分表，案件不計入兩組分布
            if (r.getFullMarks().signum() == 0) {
                excluded++;
                continue;
            }
            // RC-SCD-09：計入的案件在兩組各算一次
            initial[bucketOf(percentage(r.getInitialScore(), r.getFullMarks(), r.getCaseId()))]++;
            fin[bucketOf(percentage(r.getFinalScore(), r.getFullMarks(), r.getCaseId()))]++;
        }
        return new ScoreDistribution(closed.size(), excluded, buckets(initial), buckets(fin));
    }

    /** RC-SCD-07：百分制的分數 = 分數 ÷ 滿分 × 100，四捨五入到兩位小數（HALF_UP）。先乘再除，只在最後捨入一次。 */
    static BigDecimal percentage(BigDecimal score, BigDecimal fullMarks, String caseId) {
        if (score == null) {
            // 結案的案件一定有初審分數與最終分數（RC-INV-03）；沒有就是資料不一致，不默默略過
            throw new IllegalStateException("Closed case has no score: " + caseId);
        }
        return score.multiply(HUNDRED).divide(fullMarks, 2, RoundingMode.HALF_UP);
    }

    /**
     * RC-SCD-08：lowerBound（含）到 upperBound（不含），100 算在最後一個區間。
     *
     * <p>百分制不在 0～100 的情形只會來自負權重的評分表，D-187 第 11 點不定義它放哪一組（題目清單第 32 題）。
     * 這裡把它夾到最前或最後一個區間，避免整支查詢失敗；第 32 題裁決之後照裁決改。
     */
    static int bucketOf(BigDecimal percentage) {
        int index = percentage.divideToIntegralValue(BigDecimal.valueOf(BUCKET_WIDTH)).intValue();
        return Math.max(0, Math.min(BUCKET_COUNT - 1, index));
    }

    private static List<ScoreBucket> buckets(long[] counts) {
        List<ScoreBucket> out = new ArrayList<>(BUCKET_COUNT);
        for (int i = 0; i < BUCKET_COUNT; i++) {
            out.add(new ScoreBucket(i * BUCKET_WIDTH, (i + 1) * BUCKET_WIDTH, counts[i]));
        }
        return out;
    }
}
