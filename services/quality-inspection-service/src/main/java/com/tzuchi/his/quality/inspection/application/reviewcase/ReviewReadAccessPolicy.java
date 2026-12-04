package com.tzuchi.his.quality.inspection.application.reviewcase;

import com.tzuchi.his.quality.inspection.application.common.*;
import com.tzuchi.his.quality.inspection.application.reviewcase.query.ReviewCaseDetailView;
import com.tzuchi.his.quality.inspection.domain.reviewcase.ReviewCase;
import com.tzuchi.his.quality.inspection.domain.reviewcase.submission.*;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Objects;

/**
 * D-035、D-055：完整初審讀取的授權。
 * 除了既有的角色、院區、指派範圍之外，必須以複審指派歷史證明登入者「不是本案的現任或歷史複審醫師」
 * （Proven non-historical）才准許；准許時記錄讀取者（D-055 第 5 點），讀過的人之後不得受派同案複審。
 * 呼叫端必須在可寫入的交易中，讀取者紀錄隨交易 commit；commit 失敗則整筆讀取失敗。
 *
 * <p>D-107：{@code requireAccess} 回傳這次讀取採用的身分。只具備一個角色時就是那個角色；
 * 剛好具備 REVIEWER 與 REREVIEWER 時依這個人在本案的身分決定，複審優先。
 * 呼叫端要用回傳的身分決定投影，不能再用 {@code actor.hasRole(...)}。
 */
@Component
public class ReviewReadAccessPolicy {
    private final RereviewerAssignmentHistoryPort historyPort;
    private final InitialReviewReaderPort readerPort;
    private final Clock clock;

    public ReviewReadAccessPolicy(RereviewerAssignmentHistoryPort historyPort,
                                  InitialReviewReaderPort readerPort,
                                  Clock clock) {
        this.historyPort = historyPort;
        this.readerPort = readerPort;
        this.clock = clock;
    }

    public DomainRole requireAccess(ActorContext actor, ReviewCaseDetailView view) {
        return requireAccess(actor, view.getCaseId(), view.getHospitalId(), view.getReviewerId(), view.getRereviewerId(),
                view.getSubmissions().stream().anyMatch(s -> "INITIAL".equals(s.getStage())
                        && submitted(s.getStatus()) && Objects.equals(actor.getUserId(), s.getReviewerId())),
                view.getSubmissions().stream().anyMatch(s -> "REREVIEW".equals(s.getStage())
                        && submitted(s.getStatus()) && Objects.equals(actor.getUserId(), s.getReviewerId())));
    }

    public DomainRole requireAccess(ActorContext actor, ReviewCase rc, List<ReviewSubmission> submissions) {
        return requireAccess(actor, rc.getCaseId(), rc.getHospitalId(),
                rc.getReviewerAssignment() == null ? null : rc.getReviewerAssignment().getReviewerId(),
                rc.getRereviewerAssignment() == null ? null : rc.getRereviewerAssignment().getReviewerId(),
                submissions.stream().anyMatch(s -> s.getStage() == ReviewStage.INITIAL
                        && submitted(s.getStatus().name()) && Objects.equals(actor.getUserId(), s.getReviewerId())),
                submissions.stream().anyMatch(s -> s.getStage() == ReviewStage.REREVIEW
                        && submitted(s.getStatus().name()) && Objects.equals(actor.getUserId(), s.getReviewerId())));
    }

    private DomainRole requireAccess(ActorContext actor, String caseId, String hospital, String reviewer, String rereviewer,
                                     boolean initialSubmitter, boolean rereviewSubmitter) {
        // D-084 第 1 點：照 D-024 的順序，院區先於多角色
        actor.requireReadScope(hospital);
        boolean reviewerAndRereviewer = actor.getRoles().size() == 2
                && actor.hasRole(DomainRole.REVIEWER) && actor.hasRole(DomainRole.REREVIEWER);
        if (actor.getRoles().size() != 1 && !reviewerAndRereviewer) {
            throw new AccessDeniedException(
                    "Actors holding more than one role cannot read case content, except REVIEWER with REREVIEWER (D-094, D-107)");
        }
        boolean onRereviewSide = Objects.equals(actor.getUserId(), rereviewer) || rereviewSubmitter;
        // D-107 第 2 點：雙角色依本案的身分，複審優先
        DomainRole role = reviewerAndRereviewer
                ? (onRereviewSide ? DomainRole.REREVIEWER : DomainRole.REVIEWER)
                : actor.getRoles().iterator().next();
        if (role == DomainRole.SYSTEM_ADMIN) return role;
        boolean allowed = role == DomainRole.HOSPITAL_MANAGER || role == DomainRole.AUDITOR;
        allowed |= role == DomainRole.REVIEWER
                && (Objects.equals(actor.getUserId(), reviewer) || initialSubmitter);
        allowed |= role == DomainRole.REREVIEWER && onRereviewSide;
        if (!allowed) throw new AccessDeniedException("Case is outside the actor's assignment/submission scope");
        // This role only receives its existing blind/own-rereview projection, never full initial content.
        if (role == DomainRole.REREVIEWER) return role;
        // D-055 第 5 點：先把案件版本固定在本交易，再判斷身分；兩者之間若有指派先 commit，本交易 commit 時失敗。
        readerPort.pinCaseVersion(caseId);
        HistoricalIdentity identity = onRereviewSide
                ? HistoricalIdentity.PROVEN_HISTORICAL
                : assessHistoricalIdentity(caseId, actor.getUserId());
        if (identity != HistoricalIdentity.PROVEN_NON_HISTORICAL) {
            throw new AccessDeniedException("Historical rereviewer identity cannot be reliably excluded");
        }
        readerPort.record(caseId, actor.getUserId(), Instant.now(clock));
        return role;
    }

    enum HistoricalIdentity {
        PROVEN_HISTORICAL, PROVEN_NON_HISTORICAL, UNKNOWN
    }

    /** D-055 第 3 點：出現在歷史中 → historical；歷史完整且不在其中 → non-historical；歷史不完整 → UNKNOWN。 */
    HistoricalIdentity assessHistoricalIdentity(String caseId, String userId) {
        if (historyPort.contains(caseId, userId)) return HistoricalIdentity.PROVEN_HISTORICAL;
        return historyPort.isComplete(caseId) ? HistoricalIdentity.PROVEN_NON_HISTORICAL : HistoricalIdentity.UNKNOWN;
    }

    /** role 是 {@code requireAccess} 回傳的身分（D-107），不是操作者持有的角色。 */
    public boolean canReadContent(DomainRole role, String userId, String stage, String submitter) {
        if (role == DomainRole.SYSTEM_ADMIN) return false;
        if (role == DomainRole.REREVIEWER) {
            return "REREVIEW".equals(stage) && Objects.equals(userId, submitter);
        }
        return true;
    }

    private boolean submitted(String status) {
        return "SUBMITTED".equals(status) || "SUPERSEDED".equals(status);
    }
}
