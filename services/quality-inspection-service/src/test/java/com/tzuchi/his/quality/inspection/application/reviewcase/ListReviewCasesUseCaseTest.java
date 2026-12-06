package com.tzuchi.his.quality.inspection.application.reviewcase;

import com.tzuchi.his.quality.inspection.application.common.ActorContext;
import com.tzuchi.his.quality.inspection.application.common.DomainRole;
import com.tzuchi.his.quality.inspection.application.common.Page;
import com.tzuchi.his.quality.inspection.application.common.RoleDeniedException;
import com.tzuchi.his.quality.inspection.application.reviewcase.query.ReviewCaseListItem;
import com.tzuchi.his.quality.inspection.application.reviewcase.query.ReviewCaseMetadataSummary;
import com.tzuchi.his.quality.inspection.application.reviewcase.query.ReviewCaseQueryCriteria;
import com.tzuchi.his.quality.inspection.domain.reviewcase.CaseStatus;
import com.tzuchi.his.quality.inspection.application.reviewcase.query.ReviewCaseQueryPort;
import com.tzuchi.his.quality.inspection.application.reviewcase.query.ReviewCaseSummary;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.Collections;
import java.util.EnumSet;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;

class ListReviewCasesUseCaseTest {

    private InMemoryReviewCaseQueryPort queryPort;
    private ListReviewCasesUseCase useCase;

    @BeforeEach
    void setUp() {
        queryPort = new InMemoryReviewCaseQueryPort();
        useCase = new ListReviewCasesUseCase(queryPort);
    }

    @Test
    void hospitalManager_canListCases() {
        ActorContext actor = new ActorContext("u1", "Manager", EnumSet.of(DomainRole.HOSPITAL_MANAGER), Optional.of("H001"));

        Page<ReviewCaseListItem> result = useCase.execute(actor, null, null, null, null, null, null, null, null, null, null, null, null, null, 0, 20);

        assertNotNull(result);
        assertEquals(0, result.getContent().size());
    }

    @Test
    void reviewer_canListCases() {
        ActorContext actor = new ActorContext("r1", "Reviewer", EnumSet.of(DomainRole.REVIEWER), Optional.of("H001"));

        Page<ReviewCaseListItem> result = useCase.execute(actor, null, null, null, null, null, null, null, null, null, null, null, null, null, 0, 20);

        assertNotNull(result);
    }

    @Test
    void unknownRole_shouldThrowUnauthorized() {
        ActorContext actor = new ActorContext("u1", "Nobody", EnumSet.noneOf(DomainRole.class), Optional.empty());

        assertThrows(RoleDeniedException.class, () -> useCase.execute(actor, null, null, null, null, null, null, null, null, null, null, null, null, null, 0, 20));
    }

    @Test
    void delegatesToQueryPort() {
        queryPort.setPage(new Page<>(
                Collections.singletonList(new ReviewCaseSummary("c1", "p1", "b1", "H001", "CLOSED", "r1", null, "OUTPATIENT", "SK-1", null, null, null, null)),
                0, 20, 1));
        ActorContext actor = new ActorContext("u1", "Manager", EnumSet.of(DomainRole.HOSPITAL_MANAGER), Optional.of("H001"));

        Page<ReviewCaseListItem> result = useCase.execute(actor, null, null, null, null, null, null, null, null, null, null, null, null, null, 0, 20);

        assertEquals(1, result.getContent().size());
        assertEquals("c1", result.getContent().get(0).getCaseId());
    }

    @Test
    void nonAdmin_queriesOwnHospital_ignoringRequestedHospital() {
        ActorContext actor = new ActorContext("u1", "Manager", EnumSet.of(DomainRole.HOSPITAL_MANAGER), Optional.of("H001"));

        useCase.execute(actor, "H002", null, null, null, null, null, null, null, null, null, null, null, null, 0, 20);
        assertEquals("H001", queryPort.lastCriteria.getHospitalId());

        useCase.execute(actor, null, null, null, null, null, null, null, null, null, null, null, null, null, 0, 20);
        assertEquals("H001", queryPort.lastCriteria.getHospitalId());
    }

    @Test
    void systemAdmin_mayQueryAnyHospital() {
        ActorContext actor = new ActorContext("u1", "Admin", EnumSet.of(DomainRole.SYSTEM_ADMIN), Optional.empty());

        useCase.execute(actor, "H002", null, null, null, null, null, null, null, null, null, null, null, null, 0, 20);
        assertEquals("H002", queryPort.lastCriteria.getHospitalId());

        useCase.execute(actor, null, null, null, null, null, null, null, null, null, null, null, null, null, 0, 20);
        assertNull(queryPort.lastCriteria.getHospitalId());
    }

    // D-100 第 2、4 點（RC-LST-03）：SYSTEM_ADMIN 的每一筆是白名單的形狀；其他角色是完整的形狀
    @Test
    void systemAdmin_getsTheMetadataShape_othersGetTheFullShape() {
        queryPort.setPage(new Page<>(
                Collections.singletonList(new ReviewCaseSummary("c1", "p1", "b1", "H001", "CLOSED", "r1", "rr1", "OUTPATIENT", "SK-1",
                        java.time.Instant.parse("2026-01-01T00:00:00Z"), java.time.Instant.parse("2026-01-02T00:00:00Z"),
                        java.time.Instant.parse("2026-01-09T00:00:00Z"), null)),
                0, 20, 1));

        ReviewCaseListItem forAdmin = useCase.execute(
                new ActorContext("u1", "Admin", EnumSet.of(DomainRole.SYSTEM_ADMIN), Optional.empty()),
                null, null, null, null, null, null, null, null, null, null, null, null, null, 0, 20).getContent().get(0);
        assertEquals(ReviewCaseMetadataSummary.class, forAdmin.getClass());
        assertEquals("METADATA_ONLY", forAdmin.getProjectionType());
        assertEquals("c1", forAdmin.getCaseId());
        assertEquals("b1", forAdmin.getBatchId());
        assertEquals("rr1", forAdmin.getRereviewerId());
        assertEquals(java.time.Instant.parse("2026-01-09T00:00:00Z"), forAdmin.getDueAt());

        ReviewCaseListItem forManager = useCase.execute(
                new ActorContext("u2", "Manager", EnumSet.of(DomainRole.HOSPITAL_MANAGER), Optional.of("H001")),
                null, null, null, null, null, null, null, null, null, null, null, null, null, 0, 20).getContent().get(0);
        assertEquals(ReviewCaseSummary.class, forManager.getClass());
        assertEquals("FULL", forManager.getProjectionType());
    }

    // D-100 第 5 點（RC-LST-05）：SYSTEM_ADMIN 帶 medicalRecordType 時不採用；projectId 照常採用
    @Test
    void systemAdmin_medicalRecordTypeFilterIsIgnored() {
        useCase.execute(new ActorContext("u1", "Admin", EnumSet.of(DomainRole.SYSTEM_ADMIN), Optional.empty()),
                null, "p1", null, null, null, null, "OUTPATIENT", null, null, null, null, null, null, 0, 20);
        assertNull(queryPort.lastCriteria.getMedicalRecordType());
        assertEquals("p1", queryPort.lastCriteria.getProjectId());

        useCase.execute(new ActorContext("u2", "Manager", EnumSet.of(DomainRole.HOSPITAL_MANAGER), Optional.of("H001")),
                null, null, null, null, null, null, "OUTPATIENT", null, null, null, null, null, null, 0, 20);
        assertEquals("OUTPATIENT", queryPort.lastCriteria.getMedicalRecordType());
    }

    @Test
    void pageAndSize_defaultWhenNotGiven() {
        ActorContext actor = new ActorContext("u1", "Manager", EnumSet.of(DomainRole.HOSPITAL_MANAGER), Optional.of("H001"));

        useCase.execute(actor, null, null, "b1", "PENDING_INITIAL_REVIEW", null, null, null, null, null, null, null, null, null, null, null);

        assertEquals(0, queryPort.lastCriteria.getPage());
        assertEquals(20, queryPort.lastCriteria.getSize());
        assertEquals("b1", queryPort.lastCriteria.getBatchId());
        assertEquals(CaseStatus.PENDING_INITIAL_REVIEW, queryPort.lastCriteria.getStatus());
    }

    @Test
    void size_isCappedAt100() {
        ActorContext actor = new ActorContext("u1", "Manager", EnumSet.of(DomainRole.HOSPITAL_MANAGER), Optional.of("H001"));

        useCase.execute(actor, null, null, null, null, null, null, null, null, null, null, null, null, null, 2, 500);

        assertEquals(2, queryPort.lastCriteria.getPage());
        assertEquals(100, queryPort.lastCriteria.getSize());
    }

    // D-108（RC-LST-06）：assignedToMe 用登入者的身分，輸入不能指定別人
    @Test
    void assignedToMe_usesTheActorsOwnId_D108() {
        ActorContext actor = new ActorContext("d1", "Doctor",
                EnumSet.of(DomainRole.REVIEWER, DomainRole.REREVIEWER), Optional.of("H001"));

        useCase.execute(actor, null, null, null, null, null, null, null, true, null, null, null, null, null, 0, 20);

        assertEquals("d1", queryPort.lastCriteria.getAssignedToUserId());
        assertNull(queryPort.lastCriteria.getReviewerId());
        assertNull(queryPort.lastCriteria.getRereviewerId());
    }

    @Test
    void assignedToMe_falseOrAbsent_doesNotNarrow_D108() {
        ActorContext actor = new ActorContext("r1", "Reviewer", EnumSet.of(DomainRole.REVIEWER), Optional.of("H001"));

        useCase.execute(actor, null, null, null, null, null, null, null, false, null, null, null, null, null, 0, 20);
        assertNull(queryPort.lastCriteria.getAssignedToUserId());

        useCase.execute(actor, null, null, null, null, null, null, null, null, null, null, null, null, null, 0, 20);
        assertNull(queryPort.lastCriteria.getAssignedToUserId());
    }

    // D-109（RC-LST-07）：awaitingMyAction 用登入者的身分，輸入不能指定別人
    @Test
    void awaitingMyAction_usesTheActorsOwnId_D109() {
        ActorContext actor = new ActorContext("d1", "Doctor",
                EnumSet.of(DomainRole.REVIEWER, DomainRole.REREVIEWER), Optional.of("H001"));

        useCase.execute(actor, null, null, null, null, null, null, null, null, true, null, null, null, null, 0, 20);

        assertEquals("d1", queryPort.lastCriteria.getAwaitingActionOfUserId());
        assertNull(queryPort.lastCriteria.getAssignedToUserId());
    }

    @Test
    void awaitingMyAction_falseOrAbsent_doesNotNarrow_D109() {
        ActorContext actor = new ActorContext("r1", "Reviewer", EnumSet.of(DomainRole.REVIEWER), Optional.of("H001"));

        useCase.execute(actor, null, null, null, null, null, null, null, null, false, null, null, null, null, 0, 20);
        assertNull(queryPort.lastCriteria.getAwaitingActionOfUserId());

        useCase.execute(actor, null, null, null, null, null, null, null, null, null, null, null, null, null, 0, 20);
        assertNull(queryPort.lastCriteria.getAwaitingActionOfUserId());
    }

    // --- InMemory test double ---
    static class InMemoryReviewCaseQueryPort implements ReviewCaseQueryPort {
        private Page<ReviewCaseSummary> page = new Page<>(Collections.emptyList(), 0, 20, 0);

        ReviewCaseQueryCriteria lastCriteria;

        void setPage(Page<ReviewCaseSummary> page) { this.page = page; }

        @Override
        public Page<ReviewCaseSummary> findCases(ReviewCaseQueryCriteria criteria) {
            lastCriteria = criteria;
            return page;
        }

        @Override
        public Optional<com.tzuchi.his.quality.inspection.application.reviewcase.query.ReviewCaseDetailView> findDetailById(String caseId) {
            return Optional.empty();
        }
    }
}
