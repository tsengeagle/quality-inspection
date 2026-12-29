package com.tzuchi.his.quality.inspection.infrastructure.persistence.demo;

import com.tzuchi.his.quality.inspection.domain.common.MedicalRecordType;
import com.tzuchi.his.quality.inspection.domain.project.ProjectStatus;
import com.tzuchi.his.quality.inspection.domain.project.ReviewProject;
import com.tzuchi.his.quality.inspection.domain.project.ReviewProjectRepository;
import com.tzuchi.his.quality.inspection.domain.reviewcase.ReviewCase;
import com.tzuchi.his.quality.inspection.domain.reviewcase.ReviewCaseRepository;
import com.tzuchi.his.quality.inspection.domain.sampling.BatchStatus;
import com.tzuchi.his.quality.inspection.domain.sampling.ExecutionMode;
import com.tzuchi.his.quality.inspection.domain.sampling.RuleSnapshot;
import com.tzuchi.his.quality.inspection.domain.sampling.SamplingBatch;
import com.tzuchi.his.quality.inspection.domain.sampling.SamplingBatchRepository;
import com.tzuchi.his.quality.inspection.domain.sampling.SelectedCaseRef;
import com.tzuchi.his.quality.inspection.domain.scoresheet.ScoreItem;
import com.tzuchi.his.quality.inspection.domain.scoresheet.ScoreSheetDefinition;
import com.tzuchi.his.quality.inspection.domain.scoresheet.ScoreSheetRepository;
import com.tzuchi.his.quality.inspection.domain.scoresheet.ScoreSheetSection;
import com.tzuchi.his.quality.inspection.domain.scoresheet.ScoreSheetVersionId;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.EnumSet;
import java.util.List;

/**
 * Local-only demo data that keeps standalone mode usable against the real backend.
 * This does not change the formal API contract; it only seeds a minimal local dataset.
 */
@Component
@Profile("local")
public class LocalStandaloneDemoDataSeed implements ApplicationRunner {

    private static final String HOSPITAL_ID = "H001";
    private static final String PROJECT_ID = "PROJECT-001";
    private static final String SCORE_SHEET_ID = "SS-PROJECT-001";
    /** 專案、批次、案件用的是版本 id（ScoreSheetVersionId 的寫法），要找得到下面種的那份評分表。 */
    private static final String SCORE_SHEET_VERSION_ID = ScoreSheetVersionId.of(SCORE_SHEET_ID, 1);
    private static final String BATCH_ID = "BATCH-001";

    private final ReviewProjectRepository projectRepository;
    private final SamplingBatchRepository batchRepository;
    private final ReviewCaseRepository caseRepository;
    private final ScoreSheetRepository scoreSheetRepository;

    public LocalStandaloneDemoDataSeed(ReviewProjectRepository projectRepository,
                                       SamplingBatchRepository batchRepository,
                                       ReviewCaseRepository caseRepository,
                                       ScoreSheetRepository scoreSheetRepository) {
        this.projectRepository = projectRepository;
        this.batchRepository = batchRepository;
        this.caseRepository = caseRepository;
        this.scoreSheetRepository = scoreSheetRepository;
    }

    @Override
    public void run(ApplicationArguments args) {
        seedScoreSheet();
        seedProject();
        seedBatch();
        seedCases();
    }

    /** 已發布的評分表，三種題型各一題；沒有它，案件的作業頁讀不到題目。 */
    private void seedScoreSheet() {
        if (scoreSheetRepository.findById(SCORE_SHEET_ID).isPresent()) {
            return;
        }

        ScoreSheetDefinition scoreSheet = ScoreSheetDefinition.createDraft(SCORE_SHEET_ID, PROJECT_ID);
        ScoreSheetSection completeness = new ScoreSheetSection("S1", "完整性");
        completeness.addItem(ScoreItem.fromInput("I1", "record-complete", "病歷完整性",
                "FIXED", new BigDecimal("40"), BigDecimal.ONE, "ALWAYS_REQUIRED", null));
        completeness.addItem(ScoreItem.fromInput("I2", "diagnosis-quality", "診斷品質",
                "RANGE", new BigDecimal("40"), BigDecimal.ONE, "ALWAYS_REQUIRED", null));
        ScoreSheetSection timeliness = new ScoreSheetSection("S2", "時效");
        timeliness.addItem(ScoreItem.fromInput("I3", "on-time", "時效內完成",
                "BOOLEAN", new BigDecimal("20"), BigDecimal.ONE, "ALWAYS_REQUIRED", null));
        scoreSheet.addSection(completeness);
        scoreSheet.addSection(timeliness);
        scoreSheet.publishVersion();

        scoreSheetRepository.save(scoreSheet);
    }

    private void seedProject() {
        if (projectRepository.findById(PROJECT_ID).isPresent()) {
            return;
        }

        ReviewProject project = ReviewProject.reconstitute(
                PROJECT_ID,
                HOSPITAL_ID,
                "2026 Q2 門診品質抽選專案",
                "Standalone demo project for sampling execution, batch tracking, and assignment flows.",
                SCORE_SHEET_VERSION_ID,
                EnumSet.of(MedicalRecordType.OUTPATIENT),
                ProjectStatus.ACTIVE,
                1,
                true,
                new BigDecimal("80"),  // 品質線是 1～100 的整數（百分制，RP-CRT-03、D-190）；種子繞過建立時的驗證，要自己守。評分表滿分 100
                new BigDecimal("0.50"),
                new BigDecimal("0.50")
        );

        projectRepository.save(project);
    }

    private void seedBatch() {
        if (batchRepository.findById(BATCH_ID).isPresent()) {
            return;
        }

        List<SelectedCaseRef> selectedCases = demoSelectedCases();
        SamplingBatch batch = SamplingBatch.reconstitute(
                BATCH_ID,
                PROJECT_ID,
                ExecutionMode.MANUAL,
                new RuleSnapshot(PROJECT_ID + "-v1", 1, SCORE_SHEET_VERSION_ID, "MANUAL", null),
                BatchStatus.COMPLETED,
                Instant.parse("2026-04-18T01:00:00Z"),
                Instant.parse("2026-04-18T01:05:00Z"),
                selectedCases.size(),
                selectedCases.size(),
                0,
                selectedCases.size(),
                null,
                null,
                selectedCases
        );

        batchRepository.save(batch);
    }

    private void seedCases() {
        List<ReviewCase> cases = List.of(
                ReviewCase.createFromSampling("CASE-011", BATCH_ID, PROJECT_ID, HOSPITAL_ID, "MR-CASE-011", MedicalRecordType.OUTPATIENT),
                ReviewCase.createFromSampling("CASE-012", BATCH_ID, PROJECT_ID, HOSPITAL_ID, "MR-CASE-012", MedicalRecordType.OUTPATIENT),
                ReviewCase.createFromSampling("CASE-013", BATCH_ID, PROJECT_ID, HOSPITAL_ID, "MR-CASE-013", MedicalRecordType.OUTPATIENT)
        );

        for (ReviewCase reviewCase : cases) {
            if (caseRepository.findById(reviewCase.getCaseId()).isEmpty()) {
                caseRepository.save(reviewCase);
            }
        }
    }

    private List<SelectedCaseRef> demoSelectedCases() {
        return List.of(
                new SelectedCaseRef("MR-CASE-011", HOSPITAL_ID, MedicalRecordType.OUTPATIENT),
                new SelectedCaseRef("MR-CASE-012", HOSPITAL_ID, MedicalRecordType.OUTPATIENT),
                new SelectedCaseRef("MR-CASE-013", HOSPITAL_ID, MedicalRecordType.OUTPATIENT)
        );
    }
}
