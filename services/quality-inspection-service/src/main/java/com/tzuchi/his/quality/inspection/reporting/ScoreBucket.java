package com.tzuchi.his.quality.inspection.reporting;

/** D-187（RC-SCD-08）：評分分布的一個區間。lowerBound（含）到 upperBound（不含）；最後一個區間含 100。 */
public class ScoreBucket {

    private final int lowerBound;
    private final int upperBound;
    private final long cases;

    public ScoreBucket(int lowerBound, int upperBound, long cases) {
        this.lowerBound = lowerBound;
        this.upperBound = upperBound;
        this.cases = cases;
    }

    public int getLowerBound() { return lowerBound; }
    public int getUpperBound() { return upperBound; }
    public long getCases() { return cases; }
}
