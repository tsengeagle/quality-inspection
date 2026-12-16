package com.tzuchi.his.quality.inspection.reporting;

import com.tzuchi.his.quality.inspection.application.common.ActorContext;
import com.tzuchi.his.quality.inspection.application.common.DomainRole;
import com.tzuchi.his.quality.inspection.domain.reviewcase.CaseStatus;
import com.tzuchi.his.quality.inspection.domain.scoresheet.ScoreSheetStatus;
import com.tzuchi.his.quality.inspection.domain.scoresheet.ScoreSheetVersionId;
import com.tzuchi.his.quality.inspection.infrastructure.audit.AuditTrailJpaRepository;
import com.tzuchi.his.quality.inspection.infrastructure.persistence.rereviewaccess.InitialReviewReaderJpaRepository;
import com.tzuchi.his.quality.inspection.infrastructure.persistence.reviewcase.ReviewCaseEntity;
import com.tzuchi.his.quality.inspection.infrastructure.persistence.reviewcase.ReviewCaseJpaRepository;
import com.tzuchi.his.quality.inspection.infrastructure.persistence.scoresheet.ScoreItemEntity;
import com.tzuchi.his.quality.inspection.infrastructure.persistence.scoresheet.ScoreSheetEntity;
import com.tzuchi.his.quality.inspection.infrastructure.persistence.scoresheet.ScoreSheetJpaRepository;
import com.tzuchi.his.quality.inspection.infrastructure.persistence.scoresheet.ScoreSheetSectionEntity;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.EnumSet;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * RC-SCD-12（D-187 第 6 點）：讀評分分布不寫入初審讀取者紀錄、不遞增案件版本、不發事件。
 * 讀取者紀錄與案件版本沒有查詢 use case 可以觀察，所以不寫成範例（examples.yaml 的 not_covered）。
 * 事件都會寫成稽核紀錄，所以「不發事件」看稽核紀錄的筆數（與 RC-RPT-13 的 exportLeavesNoAuditRecord 相同）。
 */
@SpringBootTest
class ScoreDistributionSideEffectsIntegrationTest {

    private static final String SHEET_ID = "ss-score-distribution-side-effects";
    private static final String CASE_ID = "c-score-distribution-side-effects";

    @Autowired private GetScoreDistributionUseCase distribution;
    @Autowired private ReviewCaseJpaRepository cases;
    @Autowired private ScoreSheetJpaRepository scoreSheets;
    @Autowired private InitialReviewReaderJpaRepository readers;
    @Autowired private AuditTrailJpaRepository auditTrails;

    @BeforeEach
    void seed() {
        cleanUp();
        // 一題 RANGE、maxScore 20、weight 1：滿分 20
        ScoreItemEntity item = new ScoreItemEntity();
        item.setItemId("I1"); item.setCode("record-complete"); item.setTitle("病歷完整性");
        item.setScoreType("RANGE"); item.setMaxScore(new BigDecimal("20")); item.setWeight(BigDecimal.ONE);
        item.setRequiredRule("ALWAYS_REQUIRED");
        ScoreSheetSectionEntity section = new ScoreSheetSectionEntity();
        section.setSectionId("S1"); section.setTitle("完整性"); section.setItems(new java.util.ArrayList<>(List.of(item)));
        ScoreSheetEntity sheet = new ScoreSheetEntity();
        sheet.setScoreSheetId(SHEET_ID); sheet.setProjectId("p"); sheet.setVersion(1);
        sheet.setStatus(ScoreSheetStatus.PUBLISHED); sheet.setSections(new java.util.ArrayList<>(List.of(section)));
        scoreSheets.save(sheet);

        // 經過複審結案的案件：初審 5（25 分），最終 10（50 分）；複審醫師是 rr
        ReviewCaseEntity c = new ReviewCaseEntity();
        c.setCaseId(CASE_ID); c.setBatchId("b"); c.setProjectId("p"); c.setHospitalId("H001");
        c.setStatus(CaseStatus.CLOSED); c.setReviewerId("initial"); c.setRereviewerId("rr");
        c.setScoreSheetVersionRef(ScoreSheetVersionId.of(SHEET_ID, 1));
        c.setInitialReviewScore(new BigDecimal("5")); c.setFinalScore(new BigDecimal("10"));
        c.setInitialFixedAt(Instant.parse("2026-04-15T01:00:00Z")); c.setInitialFixedBy("initial");
        c.setCreatedAt(Instant.parse("2026-04-15T00:00:00Z"));
        c.setClosedAt(Instant.parse("2026-04-16T00:00:00Z"));
        cases.save(c);
    }

    @AfterEach
    void cleanUp() {
        readers.deleteAll();
        cases.findById(CASE_ID).ifPresent(cases::delete);
        scoreSheets.findById(SHEET_ID).ifPresent(scoreSheets::delete);
    }

    /** 以複審醫師本人（之後以 AUDITOR 登入）讀：不遮罩的例外（RC-SCD-11）也不能留下讀取者紀錄。 */
    @Test
    void readingTheDistributionWritesNoReaderRecordsAndDoesNotBumpTheCaseVersion() {
        Long versionBefore = cases.findById(CASE_ID).orElseThrow().getVersion();

        ScoreDistribution result = distribution.execute(actor("rr", DomainRole.AUDITOR), "p", null, null);
        distribution.execute(actor("mgr", DomainRole.HOSPITAL_MANAGER), null, null, null);

        // 確認真的讀到了這一件（否則下面的斷言不證明什麼）
        assertThat(result.getClosedCases()).isEqualTo(1);
        assertThat(result.getInitialScoreBuckets().get(2).getCases()).isEqualTo(1);
        assertThat(result.getFinalScoreBuckets().get(5).getCases()).isEqualTo(1);

        assertThat(readers.findAll()).isEmpty();
        assertThat(cases.findById(CASE_ID).orElseThrow().getVersion()).isEqualTo(versionBefore);
    }

    @Test
    void readingTheDistributionLeavesNoAuditRecord() {
        long before = auditTrails.count();

        ScoreDistribution result = distribution.execute(actor("mgr", DomainRole.HOSPITAL_MANAGER), "p", null, null);

        assertThat(result.getClosedCases()).isEqualTo(1);
        assertThat(auditTrails.count()).isEqualTo(before);
    }

    private static ActorContext actor(String user, DomainRole role) {
        return new ActorContext(user, user, EnumSet.of(role), Optional.of("H001"));
    }
}
