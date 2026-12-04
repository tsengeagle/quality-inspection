package com.tzuchi.his.quality.inspection.infrastructure.event;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import static org.junit.jupiter.api.Assertions.assertThrows;
import com.tzuchi.his.quality.inspection.domain.common.DomainEvent;
import org.junit.jupiter.api.Test;

import java.time.Instant;

import static org.junit.jupiter.api.Assertions.*;

class DomainEventBaseTest {

    private static final Instant AT = Instant.parse("2026-11-19T09:00:00Z");

    /** D-092：事件的 id 與發生時間由 use case 傳入，原樣保留。 */
    @Test
    void domainEvent_keepsTheGivenEventIdAndOccurredAt() {
        TestDomainEvent event = new TestDomainEvent(
                this, "e-001", AT, "u-001", "Test User", "H001",
                "ReviewProject", "p-001", "CREATED", null);

        assertEquals("e-001", event.getEventId());
        assertEquals(AT, event.getOccurredAt());
        assertEquals("u-001", event.getActorUserId());
        assertEquals("Test User", event.getActorUserName());
        assertEquals("H001", event.getHospitalId());
        assertEquals("ReviewProject", event.getEntityType());
        assertEquals("p-001", event.getEntityId());
        assertEquals("CREATED", event.getAction());
        assertNull(event.getDetail());
    }

    @Test
    void domainEvent_withDetail_shouldReturnDetail() {
        Map<String, Object> detail = new LinkedHashMap<>();
        detail.put("version", 1);
        TestDomainEvent event = new TestDomainEvent(
                this, "e-001", AT, "u-001", "User", "H001",
                "ReviewProject", "p-001", "PUBLISHED", detail);

        assertEquals(Map.of("version", 1), event.getDetail());
    }

    // D-098 第 2 點：保留建立的順序，存成不可變的副本
    @Test
    void domainEvent_detail_keepsTheOrderAndIsAnImmutableCopy() {
        Map<String, Object> detail = new LinkedHashMap<>();
        detail.put("z", "last-letter-first");
        detail.put("a", null);
        detail.put("m", new BigDecimal("10.00"));
        TestDomainEvent event = new TestDomainEvent(
                this, "e-001", AT, "u-001", "User", "H001", "ReviewProject", "p-001", "PUBLISHED", detail);

        detail.put("added-later", "x");

        assertEquals(List.of("z", "a", "m"), new ArrayList<>(event.getDetail().keySet()));
        assertThrows(UnsupportedOperationException.class, () -> event.getDetail().put("k", "v"));
    }

    // D-098 第 2 點：只允許字串、整數、BigDecimal、布林、null；不開放巢狀結構
    @Test
    void domainEvent_detail_rejectsNestedAndOtherValues() {
        for (Object value : new Object[] { Map.of("k", "v"), List.of(1), 1.5d, Instant.EPOCH }) {
            Map<String, Object> detail = new LinkedHashMap<>();
            detail.put("bad", value);
            assertThrows(IllegalStateException.class, () -> new TestDomainEvent(
                    this, "e-001", AT, "u-001", "User", "H001", "ReviewProject", "p-001", "PUBLISHED", detail),
                    String.valueOf(value));
        }
    }

    @Test
    void detailOf_buildsInOrderAndRejectsBadInput() {
        assertEquals(List.of("b", "a"), new ArrayList<>(TestDomainEvent.build("b", 1, "a", null).keySet()));
        assertThrows(IllegalStateException.class, () -> TestDomainEvent.build("a", 1, "a", 2));
        assertThrows(IllegalStateException.class, () -> TestDomainEvent.build("a"));
        assertThrows(IllegalStateException.class, () -> TestDomainEvent.build(1, "a"));
    }

    @Test
    void domainEvent_withNullHospitalId_shouldAccept() {
        TestDomainEvent event = new TestDomainEvent(
                this, "e-001", AT, "u-001", "User", null,
                "ScoreSheet", "s-001", "CREATED", null);

        assertNull(event.getHospitalId());
    }

    /** Concrete subclass for testing the abstract base class. */
    static class TestDomainEvent extends DomainEvent {
        TestDomainEvent(Object source, String eventId, Instant occurredAt, String actorUserId, String actorUserName,
                        String hospitalId, String entityType, String entityId,
                        String action, Map<String, Object> detail) {
            super(source, eventId, occurredAt, actorUserId, actorUserName, hospitalId,
                    entityType, entityId, action, detail);
        }

        static Map<String, Object> build(Object... keysAndValues) {
            return detailOf(keysAndValues);
        }
    }
}
