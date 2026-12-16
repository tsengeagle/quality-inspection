package com.tzuchi.his.quality.inspection.reporting;

import java.util.List;

/** D-187：評分分布（specs/review-case 的 GetScoreDistribution 的輸出）。只有件數與區間，沒有逐案的資料（D-187 第 6 點）。 */
public class ScoreDistribution {

    private final long closedCases;
    private final long excludedCases;
    private final List<ScoreBucket> initialScoreBuckets;
    private final List<ScoreBucket> finalScoreBuckets;

    public ScoreDistribution(long closedCases, long excludedCases,
                             List<ScoreBucket> initialScoreBuckets, List<ScoreBucket> finalScoreBuckets) {
        this.closedCases = closedCases;
        this.excludedCases = excludedCases;
        this.initialScoreBuckets = List.copyOf(initialScoreBuckets);
        this.finalScoreBuckets = List.copyOf(finalScoreBuckets);
    }

    public long getClosedCases() { return closedCases; }
    public long getExcludedCases() { return excludedCases; }
    public List<ScoreBucket> getInitialScoreBuckets() { return initialScoreBuckets; }
    public List<ScoreBucket> getFinalScoreBuckets() { return finalScoreBuckets; }
}
