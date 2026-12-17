package com.tzuchi.his.quality.inspection.infrastructure.persistence.demo;

import com.tzuchi.his.quality.inspection.domain.project.ReviewProject;
import com.tzuchi.his.quality.inspection.domain.project.ReviewProjectRepository;
import com.tzuchi.his.quality.inspection.domain.reviewcase.ReviewCaseRepository;
import com.tzuchi.his.quality.inspection.domain.sampling.SamplingBatchRepository;
import com.tzuchi.his.quality.inspection.domain.scoresheet.ScoreSheetDefinition;
import com.tzuchi.his.quality.inspection.domain.scoresheet.ScoreSheetRepository;
import com.tzuchi.his.quality.inspection.domain.scoresheet.ScoreSheetStatus;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * local 的種子資料要自己兜得起來：專案綁定的評分表版本，一定是種子建立的那一份。
 * 2026-12-04 實測的 Y-05：種子只寫了版本的字串、沒有建立評分表，案件讀評分表回 500。
 */
class LocalStandaloneDemoDataSeedTest {

    private final ReviewProjectRepository projects = mock(ReviewProjectRepository.class);
    private final SamplingBatchRepository batches = mock(SamplingBatchRepository.class);
    private final ReviewCaseRepository cases = mock(ReviewCaseRepository.class);
    private final ScoreSheetRepository scoreSheets = mock(ScoreSheetRepository.class);
    private final LocalStandaloneDemoDataSeed seed =
            new LocalStandaloneDemoDataSeed(projects, batches, cases, scoreSheets);

    @Test
    void the_project_is_bound_to_the_score_sheet_version_the_seed_creates() {
        when(projects.findById(anyString())).thenReturn(Optional.empty());
        when(batches.findById(anyString())).thenReturn(Optional.empty());
        when(cases.findById(anyString())).thenReturn(Optional.empty());
        when(scoreSheets.findById(anyString())).thenReturn(Optional.empty());

        seed.run(null);

        ArgumentCaptor<ScoreSheetDefinition> sheet = ArgumentCaptor.forClass(ScoreSheetDefinition.class);
        verify(scoreSheets).save(sheet.capture());
        ArgumentCaptor<ReviewProject> project = ArgumentCaptor.forClass(ReviewProject.class);
        verify(projects).save(project.capture());

        assertEquals(ScoreSheetStatus.PUBLISHED, sheet.getValue().getStatus());
        assertNotNull(sheet.getValue().getVersionId());
        assertEquals(sheet.getValue().getVersionId(), project.getValue().getScoreSheetVersionRef());
        assertEquals(project.getValue().getProjectId(), sheet.getValue().getProjectId());
        assertFalse(sheet.getValue().getSections().isEmpty());
    }

    /** 種子用 reconstitute 建專案，繞過 RP-CRT-03；品質線要自己落在 1～100 的整數（D-046、D-190）。 */
    @Test
    void the_project_quality_threshold_is_an_integer_from_1_to_100() {
        when(projects.findById(anyString())).thenReturn(Optional.empty());
        when(batches.findById(anyString())).thenReturn(Optional.empty());
        when(cases.findById(anyString())).thenReturn(Optional.empty());
        when(scoreSheets.findById(anyString())).thenReturn(Optional.empty());

        seed.run(null);

        ArgumentCaptor<ReviewProject> project = ArgumentCaptor.forClass(ReviewProject.class);
        verify(projects).save(project.capture());
        int threshold = project.getValue().getCurrentVersion().getQualityThreshold().intValueExact();
        assertTrue(threshold >= 1 && threshold <= 100, "qualityThreshold = " + threshold);
    }

    @Test
    void an_existing_score_sheet_is_left_alone() {
        ScoreSheetDefinition existing = ScoreSheetDefinition.createDraft("SS-PROJECT-001", "PROJECT-001");
        when(scoreSheets.findById(anyString())).thenReturn(Optional.of(existing));
        when(projects.findById(anyString())).thenReturn(Optional.empty());
        when(batches.findById(anyString())).thenReturn(Optional.empty());
        when(cases.findById(anyString())).thenReturn(Optional.empty());

        seed.run(null);

        verify(scoreSheets, never()).save(any());
    }
}
