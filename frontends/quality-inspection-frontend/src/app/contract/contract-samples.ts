import { GetReviewCaseDetailFullData } from './http-contract.generated';

/**
 * 欄位很多的回應的預設值，給測試的假回應用（D-099 第 5 點）。只給測試用，正式的程式不要引用。
 * 預設值本身有完整的型別：契約多了必有的欄位，這裡編譯就失敗。
 * 覆寫的部分是物件字面值，多寫契約沒有的欄位一樣編譯失敗。
 */
export type InitialReviewContextSample = GetReviewCaseDetailFullData['initialReviewContext'];
export type RereviewContextSample = GetReviewCaseDetailFullData['rereviewContext'];

/**
 * 契約缺口（2026-12-05 批 3 發現，待另立修法題目）：`specs/review-case/http.yaml` 把
 * `rereviewContext.currentSubmission.submittedAt` 與 `editableSubmission.submittedAt` 寫成必有的文字，
 * 但後端在複審草稿時送的是 null（`GetReviewCaseDetailUseCase.buildRereviewContext`）。
 * 契約修好之前，複審草稿的假回應用這個值，修好之後刪掉。
 */
export const REREVIEW_DRAFT_SUBMITTED_AT = null as unknown as string;

/** 初審脈絡：預設是沒有草稿、沒有已送出版本的新初審。 */
export function initialReviewContextSample(overrides: Partial<InitialReviewContextSample> = {}): InitialReviewContextSample {
  return {
    pageMode: 'NEW_INITIAL_REVIEW',
    hasDraft: false,
    hasSubmittedBase: false,
    readonly: false,
    blocked: false,
    blockedReason: null,
    scoreSheetVersionId: 'SS-001',
    allowedActions: [],
    currentSubmission: null,
    editableSubmission: null,
    basedOnVersion: null,
    ...overrides
  };
}

/** 複審脈絡：預設是沒有草稿、沒有已送出版本的新複審。 */
export function rereviewContextSample(overrides: Partial<RereviewContextSample> = {}): RereviewContextSample {
  return {
    pageMode: 'NEW_REREVIEW',
    hasDraft: false,
    hasSubmittedBase: false,
    closedRevisionException: false,
    readonly: false,
    blocked: false,
    blockedReason: null,
    scoreSheetVersionId: 'SS-001',
    allowedActions: [],
    currentSubmission: null,
    editableSubmission: null,
    basedOnVersion: null,
    initialSubmissionId: null,
    initialSubmissionRevisionNo: null,
    initialReviewerId: null,
    initialReviewerName: null,
    initialTotalScore: null,
    initialSubmittedAt: null,
    finalScore: null,
    ...overrides
  };
}

/** 案件詳情（full 形狀）：預設是剛分派、還沒有任何送出版本的案件。 */
export function fullCaseDetailSample(overrides: Partial<GetReviewCaseDetailFullData> = {}): GetReviewCaseDetailFullData {
  return {
    caseId: 'CASE-001',
    projectId: 'PROJECT-001',
    batchId: 'BATCH-001',
    hospitalId: 'H001',
    status: 'PENDING_INITIAL_REVIEW',
    reviewerId: 'reviewer-1',
    rereviewerId: null,
    medicalRecordType: 'OUTPATIENT',
    sourceCaseKey: 'SK-001',
    initialReviewScore: null,
    finalScore: null,
    createdAt: null,
    assignedAt: null,
    dueAt: null,
    closedAt: null,
    cancelledAt: null,
    latestInitialSubmissionId: null,
    scoreSheetVersionRef: 'SS-001',
    submissions: [],
    latestRereviewSubmissionId: null,
    projectionType: 'FULL',
    actorRole: 'REVIEWER',
    initialReviewContext: initialReviewContextSample(),
    rereviewContext: rereviewContextSample(),
    owner: false,
    ...overrides
  };
}
