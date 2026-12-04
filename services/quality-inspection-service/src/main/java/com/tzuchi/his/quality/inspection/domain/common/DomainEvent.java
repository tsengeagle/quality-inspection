package com.tzuchi.his.quality.inspection.domain.common;

import org.springframework.context.ApplicationEvent;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Abstract base class for all domain events.
 * Extends Spring ApplicationEvent for direct integration with Spring's event mechanism.
 *
 * Subclasses should provide concrete event types (e.g., ReviewProjectCreatedEvent).
 * The AuditTrailListener automatically persists all DomainEvent subclasses.
 */
public abstract class DomainEvent extends ApplicationEvent {

    private final String eventId;
    private final Instant occurredAt;
    private final String actorUserId;
    private final String actorUserName;
    private final String hospitalId;
    private final String entityType;
    private final String entityId;
    private final String action;
    private final Map<String, Object> detail;

    /**
     * D-092：事件的 id 與發生時間由 use case 決定並傳入。發生時間取 use case 注入的 {@link java.time.Clock}，
     * 與同一支 use case 寫入 aggregate 的時間相同。
     *
     * @param source        the object that published this event (typically the application service)
     * @param eventId       事件 id（use case 用 IdGenerator 產生）
     * @param occurredAt    發生時間（use case 的 Instant.now(clock)）
     * @param actorUserId   the authenticated user who triggered the action
     * @param actorUserName display name of the actor
     * @param hospitalId    hospital context (nullable — null for global operations)
     * @param entityType    aggregate type name (e.g., "ReviewProject")
     * @param entityId      aggregate root ID
     * @param action        action name (e.g., "CREATED", "PUBLISHED")
     * @param detail        進稽核紀錄的資料（可為 null）。鍵的順序就是寫出的順序；值只能是字串、整數、
     *                      BigDecimal、布林或 null（D-098 第 2 點）。怎麼變成字串是稽核寫入端的事，事件不做序列化
     */
    protected DomainEvent(Object source, String eventId, Instant occurredAt,
                          String actorUserId, String actorUserName,
                          String hospitalId, String entityType, String entityId,
                          String action, Map<String, Object> detail) {
        super(source);
        this.eventId = eventId;
        this.occurredAt = occurredAt;
        this.actorUserId = actorUserId;
        this.actorUserName = actorUserName;
        this.hospitalId = hospitalId;
        this.entityType = entityType;
        this.entityId = entityId;
        this.action = action;
        this.detail = detail == null ? null : Collections.unmodifiableMap(new LinkedHashMap<>(requireAllowedValues(detail)));
    }

    public String getEventId() { return eventId; }
    public Instant getOccurredAt() { return occurredAt; }
    public String getActorUserId() { return actorUserId; }
    public String getActorUserName() { return actorUserName; }
    public String getHospitalId() { return hospitalId; }
    public String getEntityType() { return entityType; }
    public String getEntityId() { return entityId; }
    public String getAction() { return action; }
    /** 進稽核紀錄的資料，不可變，保留建立的順序；沒有時是 null。 */
    public Map<String, Object> getDetail() { return detail; }

    /**
     * 依序建立 detail：detailOf("k1", v1, "k2", v2)。值可以是 null（寫出 JSON 的 null）。
     */
    protected static Map<String, Object> detailOf(Object... keysAndValues) {
        if (keysAndValues.length % 2 != 0) {
            throw new IllegalStateException("detailOf needs key/value pairs");
        }
        Map<String, Object> detail = new LinkedHashMap<>();
        for (int i = 0; i < keysAndValues.length; i += 2) {
            if (!(keysAndValues[i] instanceof String)) {
                throw new IllegalStateException("detail key must be a String: " + keysAndValues[i]);
            }
            String key = (String) keysAndValues[i];
            if (detail.containsKey(key)) {
                throw new IllegalStateException("duplicate detail key: " + key);
            }
            detail.put(key, keysAndValues[i + 1]);
        }
        return detail;
    }

    /** D-098 第 2 點：不開放巢狀結構與其他型別。這是事件類別寫錯，不是輸入錯，所以是 IllegalStateException（ARCH-03）。 */
    private static Map<String, Object> requireAllowedValues(Map<String, Object> detail) {
        for (Map.Entry<String, Object> entry : detail.entrySet()) {
            Object value = entry.getValue();
            boolean allowed = value == null || value instanceof String || value instanceof Integer
                    || value instanceof Long || value instanceof BigDecimal || value instanceof Boolean;
            if (!allowed) {
                throw new IllegalStateException("detail value of " + entry.getKey()
                        + " must be a String, an integer, a BigDecimal, a Boolean or null: " + value.getClass().getName());
            }
        }
        return detail;
    }
}
