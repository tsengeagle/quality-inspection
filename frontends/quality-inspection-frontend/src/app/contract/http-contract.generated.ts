/* eslint-disable */
// 這個檔案是產生的，不要手改。產生器：tools/contract/（D-099）。
// 來源：specs/http-common.yaml、specs/*/http.yaml、specs/*/model.yaml 的 enums。
// 欄位都是必有的（契約的對應表是封閉物件）；可以是 null 的寫成 `T | null`，不是選填。

export const ASSIGNMENT_ACTION_VALUES = ["ASSIGN_REVIEWER", "REASSIGN_REVIEWER", "ASSIGN_REREVIEWER", "REASSIGN_REREVIEWER"] as const;
export type AssignmentAction = typeof ASSIGNMENT_ACTION_VALUES[number];

export const ASSIGNMENT_BLOCKED_REASON_VALUES = ["CASE_ALREADY_CLOSED", "CASE_ALREADY_CANCELLED", "CASE_NOT_ASSIGNABLE_IN_CURRENT_STATUS", "REVIEWER_ASSIGNMENT_MISSING"] as const;
export type AssignmentBlockedReason = typeof ASSIGNMENT_BLOCKED_REASON_VALUES[number];

export const ASSIGNMENT_CANDIDATE_BLOCKED_REASON_VALUES = ["CANDIDATE_INACTIVE", "INITIAL_ASSIGNMENT_NOT_ALLOWED", "REREVIEW_ASSIGNMENT_NOT_ALLOWED", "REREVIEWER_SAME_AS_REVIEWER", "REREVIEWER_HAS_READ_INITIAL"] as const;
export type AssignmentCandidateBlockedReason = typeof ASSIGNMENT_CANDIDATE_BLOCKED_REASON_VALUES[number];

export const ASSIGNMENT_CANDIDATE_ROLE_VALUES = ["REVIEWER", "REREVIEWER"] as const;
export type AssignmentCandidateRole = typeof ASSIGNMENT_CANDIDATE_ROLE_VALUES[number];

export const ASSIGNMENT_PAGE_MODE_VALUES = ["ASSIGN_INITIAL", "REASSIGN_INITIAL", "MIXED_ASSIGNMENT", "READONLY_BLOCKED"] as const;
export type AssignmentPageMode = typeof ASSIGNMENT_PAGE_MODE_VALUES[number];

export const AUDIT_ENTITY_TYPE_VALUES = ["ReviewCase", "ReviewProject", "ReviewSubmission", "SamplingBatch", "ScoreSheetDefinition"] as const;
export type AuditEntityType = typeof AUDIT_ENTITY_TYPE_VALUES[number];

export const CASE_DETAIL_ACTOR_ROLE_VALUES = ["HOSPITAL_MANAGER", "REVIEWER", "REREVIEWER", "AUDITOR"] as const;
export type CaseDetailActorRole = typeof CASE_DETAIL_ACTOR_ROLE_VALUES[number];

export const CASE_STATUS_VALUES = ["SELECTED_PENDING_ASSIGNMENT", "PENDING_INITIAL_REVIEW", "INITIAL_REVIEW_IN_PROGRESS", "INITIAL_REVIEW_COMPLETED", "PENDING_REREVIEW", "REREVIEW_IN_PROGRESS", "RETURNED", "CLOSED", "CANCELLED"] as const;
export type CaseStatus = typeof CASE_STATUS_VALUES[number];

export const EXECUTION_MODE_VALUES = ["MANUAL", "SCHEDULED", "RETRY"] as const;
export type ExecutionMode = typeof EXECUTION_MODE_VALUES[number];

export const INITIAL_REVIEW_ACTION_VALUES = ["START_INITIAL_REVIEW", "SAVE_INITIAL_REVIEW_DRAFT", "SUBMIT_INITIAL_REVIEW", "REVISE_INITIAL_REVIEW", "FIX_INITIAL_REVIEW"] as const;
export type InitialReviewAction = typeof INITIAL_REVIEW_ACTION_VALUES[number];

export const INITIAL_REVIEW_BLOCKED_REASON_VALUES = ["ROLE_DENIED", "NOT_ASSIGNED_REVIEWER", "CASE_ALREADY_CLOSED", "CASE_ALREADY_CANCELLED", "INITIAL_REVIEW_FIXED", "CASE_NOT_IN_INITIAL_REVIEW_STAGE"] as const;
export type InitialReviewBlockedReason = typeof INITIAL_REVIEW_BLOCKED_REASON_VALUES[number];

export const INITIAL_REVIEW_PAGE_MODE_VALUES = ["NEW_INITIAL_REVIEW", "EDIT_DRAFT", "REVISION", "READONLY_BLOCKED"] as const;
export type InitialReviewPageMode = typeof INITIAL_REVIEW_PAGE_MODE_VALUES[number];

export const MEDICAL_RECORD_TYPE_VALUES = ["OUTPATIENT", "INPATIENT", "EMERGENCY"] as const;
export type MedicalRecordType = typeof MEDICAL_RECORD_TYPE_VALUES[number];

export const POST_EXECUTE_TONE_VALUES = ["success", "failed"] as const;
export type PostExecuteTone = typeof POST_EXECUTE_TONE_VALUES[number];

export const PROJECT_STATUS_VALUES = ["DRAFT", "ACTIVE", "DEACTIVATED"] as const;
export type ProjectStatus = typeof PROJECT_STATUS_VALUES[number];

export const PROJECTION_TYPE_VALUES = ["FULL", "METADATA_ONLY"] as const;
export type ProjectionType = typeof PROJECTION_TYPE_VALUES[number];

export const REPORT_TYPE_VALUES = ["REVIEW_COMPLETION"] as const;
export type ReportType = typeof REPORT_TYPE_VALUES[number];

export const REQUIRED_RULE_VALUES = ["ALWAYS_REQUIRED", "OPTIONAL", "CONDITIONAL"] as const;
export type RequiredRule = typeof REQUIRED_RULE_VALUES[number];

export const REREVIEW_ACTION_VALUES = ["START_REREVIEW", "SAVE_REREVIEW_DRAFT", "SUBMIT_REREVIEW", "REVISE_REREVIEW", "CLOSE_REREVIEW"] as const;
export type RereviewAction = typeof REREVIEW_ACTION_VALUES[number];

export const REREVIEW_BLOCKED_REASON_VALUES = ["ROLE_DENIED", "NOT_ASSIGNED_REREVIEWER", "CASE_ALREADY_CANCELLED", "CASE_ALREADY_CLOSED", "CASE_NOT_IN_REREVIEW_STAGE"] as const;
export type RereviewBlockedReason = typeof REREVIEW_BLOCKED_REASON_VALUES[number];

export const REREVIEW_PAGE_MODE_VALUES = ["NEW_REREVIEW", "EDIT_DRAFT", "REVISION", "READONLY_BLOCKED"] as const;
export type RereviewPageMode = typeof REREVIEW_PAGE_MODE_VALUES[number];

export const REVIEW_STAGE_VALUES = ["INITIAL", "REREVIEW"] as const;
export type ReviewStage = typeof REVIEW_STAGE_VALUES[number];

export const SAMPLING_BATCH_STATUS_VALUES = ["STARTED", "COLLECTING_CANDIDATES", "SAMPLING", "COMPLETED", "FAILED"] as const;
export type SamplingBatchStatus = typeof SAMPLING_BATCH_STATUS_VALUES[number];

export const SAMPLING_BLOCKED_REASON_VALUES = ["PROJECT_VERSION_NOT_PUBLISHED", "PROJECT_NOT_ACTIVE"] as const;
export type SamplingBlockedReason = typeof SAMPLING_BLOCKED_REASON_VALUES[number];

export const SCORE_SHEET_STATUS_VALUES = ["DRAFT", "PUBLISHED"] as const;
export type ScoreSheetStatus = typeof SCORE_SHEET_STATUS_VALUES[number];

export const SCORE_TYPE_VALUES = ["FIXED", "RANGE", "BOOLEAN"] as const;
export type ScoreType = typeof SCORE_TYPE_VALUES[number];

export const SUBMISSION_STATUS_VALUES = ["DRAFT", "SUBMITTED", "SUPERSEDED"] as const;
export type SubmissionStatus = typeof SUBMISSION_STATUS_VALUES[number];

export type ApiSuccess<T> = {
  success: true;
  data: T;
  meta: null;
  error: null;
};

export type ApiError = {
  success: false;
  data: null;
  meta: null;
  error: {
    code: string;
    message: string;
  };
};

/** GET /review-cases（ListReviewCases，形狀 full） */
export type ListReviewCasesFullData = {
  content: {
    caseId: string;
    projectId: string;
    batchId: string;
    hospitalId: string;
    status: CaseStatus;
    reviewerId: string | null;
    rereviewerId: string | null;
    medicalRecordType: MedicalRecordType;
    sourceCaseKey: string;
    createdAt: string | null;
    assignedAt: string | null;
    dueAt: string | null;
    awaitingMyAction: boolean;
    projectionType: ProjectionType;
  }[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
};

/** GET /review-cases（ListReviewCases，形狀 metadata） */
export type ListReviewCasesMetadataData = {
  content: {
    caseId: string;
    batchId: string;
    hospitalId: string;
    status: CaseStatus;
    reviewerId: string | null;
    rereviewerId: string | null;
    dueAt: string | null;
    projectionType: ProjectionType;
  }[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
};

/** GET /review-cases（ListReviewCases）：每一筆回應剛好是其中一種形狀 */
export type ListReviewCasesData = ListReviewCasesFullData | ListReviewCasesMetadataData;

/** GET /review-cases/{caseId}（GetReviewCaseDetail，形狀 full） */
export type GetReviewCaseDetailFullData = {
  caseId: string;
  projectId: string;
  batchId: string;
  hospitalId: string;
  status: CaseStatus;
  reviewerId: string | null;
  rereviewerId: string | null;
  medicalRecordType: MedicalRecordType | null;
  sourceCaseKey: string | null;
  initialReviewScore: number | null;
  finalScore: number | null;
  createdAt: string | null;
  assignedAt: string | null;
  dueAt: string | null;
  closedAt: string | null;
  cancelledAt: string | null;
  latestInitialSubmissionId: string | null;
  scoreSheetVersionRef: string | null;
  submissions: {
    submissionId: string;
    stage: ReviewStage;
    reviewerId: string;
    revisionNo: number;
    status: SubmissionStatus;
    totalScore: number | null;
    submittedAt: string | null;
  }[];
  latestRereviewSubmissionId: string | null;
  projectionType: ProjectionType;
  actorRole: CaseDetailActorRole;
  initialReviewContext: {
    pageMode: InitialReviewPageMode;
    hasDraft: boolean;
    hasSubmittedBase: boolean;
    readonly: boolean;
    blocked: boolean;
    blockedReason: InitialReviewBlockedReason | null;
    scoreSheetVersionId: string | null;
    allowedActions: InitialReviewAction[];
    currentSubmission: {
      submissionId: string;
      revisionNo: number;
      status: SubmissionStatus;
      submittedAt: string | null;
    } | null;
    editableSubmission: {
      submissionId: string;
      revisionNo: number;
      status: SubmissionStatus;
      submittedAt: null;
    } | null;
    basedOnVersion: {
      submissionId: string;
      revisionNo: number;
      status: SubmissionStatus;
      submittedAt: string;
    } | null;
  };
  rereviewContext: {
    pageMode: RereviewPageMode;
    hasDraft: boolean;
    hasSubmittedBase: boolean;
    closedRevisionException: boolean;
    readonly: boolean;
    blocked: boolean;
    blockedReason: RereviewBlockedReason | null;
    scoreSheetVersionId: string | null;
    allowedActions: RereviewAction[];
    currentSubmission: {
      submissionId: string;
      revisionNo: number;
      status: SubmissionStatus;
      submittedAt: string | null;
    } | null;
    editableSubmission: {
      submissionId: string;
      revisionNo: number;
      status: SubmissionStatus;
      submittedAt: null;
    } | null;
    basedOnVersion: {
      submissionId: string;
      revisionNo: number;
      status: SubmissionStatus;
      submittedAt: string;
    } | null;
    initialSubmissionId: string | null;
    initialSubmissionRevisionNo: number | null;
    initialReviewerId: string | null;
    initialReviewerName: null;
    initialTotalScore: number | null;
    initialSubmittedAt: string | null;
    finalScore: number | null;
  };
  owner: boolean;
};

/** GET /review-cases/{caseId}（GetReviewCaseDetail，形狀 metadata） */
export type GetReviewCaseDetailMetadataData = {
  caseId: string;
  caseStatus: CaseStatus;
  projectName: string;
  hospitalId: string;
  reviewerId: string | null;
  rereviewerId: string | null;
  updatedAt: string | null;
};

/** GET /review-cases/{caseId}（GetReviewCaseDetail）：每一筆回應剛好是其中一種形狀 */
export type GetReviewCaseDetailData = GetReviewCaseDetailFullData | GetReviewCaseDetailMetadataData;

/** GET /review-cases/{caseId}/score-sheet（GetReviewCaseScoreSheet） */
export type GetReviewCaseScoreSheetData = {
  caseId: string;
  scoreSheetVersionId: string;
  sections: {
    sectionId: string;
    title: string;
    items: {
      itemId: string;
      code: string;
      title: string;
      scoreType: ScoreType;
      maxScore: number;
      weight: number;
      requiredRule: RequiredRule;
      conditionExpression: string | null;
    }[];
  }[];
};

/** GET /review-cases/{caseId}/assignment-context（GetCaseAssignmentContext） */
export type GetCaseAssignmentContextData = {
  caseId: string;
  projectId: string;
  projectName: string;
  batchId: string;
  hospitalId: string;
  sourceCaseKey: string;
  medicalRecordType: MedicalRecordType;
  status: CaseStatus;
  pageMode: AssignmentPageMode;
  blocked: boolean;
  blockedReason: AssignmentBlockedReason | null;
  allowedActions: AssignmentAction[];
  currentReviewer: {
    userId: string;
    displayName: string;
    displayLabel: string;
    assignedAt: string;
  } | null;
  currentRereviewer: {
    userId: string;
    displayName: string;
    displayLabel: string;
    assignedAt: string;
  } | null;
  reviewerDueAt: string | null;
  rereviewerDueAt: string | null;
  effectiveDueAt: string | null;
};

/** GET /review-cases/{caseId}/assignment-candidates（ListCaseAssignmentCandidates） */
export type ListCaseAssignmentCandidatesData = {
  userId: string;
  displayName: string;
  displayLabel: string;
  role: AssignmentCandidateRole;
  active: boolean;
  selectable: boolean;
  blockedReason: AssignmentCandidateBlockedReason | null;
}[];

/** GET /review-cases/{caseId}/lifecycle（GetCaseLifecycle） */
export type GetCaseLifecycleData = {
  id: string;
  entityType: AuditEntityType;
  entityId: string;
  action: string;
  actorUserId: string;
  actorUserName: string;
  hospitalId: string;
  occurredAt: string;
  detail: string | null;
}[];

/** POST /review-cases/{caseId}/assign-reviewer（AssignReviewCase） */
export type AssignReviewCaseData = null;

/** POST /review-cases/{caseId}/reassign-reviewer（ReassignReviewCase） */
export type ReassignReviewCaseData = null;

/** POST /review-cases/{caseId}/cancel（CancelReviewCase） */
export type CancelReviewCaseData = null;

/** POST /review-cases/{caseId}/initial-review/return（ReturnInitialReview） */
export type ReturnInitialReviewData = null;

/** POST /review-cases/{caseId}/reopen（ReopenInitialReview） */
export type ReopenInitialReviewData = null;

/** POST /review-cases/{caseId}/initial-review/start（StartInitialReview） */
export type StartInitialReviewData = {
  submissionId: string;
};

/** POST /review-cases/{caseId}/initial-review/draft（SaveInitialReviewDraft） */
export type SaveInitialReviewDraftData = {
  submissionId: string;
  status: SubmissionStatus;
  stage: ReviewStage;
  totalScore: number;
};

/** POST /review-cases/{caseId}/initial-review/submit（SubmitInitialReview） */
export type SubmitInitialReviewData = {
  submissionId: string;
  status: SubmissionStatus;
  caseId: string;
  caseStatus: CaseStatus;
  totalScore: number;
};

/** POST /review-cases/{caseId}/initial-review/submissions/{submissionId}/revise（ReviseInitialReview） */
export type ReviseInitialReviewData = {
  newSubmissionId: string;
  oldSubmissionId: string;
  revisionNo: number;
  totalScore: number;
  status: SubmissionStatus;
  stage: ReviewStage;
  caseId: string;
};

/** GET /review-cases/{caseId}/revision-history（GetRevisionHistory） */
export type GetRevisionHistoryData = {
  caseId: string;
  submissions: {
    submissionId: string;
    stage: ReviewStage;
    reviewerId: string;
    status: SubmissionStatus;
    revisionNo: number;
    totalScore: number | null;
    comment: string | null;
    submittedAt: string;
    supersededBySubmissionId: string | null;
  }[];
};

/** POST /review-cases/{caseId}/close-without-rereview（CloseWithoutRereview） */
export type CloseWithoutRereviewData = null;

/** POST /review-cases/{caseId}/send-to-rereview（SendToRereview） */
export type SendToRereviewData = null;

/** POST /review-cases/{caseId}/assign-rereviewer（AssignRereviewer） */
export type AssignRereviewerData = null;

/** POST /review-cases/{caseId}/reassign-rereviewer（ReassignRereviewer） */
export type ReassignRereviewerData = null;

/** POST /review-cases/{caseId}/start-rereview（StartRereview，形狀 before） */
export type StartRereviewBeforeData = null;

/** POST /review-cases/{caseId}/start-rereview（StartRereview，形狀 after） */
export type StartRereviewAfterData = {
  submissionId: string;
};

/** POST /review-cases/{caseId}/start-rereview（StartRereview）：每一筆回應剛好是其中一種形狀 */
export type StartRereviewData = StartRereviewBeforeData | StartRereviewAfterData;

/** POST /review-cases/{caseId}/rereview/draft（SaveRereviewDraft） */
export type SaveRereviewDraftData = {
  submissionId: string;
  status: SubmissionStatus;
  stage: ReviewStage;
  totalScore: number;
};

/** POST /review-cases/{caseId}/rereview/submit（SubmitRereview） */
export type SubmitRereviewData = {
  submissionId: string;
  status: SubmissionStatus;
  caseId: string;
  caseStatus: CaseStatus;
};

/** POST /review-cases/{caseId}/initial-review/submissions/{submissionId}/fix（FixInitialReview） */
export type FixInitialReviewData = {
  caseId: string;
  caseStatus: CaseStatus;
  submissionId: string;
  fixedAt: string;
};

/** POST /review-cases/{caseId}/rereview/submissions/{submissionId}/close（CloseRereview） */
export type CloseRereviewData = {
  caseId: string;
  caseStatus: CaseStatus;
  submissionId: string;
};

/** POST /review-cases/{caseId}/rereview/submissions/{submissionId}/revise（ReviseRereview） */
export type ReviseRereviewData = {
  newSubmissionId: string;
  oldSubmissionId: string;
  revisionNo: number;
  totalScore: number;
  status: SubmissionStatus;
  stage: ReviewStage;
  caseId: string;
};

/** GET /review-submissions/{submissionId}（GetSubmissionDetail，形狀 full） */
export type GetSubmissionDetailFullData = {
  submissionId: string;
  caseId: string;
  stage: ReviewStage;
  revisionNo: number;
  status: SubmissionStatus;
  reviewerId: string;
  answers: {
    itemId: string;
    answerValue: string;
    derivedScore: number;
  }[];
  comment: string;
  attachmentRefsJson: string | null;
  totalScore: number;
  createdAt: string;
  submittedAt: string | null;
  maskedFields: null;
};

/** GET /review-submissions/{submissionId}（GetSubmissionDetail，形狀 masked） */
export type GetSubmissionDetailMaskedData = {
  submissionId: string;
  caseId: string;
  stage: ReviewStage;
  revisionNo: number;
  status: SubmissionStatus;
  reviewerId: string;
  answers: null;
  comment: null;
  attachmentRefsJson: null;
  totalScore: null;
  createdAt: string;
  submittedAt: string;
  maskedFields: string[];
};

/** GET /review-submissions/{submissionId}（GetSubmissionDetail，形狀 whitelist） */
export type GetSubmissionDetailWhitelistData = {
  submissionId: string;
  caseId: string;
  stage: ReviewStage;
  revisionNo: number;
  status: SubmissionStatus;
  reviewerId: string;
  submittedAt: string;
  maskedFields: string[];
};

/** GET /review-submissions/{submissionId}（GetSubmissionDetail）：每一筆回應剛好是其中一種形狀 */
export type GetSubmissionDetailData = GetSubmissionDetailFullData | GetSubmissionDetailMaskedData | GetSubmissionDetailWhitelistData;

/** GET /audit-trails（ListAuditTrails） */
export type ListAuditTrailsData = {
  content: {
    id: string;
    entityType: AuditEntityType;
    entityId: string;
    action: string;
    actorUserId: string;
    actorUserName: string;
    hospitalId: string;
    occurredAt: string;
    detail: string | null;
  }[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
};

/** GET /reports/dashboard-summary（GetDashboardSummary） */
export type GetDashboardSummaryData = {
  totalCases: number;
  closedCases: number;
  rereviewedCases: number;
  overdueCases: number;
  completionRate: number;
  rereviewRate: number;
  overdueRate: number;
};

/** POST /reports/export（ExportReport，形狀 full） */
export type ExportReportFullData = {
  reportType: ReportType;
  rows: {
    caseId: string;
    projectId: string;
    hospitalId: string;
    status: CaseStatus;
    reviewerId: string | null;
    rereviewerId: string | null;
    initialScore: number | null;
    finalScore: number | null;
    createdAt: string;
    closedAt: string | null;
    maskedFields: string[];
  }[];
  summary: {
    totalCases: number;
    closedCases: number;
    rereviewedCases: number;
    overdueCases: number;
    completionRate: number;
    rereviewRate: number;
    overdueRate: number;
  };
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
};

/** POST /reports/export（ExportReport，形狀 metadata） */
export type ExportReportMetadataData = {
  reportType: ReportType;
  rows: {
    caseId: string;
    hospitalId: string;
    status: CaseStatus;
    reviewerId: string | null;
    rereviewerId: string | null;
    createdAt: string;
    closedAt: string | null;
  }[];
  summary: {
    totalCases: number;
    closedCases: number;
    rereviewedCases: number;
    overdueCases: number;
    completionRate: number;
    rereviewRate: number;
    overdueRate: number;
  };
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
};

/** POST /reports/export（ExportReport）：每一筆回應剛好是其中一種形狀 */
export type ExportReportData = ExportReportFullData | ExportReportMetadataData;

/** POST /review-projects（CreateReviewProject） */
export type CreateReviewProjectData = {
  projectId: string;
  status: ProjectStatus;
};

/** PUT /review-projects/{projectId}（UpdateReviewProjectDraft） */
export type UpdateReviewProjectDraftData = null;

/** POST /review-projects/{projectId}/publish（PublishReviewProjectVersion） */
export type PublishReviewProjectVersionData = null;

/** POST /review-projects/{projectId}/activate（ActivateReviewProject） */
export type ActivateReviewProjectData = null;

/** POST /review-projects/{projectId}/deactivate（DeactivateReviewProject） */
export type DeactivateReviewProjectData = null;

/** POST /review-projects/{projectId}/bind-score-sheet（BindScoreSheetToProject） */
export type BindScoreSheetToProjectData = null;

/** GET /review-projects/{projectId}（GetReviewProjectDetail，形狀 before） */
export type GetReviewProjectDetailBeforeData = {
  projectId: string;
  hospitalId: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  scoreSheetVersionId: string | null;
  currentVersionNumber: number;
  currentVersionPublished: boolean;
};

/** GET /review-projects/{projectId}（GetReviewProjectDetail，形狀 after） */
export type GetReviewProjectDetailAfterData = {
  projectId: string;
  hospitalId: string;
  name: string;
  description: string | null;
  medicalRecordTypes: MedicalRecordType[];
  status: ProjectStatus;
  scoreSheetVersionId: string | null;
  currentVersionNumber: number;
  currentVersionPublished: boolean;
  qualityThreshold: number | null;
  initialReviewWeight: number;
  rereviewWeight: number;
};

/** GET /review-projects/{projectId}（GetReviewProjectDetail）：每一筆回應剛好是其中一種形狀 */
export type GetReviewProjectDetailData = GetReviewProjectDetailBeforeData | GetReviewProjectDetailAfterData;

/** GET /review-projects（ListReviewProjects，形狀 before） */
export type ListReviewProjectsBeforeData = {
  items: {
    projectId: string;
    hospitalId: string;
    name: string;
    description: string | null;
    status: ProjectStatus;
    scoreSheetVersionId: string | null;
    currentVersionNumber: number;
    currentVersionPublished: boolean;
  }[];
};

/** GET /review-projects（ListReviewProjects，形狀 after） */
export type ListReviewProjectsAfterData = {
  items: {
    projectId: string;
    hospitalId: string;
    name: string;
    description: string | null;
    medicalRecordTypes: MedicalRecordType[];
    status: ProjectStatus;
    scoreSheetVersionId: string | null;
    currentVersionNumber: number;
    currentVersionPublished: boolean;
    qualityThreshold: number | null;
    initialReviewWeight: number;
    rereviewWeight: number;
  }[];
};

/** GET /review-projects（ListReviewProjects）：每一筆回應剛好是其中一種形狀 */
export type ListReviewProjectsData = ListReviewProjectsBeforeData | ListReviewProjectsAfterData;

/** GET /review-projects/{projectId}/version（GetReviewProjectVersion） */
export type GetReviewProjectVersionData = {
  versionNumber: number;
  published: boolean;
};

/** GET /review-projects/{projectId}/sampling/execute-context（GetSamplingExecuteContext） */
export type GetSamplingExecuteContextData = {
  projectId: string;
  projectName: string;
  hospitalId: string;
  projectStatus: ProjectStatus;
  versionNo: number;
  scoreSheetId: string | null;
  qualityThreshold: number | null;
  ruleSummary: string;
  previewReady: boolean;
  executing: boolean;
  executeFailed: boolean;
  executedBatchId: string | null;
  blockedReason: SamplingBlockedReason | null;
  previewStats: null;
  postExecuteSummary: {
    tone: PostExecuteTone;
    title: string;
    description: string;
    batchId: string;
    startedAt: string;
    finishedAt: string;
  } | null;
};

/** POST /review-projects/{projectId}/sampling/preview（PreviewSamplingPopulation） */
export type PreviewSamplingPopulationData = {
  populationCount: number;
  eligibleCount: number;
  excludedCount: number;
};

/** POST /review-projects/{projectId}/sampling/execute（ExecuteSampling） */
export type ExecuteSamplingData = {
  batchId: string;
};

/** POST /sampling-batches/{batchId}/retry（RetrySamplingBatch） */
export type RetrySamplingBatchData = {
  batchId: string;
};

/** GET /sampling-batches（ListSamplingBatches） */
export type ListSamplingBatchesData = {
  content: {
    batchId: string;
    projectId: string;
    projectName: string;
    executionMode: ExecutionMode;
    status: SamplingBatchStatus;
    populationCount: number;
    eligibleCount: number;
    excludedCount: number;
    selectedCount: number;
    projectVersionId: string;
    projectVersionNumber: number;
    retryOfBatchId: string | null;
    startedAt: string;
    finishedAt: string | null;
  }[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
};

/** GET /sampling-batches/{batchId}（GetSamplingBatchDetail，形狀 full） */
export type GetSamplingBatchDetailFullData = {
  batchId: string;
  projectId: string;
  executionMode: ExecutionMode;
  status: SamplingBatchStatus;
  populationCount: number;
  eligibleCount: number;
  excludedCount: number;
  selectedCount: number;
  retryOfBatchId: string | null;
  failureReason: string | null;
  startedAt: string;
  finishedAt: string | null;
  ruleSnapshot: {
    projectVersionId: string;
    projectVersionNumber: number;
    scoreSheetVersionId: string;
    samplingPolicy: string;
  };
  selectedCases: {
    sourceCaseKey: string;
    hospitalId: string;
    medicalRecordType: MedicalRecordType;
  }[];
};

/** GET /sampling-batches/{batchId}（GetSamplingBatchDetail，形狀 metadata） */
export type GetSamplingBatchDetailMetadataData = {
  batchId: string;
  projectId: string;
  executionMode: ExecutionMode;
  status: SamplingBatchStatus;
  populationCount: number;
  eligibleCount: number;
  excludedCount: number;
  selectedCount: number;
  retryOfBatchId: string | null;
  failureReason: string | null;
  startedAt: string;
  finishedAt: string | null;
  ruleSnapshot: {
    projectVersionId: string;
    projectVersionNumber: number;
    scoreSheetVersionId: string;
    samplingPolicy: string;
  };
};

/** GET /sampling-batches/{batchId}（GetSamplingBatchDetail）：每一筆回應剛好是其中一種形狀 */
export type GetSamplingBatchDetailData = GetSamplingBatchDetailFullData | GetSamplingBatchDetailMetadataData;

/** GET /sampling-batches/{batchId}/export（ExportSamplingBatchResult） */
export type ExportSamplingBatchResultData = {
  detail: {
    batchId: string;
    projectId: string;
    executionMode: ExecutionMode;
    status: SamplingBatchStatus;
    populationCount: number;
    eligibleCount: number;
    excludedCount: number;
    selectedCount: number;
    retryOfBatchId: string | null;
    failureReason: string | null;
    startedAt: string;
    finishedAt: string | null;
    ruleSnapshot: {
      projectVersionId: string;
      projectVersionNumber: number;
      scoreSheetVersionId: string;
      samplingPolicy: string;
    };
    selectedCases: {
      sourceCaseKey: string;
      hospitalId: string;
      medicalRecordType: MedicalRecordType;
    }[];
  };
};

/** POST /score-sheets（CreateScoreSheetDraft） */
export type CreateScoreSheetDraftData = {
  scoreSheetId: string;
};

/** PUT /score-sheets/{scoreSheetId}（UpdateScoreSheetDraft） */
export type UpdateScoreSheetDraftData = null;

/** POST /score-sheets/{scoreSheetId}/publish（PublishScoreSheetVersion） */
export type PublishScoreSheetVersionData = {
  scoreSheetVersionId: string;
};

/** GET /score-sheets/{scoreSheetId}（GetScoreSheetDetail） */
export type GetScoreSheetDetailData = {
  scoreSheetId: string;
  projectId: string;
  status: ScoreSheetStatus;
  version: number;
  sectionCount: number;
  itemCount: number;
};

/** GET /score-sheets（ListScoreSheetSummaries） */
export type ListScoreSheetSummariesData = {
  items: {
    scoreSheetId: string;
    projectId: string;
    status: ScoreSheetStatus;
    version: number;
    sectionCount: number;
    itemCount: number;
  }[];
};

/** GET /score-sheets/{scoreSheetId}/sections（GetScoreSheetSections） */
export type GetScoreSheetSectionsData = {
  scoreSheetId: string;
  sections: {
    sectionId: string;
    title: string;
    items: {
      itemId: string;
      code: string;
      title: string;
      scoreType: ScoreType;
      maxScore: number;
      weight: number;
      requiredRule: RequiredRule;
      conditionExpression: string | null;
    }[];
  }[];
};

/** GET /score-sheets/{scoreSheetId}/version（GetScoreSheetVersion） */
export type GetScoreSheetVersionData = {
  version: number;
  published: boolean;
  scoreSheetVersionId: string | null;
};

/** 契約裡的每一個端點：鍵是「方法 路徑」，路徑照契約的寫法（不含 base path）。 */
export interface HttpContract {
  "GET /review-cases": { usecase: 'ListReviewCases'; status: 200; data: ListReviewCasesData; variants: { full: ListReviewCasesFullData; metadata: ListReviewCasesMetadataData } };
  "GET /review-cases/{caseId}": { usecase: 'GetReviewCaseDetail'; status: 200; data: GetReviewCaseDetailData; variants: { full: GetReviewCaseDetailFullData; metadata: GetReviewCaseDetailMetadataData } };
  "GET /review-cases/{caseId}/score-sheet": { usecase: 'GetReviewCaseScoreSheet'; status: 200; data: GetReviewCaseScoreSheetData };
  "GET /review-cases/{caseId}/assignment-context": { usecase: 'GetCaseAssignmentContext'; status: 200; data: GetCaseAssignmentContextData };
  "GET /review-cases/{caseId}/assignment-candidates": { usecase: 'ListCaseAssignmentCandidates'; status: 200; data: ListCaseAssignmentCandidatesData };
  "GET /review-cases/{caseId}/lifecycle": { usecase: 'GetCaseLifecycle'; status: 200; data: GetCaseLifecycleData };
  "POST /review-cases/{caseId}/assign-reviewer": { usecase: 'AssignReviewCase'; status: 200; data: AssignReviewCaseData };
  "POST /review-cases/{caseId}/reassign-reviewer": { usecase: 'ReassignReviewCase'; status: 200; data: ReassignReviewCaseData };
  "POST /review-cases/{caseId}/cancel": { usecase: 'CancelReviewCase'; status: 200; data: CancelReviewCaseData };
  "POST /review-cases/{caseId}/initial-review/return": { usecase: 'ReturnInitialReview'; status: 200; data: ReturnInitialReviewData };
  "POST /review-cases/{caseId}/reopen": { usecase: 'ReopenInitialReview'; status: 200; data: ReopenInitialReviewData };
  "POST /review-cases/{caseId}/initial-review/start": { usecase: 'StartInitialReview'; status: 201; data: StartInitialReviewData };
  "POST /review-cases/{caseId}/initial-review/draft": { usecase: 'SaveInitialReviewDraft'; status: 200; data: SaveInitialReviewDraftData };
  "POST /review-cases/{caseId}/initial-review/submit": { usecase: 'SubmitInitialReview'; status: 200; data: SubmitInitialReviewData };
  "POST /review-cases/{caseId}/initial-review/submissions/{submissionId}/revise": { usecase: 'ReviseInitialReview'; status: 200; data: ReviseInitialReviewData };
  "GET /review-cases/{caseId}/revision-history": { usecase: 'GetRevisionHistory'; status: 200; data: GetRevisionHistoryData };
  "POST /review-cases/{caseId}/close-without-rereview": { usecase: 'CloseWithoutRereview'; status: 200; data: CloseWithoutRereviewData };
  "POST /review-cases/{caseId}/send-to-rereview": { usecase: 'SendToRereview'; status: 200; data: SendToRereviewData };
  "POST /review-cases/{caseId}/assign-rereviewer": { usecase: 'AssignRereviewer'; status: 200; data: AssignRereviewerData };
  "POST /review-cases/{caseId}/reassign-rereviewer": { usecase: 'ReassignRereviewer'; status: 200; data: ReassignRereviewerData };
  "POST /review-cases/{caseId}/start-rereview": { usecase: 'StartRereview'; status: 200; data: StartRereviewData; variants: { before: StartRereviewBeforeData; after: StartRereviewAfterData } };
  "POST /review-cases/{caseId}/rereview/draft": { usecase: 'SaveRereviewDraft'; status: 200; data: SaveRereviewDraftData };
  "POST /review-cases/{caseId}/rereview/submit": { usecase: 'SubmitRereview'; status: 200; data: SubmitRereviewData };
  "POST /review-cases/{caseId}/initial-review/submissions/{submissionId}/fix": { usecase: 'FixInitialReview'; status: 200; data: FixInitialReviewData };
  "POST /review-cases/{caseId}/rereview/submissions/{submissionId}/close": { usecase: 'CloseRereview'; status: 200; data: CloseRereviewData };
  "POST /review-cases/{caseId}/rereview/submissions/{submissionId}/revise": { usecase: 'ReviseRereview'; status: 200; data: ReviseRereviewData };
  "GET /review-submissions/{submissionId}": { usecase: 'GetSubmissionDetail'; status: 200; data: GetSubmissionDetailData; variants: { full: GetSubmissionDetailFullData; masked: GetSubmissionDetailMaskedData; whitelist: GetSubmissionDetailWhitelistData } };
  "GET /audit-trails": { usecase: 'ListAuditTrails'; status: 200; data: ListAuditTrailsData };
  "GET /reports/dashboard-summary": { usecase: 'GetDashboardSummary'; status: 200; data: GetDashboardSummaryData };
  "POST /reports/export": { usecase: 'ExportReport'; status: 200; data: ExportReportData; variants: { full: ExportReportFullData; metadata: ExportReportMetadataData } };
  "POST /review-projects": { usecase: 'CreateReviewProject'; status: 201; data: CreateReviewProjectData };
  "PUT /review-projects/{projectId}": { usecase: 'UpdateReviewProjectDraft'; status: 200; data: UpdateReviewProjectDraftData };
  "POST /review-projects/{projectId}/publish": { usecase: 'PublishReviewProjectVersion'; status: 200; data: PublishReviewProjectVersionData };
  "POST /review-projects/{projectId}/activate": { usecase: 'ActivateReviewProject'; status: 200; data: ActivateReviewProjectData };
  "POST /review-projects/{projectId}/deactivate": { usecase: 'DeactivateReviewProject'; status: 200; data: DeactivateReviewProjectData };
  "POST /review-projects/{projectId}/bind-score-sheet": { usecase: 'BindScoreSheetToProject'; status: 200; data: BindScoreSheetToProjectData };
  "GET /review-projects/{projectId}": { usecase: 'GetReviewProjectDetail'; status: 200; data: GetReviewProjectDetailData; variants: { before: GetReviewProjectDetailBeforeData; after: GetReviewProjectDetailAfterData } };
  "GET /review-projects": { usecase: 'ListReviewProjects'; status: 200; data: ListReviewProjectsData; variants: { before: ListReviewProjectsBeforeData; after: ListReviewProjectsAfterData } };
  "GET /review-projects/{projectId}/version": { usecase: 'GetReviewProjectVersion'; status: 200; data: GetReviewProjectVersionData };
  "GET /review-projects/{projectId}/sampling/execute-context": { usecase: 'GetSamplingExecuteContext'; status: 200; data: GetSamplingExecuteContextData };
  "POST /review-projects/{projectId}/sampling/preview": { usecase: 'PreviewSamplingPopulation'; status: 200; data: PreviewSamplingPopulationData };
  "POST /review-projects/{projectId}/sampling/execute": { usecase: 'ExecuteSampling'; status: 201; data: ExecuteSamplingData };
  "POST /sampling-batches/{batchId}/retry": { usecase: 'RetrySamplingBatch'; status: 201; data: RetrySamplingBatchData };
  "GET /sampling-batches": { usecase: 'ListSamplingBatches'; status: 200; data: ListSamplingBatchesData };
  "GET /sampling-batches/{batchId}": { usecase: 'GetSamplingBatchDetail'; status: 200; data: GetSamplingBatchDetailData; variants: { full: GetSamplingBatchDetailFullData; metadata: GetSamplingBatchDetailMetadataData } };
  "GET /sampling-batches/{batchId}/export": { usecase: 'ExportSamplingBatchResult'; status: 200; data: ExportSamplingBatchResultData };
  "POST /score-sheets": { usecase: 'CreateScoreSheetDraft'; status: 201; data: CreateScoreSheetDraftData };
  "PUT /score-sheets/{scoreSheetId}": { usecase: 'UpdateScoreSheetDraft'; status: 200; data: UpdateScoreSheetDraftData };
  "POST /score-sheets/{scoreSheetId}/publish": { usecase: 'PublishScoreSheetVersion'; status: 200; data: PublishScoreSheetVersionData };
  "GET /score-sheets/{scoreSheetId}": { usecase: 'GetScoreSheetDetail'; status: 200; data: GetScoreSheetDetailData };
  "GET /score-sheets": { usecase: 'ListScoreSheetSummaries'; status: 200; data: ListScoreSheetSummariesData };
  "GET /score-sheets/{scoreSheetId}/sections": { usecase: 'GetScoreSheetSections'; status: 200; data: GetScoreSheetSectionsData };
  "GET /score-sheets/{scoreSheetId}/version": { usecase: 'GetScoreSheetVersion'; status: 200; data: GetScoreSheetVersionData };
}
