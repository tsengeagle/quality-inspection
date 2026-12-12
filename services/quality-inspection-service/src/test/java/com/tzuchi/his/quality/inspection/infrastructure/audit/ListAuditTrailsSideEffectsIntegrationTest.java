package com.tzuchi.his.quality.inspection.infrastructure.audit;

import com.tzuchi.his.quality.inspection.application.audit.ListAuditTrailsUseCase;
import com.tzuchi.his.quality.inspection.application.common.ActorContext;
import com.tzuchi.his.quality.inspection.application.common.DomainRole;
import com.tzuchi.his.quality.inspection.domain.reviewcase.CaseStatus;
import com.tzuchi.his.quality.inspection.infrastructure.persistence.rereviewaccess.InitialReviewReaderJpaRepository;
import com.tzuchi.his.quality.inspection.infrastructure.persistence.reviewcase.ReviewCaseEntity;
import com.tzuchi.his.quality.inspection.infrastructure.persistence.reviewcase.ReviewCaseJpaRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.EnumSet;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

/** RC-AUD-03：讀稽核軌跡不寫入初審讀取者紀錄，也不遞增案件版本。 */
@SpringBootTest
class ListAuditTrailsSideEffectsIntegrationTest {

    @Autowired private ListAuditTrailsUseCase listAuditTrails;
    @Autowired private ReviewCaseJpaRepository cases;
    @Autowired private InitialReviewReaderJpaRepository readers;
    @Autowired private AuditTrailJpaRepository auditTrails;

    @BeforeEach
    void seed() {
        cleanUp();
    }

    @AfterEach
    void cleanUp() {
        readers.deleteAll();
        auditTrails.deleteAll();
        cases.deleteAll();
    }

    @Test
    void readingAuditTrailsWritesNoReaderRecordAndDoesNotBumpTheCaseVersion() {
        ReviewCaseEntity c = new ReviewCaseEntity();
        c.setCaseId("c"); c.setBatchId("b"); c.setProjectId("p"); c.setHospitalId("H001");
        c.setStatus(CaseStatus.PENDING_REREVIEW); c.setReviewerId("initial");
        c.setInitialReviewScore(new BigDecimal("92"));
        c.setCreatedAt(Instant.parse("2026-04-15T00:00:00Z"));
        cases.save(c);
        AuditTrailEntity a = new AuditTrailEntity();
        a.setId("a1"); a.setEntityType("ReviewCase"); a.setEntityId("c"); a.setAction("INITIAL_REVIEW_FIXED");
        a.setActorUserId("initial"); a.setActorUserName("Initial"); a.setHospitalId("H001");
        a.setOccurredAt(Instant.parse("2026-04-16T00:00:00Z")); a.setDetail("{}");
        auditTrails.save(a);
        Long versionBefore = cases.findById("c").orElseThrow().getVersion();
        long auditBefore = auditTrails.count();

        ActorContext manager = new ActorContext("mgr", "mgr", EnumSet.of(DomainRole.HOSPITAL_MANAGER), Optional.of("H001"));
        var page = listAuditTrails.execute(manager, "ReviewCase", "c", null, null, null, null, null, null);

        assertThat(page.getContent()).hasSize(1);
        assertThat(readers.findAll()).isEmpty();
        assertThat(cases.findById("c").orElseThrow().getVersion()).isEqualTo(versionBefore);
        assertThat(auditTrails.count()).isEqualTo(auditBefore);
    }
}
