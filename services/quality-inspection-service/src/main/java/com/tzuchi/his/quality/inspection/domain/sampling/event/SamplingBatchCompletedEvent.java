package com.tzuchi.his.quality.inspection.domain.sampling.event;

import com.tzuchi.his.quality.inspection.domain.common.DomainEvent;
import java.time.Instant;

public class SamplingBatchCompletedEvent extends DomainEvent {

    private final String projectId;
    private final int selectedCount;
    private final int populationCount;
    private final int eligibleCount;
    private final int excludedCount;

    public SamplingBatchCompletedEvent(Object source, String eventId, Instant occurredAt, String actorUserId, String actorUserName,
                                        String hospitalId, String batchId, String projectId,
                                        int selectedCount, int populationCount,
                                        int eligibleCount, int excludedCount) {
        super(source, eventId, occurredAt, actorUserId, actorUserName,
              hospitalId, "SamplingBatch", batchId, "COMPLETED",
              detailOf("projectId", projectId, "selectedCount", selectedCount, "populationCount", populationCount,
                      "eligibleCount", eligibleCount, "excludedCount", excludedCount));
        this.projectId = projectId;
        this.selectedCount = selectedCount;
        this.populationCount = populationCount;
        this.eligibleCount = eligibleCount;
        this.excludedCount = excludedCount;
    }

    public String getBatchId() { return getEntityId(); }
    public String getProjectId() { return projectId; }
    public int getSelectedCount() { return selectedCount; }
    public int getPopulationCount() { return populationCount; }
    public int getEligibleCount() { return eligibleCount; }
    public int getExcludedCount() { return excludedCount; }
}
