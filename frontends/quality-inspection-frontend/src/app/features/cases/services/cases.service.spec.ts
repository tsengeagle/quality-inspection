import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '@env/environment';

import { contractResponse, contractVariantResponse } from '../../../contract/contract-fixture';
import { fullCaseDetailSample, initialReviewContextSample, rereviewContextSample } from '../../../contract/contract-samples';
import { CasesService } from './cases.service';

describe('CasesService', () => {
  let service: CasesService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [CasesService]
    });

    service = TestBed.inject(CasesService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  // D-108（RC-LST-06）
  it('sends assignedToMe only when asked for the cases of the actor', () => {
    const empty = contractResponse('GET /review-cases', { content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 });

    service.getCases({ assignedToMe: true, page: 0, size: 20 }).subscribe();
    const mine = httpMock.expectOne(req => req.url === `${environment.apiBasePath}/review-cases`);
    expect(mine.request.params.get('assignedToMe')).toBe('true');
    mine.flush(empty);

    service.getCases({ page: 0, size: 20 }).subscribe();
    const all = httpMock.expectOne(req => req.url === `${environment.apiBasePath}/review-cases`);
    expect(all.request.params.has('assignedToMe')).toBeFalse();
    all.flush(empty);
  });

  // D-140（RC-LST-13）
  it('sends createdFrom and createdTo only when given', () => {
    const empty = contractResponse('GET /review-cases', { content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 });

    service.getCases({ createdFrom: '2026-12-01T00:00:00+08:00', createdTo: '2026-12-11T00:00:00+08:00', page: 0, size: 20 }).subscribe();
    const ranged = httpMock.expectOne(req => req.url === `${environment.apiBasePath}/review-cases`);
    expect(ranged.request.params.get('createdFrom')).toBe('2026-12-01T00:00:00+08:00');
    expect(ranged.request.params.get('createdTo')).toBe('2026-12-11T00:00:00+08:00');
    ranged.flush(empty);

    service.getCases({ page: 0, size: 20 }).subscribe();
    const all = httpMock.expectOne(req => req.url === `${environment.apiBasePath}/review-cases`);
    expect(all.request.params.has('createdFrom')).toBeFalse();
    all.flush(empty);
  });

  // D-138（RC-LST-11）
  it('sends dueFrom and dueTo only when given', () => {
    const empty = contractResponse('GET /review-cases', { content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 });

    service.getCases({ dueFrom: '2026-12-01T00:00:00+08:00', dueTo: '2026-12-11T00:00:00+08:00', page: 0, size: 20 }).subscribe();
    const ranged = httpMock.expectOne(req => req.url === `${environment.apiBasePath}/review-cases`);
    expect(ranged.request.params.get('dueFrom')).toBe('2026-12-01T00:00:00+08:00');
    expect(ranged.request.params.get('dueTo')).toBe('2026-12-11T00:00:00+08:00');
    ranged.flush(empty);

    service.getCases({ page: 0, size: 20 }).subscribe();
    const all = httpMock.expectOne(req => req.url === `${environment.apiBasePath}/review-cases`);
    expect(all.request.params.has('dueFrom')).toBeFalse();
    expect(all.request.params.has('dueTo')).toBeFalse();
    all.flush(empty);
  });

  // D-109（RC-LST-07）
  it('sends awaitingMyAction only when asked for the cases awaiting the actor', () => {
    const empty = contractResponse('GET /review-cases', { content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 });

    service.getCases({ awaitingMyAction: true, page: 0, size: 20 }).subscribe();
    const mine = httpMock.expectOne(req => req.url === `${environment.apiBasePath}/review-cases`);
    expect(mine.request.params.get('awaitingMyAction')).toBe('true');
    expect(mine.request.params.has('assignedToMe')).toBeFalse();
    mine.flush(empty);

    service.getCases({ page: 0, size: 20 }).subscribe();
    const all = httpMock.expectOne(req => req.url === `${environment.apiBasePath}/review-cases`);
    expect(all.request.params.has('awaitingMyAction')).toBeFalse();
    all.flush(empty);
  });

  it('maps review case list query truth from backend response', () => {
    let actual: unknown;

    service.getCases({ status: 'PENDING_INITIAL_REVIEW', page: 0, size: 20 }).subscribe(result => {
      actual = result;
    });

    const request = httpMock.expectOne(req => req.url === `${environment.apiBasePath}/review-cases`);
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('status')).toBe('PENDING_INITIAL_REVIEW');
    request.flush(contractVariantResponse('GET /review-cases', 'full', {
        content: [
          {
            caseId: 'CASE-009',
            projectId: 'PROJECT-001',
            batchId: 'BATCH-001',
            hospitalId: 'H001',
            status: 'PENDING_INITIAL_REVIEW',
            reviewerId: 'reviewer-1',
            rereviewerId: 'rereviewer-1',
            medicalRecordType: 'OUTPATIENT',
            sourceCaseKey: 'SK-001',
            createdAt: '2026-04-01T00:00:00Z',
            assignedAt: '2026-04-01T01:00:00Z',
            dueAt: '2026-04-03T15:59:00Z',
            awaitingMyAction: true,
            projectionType: 'FULL'
          }
        ],
        page: 0,
        size: 20,
        totalElements: 1,
        totalPages: 1
    }));

    expect(actual).toEqual({
      items: [
        {
          caseId: 'CASE-009',
          status: 'PENDING_INITIAL_REVIEW',
          projectionType: 'FULL',
          batchId: 'BATCH-001',
          hospitalId: 'H001',
          medicalRecordType: 'OUTPATIENT',
          sourceCaseKey: 'SK-001',
          reviewerId: 'reviewer-1',
          rereviewerId: 'rereviewer-1',
          createdAt: '2026-04-01T00:00:00Z',
          assignedAt: '2026-04-01T01:00:00Z',
          dueAt: '2026-04-03T15:59:00Z',
          awaitingMyAction: true
        }
      ],
      page: 0,
      size: 20,
      totalElements: 1,
      totalPages: 1,
      projectionType: 'FULL'
    });
  });

  // D-100（RC-LST-05）：SYSTEM_ADMIN 的列表每一列只有八欄
  it('maps the metadata list shape and leaves the missing fields undefined', () => {
    let actual: { items: unknown[]; projectionType?: string } | undefined;
    service.getCases({ page: 0, size: 20 }).subscribe(result => (actual = result));

    httpMock.expectOne(req => req.url === `${environment.apiBasePath}/review-cases`)
      .flush(contractVariantResponse('GET /review-cases', 'metadata', {
        content: [{
          caseId: 'CASE-030', batchId: 'BATCH-001', hospitalId: 'H001', status: 'PENDING_REREVIEW',
          reviewerId: 'reviewer-1', rereviewerId: null, dueAt: null, projectionType: 'METADATA_ONLY'
        }],
        page: 0, size: 20, totalElements: 1, totalPages: 1
      }));

    expect(actual?.projectionType).toBe('METADATA_ONLY');
    expect(actual?.items).toEqual([{
      caseId: 'CASE-030', status: 'PENDING_REREVIEW', projectionType: 'METADATA_ONLY', batchId: 'BATCH-001', hospitalId: 'H001',
      medicalRecordType: undefined, sourceCaseKey: undefined, reviewerId: 'reviewer-1', rereviewerId: null,
      createdAt: undefined, assignedAt: undefined, dueAt: null, awaitingMyAction: undefined
    }]);
  });

  // D-036、D-094 第 9 點：SYSTEM_ADMIN 的案件詳情只有七欄（specs/review-case/http.yaml 的 metadata 形狀）
  const metadataDetailResponse = contractVariantResponse('GET /review-cases/{caseId}', 'metadata', {
      caseId: 'CASE-020',
      caseStatus: 'REREVIEW_IN_PROGRESS',
      projectName: '品質審查專案',
      hospitalId: 'H001',
      reviewerId: 'reviewer-1',
      rereviewerId: null,
      updatedAt: '2026-11-19T09:00:00Z'
  });

  it('maps the seven-field metadata response to a metadata view model', () => {
    let actual: unknown;

    service.getCaseDetailOrMetadata('CASE-020').subscribe(result => {
      actual = result;
    });

    httpMock.expectOne(`${environment.apiBasePath}/review-cases/CASE-020`).flush(metadataDetailResponse);

    expect(actual).toEqual({
      projectionType: 'METADATA_ONLY',
      caseId: 'CASE-020',
      status: 'REREVIEW_IN_PROGRESS',
      projectName: '品質審查專案',
      hospitalId: 'H001',
      reviewerId: 'reviewer-1',
      rereviewerId: null,
      updatedAt: '2026-11-19T09:00:00Z'
    });
  });

  it('fails explicitly when a page that needs the full case detail gets the metadata response', () => {
    let error: unknown;
    let emitted = false;

    service.getCaseDetail('CASE-020').subscribe({
      next: () => { emitted = true; },
      error: e => { error = e; }
    });

    httpMock.expectOne(`${environment.apiBasePath}/review-cases/CASE-020`).flush(metadataDetailResponse);

    expect(emitted).toBeFalse();
    expect(error instanceof Error).toBeTrue();
    expect((error as Error).message).toContain('metadata');
  });

  it('fails explicitly when the case detail response is neither the full nor the metadata shape', () => {
    let error: unknown;
    let emitted = false;

    service.getCaseDetailOrMetadata('CASE-021').subscribe({
      next: () => { emitted = true; },
      error: e => { error = e; }
    });

    // 故意不合契約的回應，所以不經過 contractResponse
    httpMock.expectOne(`${environment.apiBasePath}/review-cases/CASE-021`).flush({
      success: true,
      data: { caseId: 'CASE-021', hospitalId: 'H001' }
    });

    expect(emitted).toBeFalse();
    expect(error instanceof Error).toBeTrue();
  });

  it('builds the revision history of a metadata case from caseStatus (UI-014 metadata history)', () => {
    let actual: unknown;

    service.getRevisionHistory('CASE-020').subscribe(result => {
      actual = result;
    });

    httpMock.expectOne(`${environment.apiBasePath}/review-cases/CASE-020`).flush(metadataDetailResponse);
    // RC-VIS-03、RC-VIS-05：SYSTEM_ADMIN 的歷程沒有分數與評語
    httpMock.expectOne(`${environment.apiBasePath}/review-cases/CASE-020/revision-history`).flush(contractResponse('GET /review-cases/{caseId}/revision-history', {
        caseId: 'CASE-020',
        submissions: [
          {
            submissionId: 'SUB-001',
            stage: 'INITIAL',
            reviewerId: 'reviewer-1',
            status: 'SUBMITTED',
            revisionNo: 1,
            totalScore: null,
            comment: null,
            submittedAt: '2026-11-19T08:00:00Z',
            supersededBySubmissionId: null
          }
          // D-119：歷程只列送出過的提交，沒有草稿
        ]
    }));

    expect(actual).toEqual({
      caseId: 'CASE-020',
      status: 'REREVIEW_IN_PROGRESS',
      actorRole: null,
      projectionType: 'METADATA_ONLY',
      revisions: [
        {
          submissionId: 'SUB-001',
          stage: 'INITIAL',
          reviewerId: 'reviewer-1',
          status: 'SUBMITTED',
          revisionNo: 1,
          totalScore: null,
          comment: null,
          submittedAt: '2026-11-19T08:00:00Z',
          supersededBySubmissionId: null,
          isCurrentEffective: true
        }
      ]
    });
  });

  it('merges case detail truth and revision history truth for UI-014', () => {
    let actual: unknown;

    service.getRevisionHistory('CASE-014').subscribe(result => {
      actual = result;
    });

    const detailRequest = httpMock.expectOne(`${environment.apiBasePath}/review-cases/CASE-014`);
    expect(detailRequest.request.method).toBe('GET');
    detailRequest.flush(contractVariantResponse('GET /review-cases/{caseId}', 'full', fullCaseDetailSample({
        caseId: 'CASE-014',
        status: 'CLOSED',
        rereviewerId: 'rereviewer-1',
        sourceCaseKey: 'SK-014',
        latestRereviewSubmissionId: 'SUB-002',
        actorRole: 'REREVIEWER',
        owner: true
    })));

    const historyRequest = httpMock.expectOne(`${environment.apiBasePath}/review-cases/CASE-014/revision-history`);
    expect(historyRequest.request.method).toBe('GET');
    const history = contractResponse('GET /review-cases/{caseId}/revision-history', {
        caseId: 'CASE-014',
        submissions: [
          {
            submissionId: 'SUB-001',
            stage: 'INITIAL',
            reviewerId: 'reviewer-1',
            status: 'SUPERSEDED',
            revisionNo: 1,
            totalScore: 80,
            comment: 'initial comment',
            submittedAt: '2026-04-01T00:00:00Z',
            supersededBySubmissionId: 'SUB-002'
          },
          {
            submissionId: 'SUB-002',
            stage: 'REREVIEW',
            reviewerId: 'rereviewer-1',
            status: 'SUBMITTED',
            revisionNo: 2,
            totalScore: 85,
            comment: null,
            submittedAt: '2026-04-02T00:00:00Z',
            supersededBySubmissionId: null
          }
        ]
    });
    // 舊版後端曾帶 hasExceptionEntry（契約沒有這個欄位，所以另外加上）；
    // D-032 撤銷 CLOSED 複審 revision 例外，view model 不得再帶出
    historyRequest.flush({ ...history, data: { ...history.data, hasExceptionEntry: true } });

    expect(actual).toEqual({
      caseId: 'CASE-014',
      status: 'CLOSED',
      actorRole: 'REREVIEWER',
      projectionType: 'FULL',
      revisions: [
        {
          submissionId: 'SUB-001',
          stage: 'INITIAL',
          reviewerId: 'reviewer-1',
          status: 'SUPERSEDED',
          revisionNo: 1,
          totalScore: 80,
          comment: 'initial comment',
          submittedAt: '2026-04-01T00:00:00Z',
          supersededBySubmissionId: 'SUB-002',
          isCurrentEffective: false
        },
        {
          submissionId: 'SUB-002',
          stage: 'REREVIEW',
          reviewerId: 'rereviewer-1',
          status: 'SUBMITTED',
          revisionNo: 2,
          totalScore: 85,
          comment: null,
          submittedAt: '2026-04-02T00:00:00Z',
          supersededBySubmissionId: null,
          isCurrentEffective: true
        }
      ]
    });
  });

  it('maps Wave 5 initial/rereview bootstrap truth from case detail response', () => {
    let actual: unknown;

    service.getCaseDetail('CASE-012').subscribe(result => {
      actual = result;
    });

    const request = httpMock.expectOne(`${environment.apiBasePath}/review-cases/CASE-012`);
    expect(request.request.method).toBe('GET');
    request.flush(contractVariantResponse('GET /review-cases/{caseId}', 'full', fullCaseDetailSample({
        caseId: 'CASE-012',
        status: 'REREVIEW_IN_PROGRESS',
        rereviewerId: 'rereviewer-1',
        sourceCaseKey: 'SK-012',
        submissions: [
          {
            submissionId: 'SUB-INITIAL-001',
            stage: 'INITIAL',
            reviewerId: 'reviewer-1',
            status: 'SUBMITTED',
            revisionNo: 1,
            totalScore: 88,
            submittedAt: '2026-04-01T00:00:00Z'
          }
        ],
        latestRereviewSubmissionId: 'SUB-REREVIEW-001',
        actorRole: 'REREVIEWER',
        owner: true,
        initialReviewContext: initialReviewContextSample({
          pageMode: 'REVISION',
          hasDraft: false,
          hasSubmittedBase: true,
          readonly: false,
          blocked: false,
          blockedReason: null,
          scoreSheetVersionId: 'SS-001',
          allowedActions: ['REVISE_INITIAL_REVIEW'],
          currentSubmission: {
            submissionId: 'SUB-INITIAL-001',
            revisionNo: 1,
            status: 'SUBMITTED',
            submittedAt: '2026-04-01T00:00:00Z'
          },
          editableSubmission: null,
          basedOnVersion: {
            submissionId: 'SUB-INITIAL-001',
            revisionNo: 1,
            status: 'SUBMITTED',
            submittedAt: '2026-04-01T00:00:00Z'
          }
        }),
        rereviewContext: rereviewContextSample({
          pageMode: 'EDIT_DRAFT',
          hasDraft: true,
          hasSubmittedBase: true,
          closedRevisionException: false,
          readonly: false,
          blocked: false,
          blockedReason: null,
          scoreSheetVersionId: 'SS-001',
          allowedActions: ['SAVE_REREVIEW_DRAFT', 'SUBMIT_REREVIEW'],
          currentSubmission: {
            submissionId: 'SUB-REREVIEW-001',
            revisionNo: 1,
            status: 'DRAFT',
            submittedAt: null
          },
          editableSubmission: {
            submissionId: 'SUB-REREVIEW-001',
            revisionNo: 1,
            status: 'DRAFT',
            submittedAt: null
          },
          basedOnVersion: {
            submissionId: 'SUB-REREVIEW-BASE-001',
            revisionNo: 1,
            status: 'SUBMITTED',
            submittedAt: '2026-04-01T01:00:00Z'
          },
          initialSubmissionId: 'SUB-INITIAL-001',
          initialSubmissionRevisionNo: 1,
          initialReviewerId: 'reviewer-1',
          initialReviewerName: null,
          initialTotalScore: 88,
          initialSubmittedAt: '2026-04-01T00:00:00Z',
          finalScore: 91
        })
    })));

    expect(actual).toEqual({
      caseId: 'CASE-012',
      status: 'REREVIEW_IN_PROGRESS',
      projectionType: 'FULL',
      actorRole: 'REREVIEWER',
      isOwner: true,
      batchId: 'BATCH-001',
      hospitalId: 'H001',
      reviewerId: 'reviewer-1',
      rereviewerId: 'rereviewer-1',
      medicalRecordType: 'OUTPATIENT',
      sourceCaseKey: 'SK-012',
      initialReviewScore: null,
      finalScore: null,
      createdAt: null,
      assignedAt: null,
      dueAt: null,
      closedAt: null,
      cancelledAt: null,
      submissions: [
        {
          submissionId: 'SUB-INITIAL-001',
          stage: 'INITIAL',
          reviewerId: 'reviewer-1',
          status: 'SUBMITTED',
          revisionNo: 1,
          totalScore: 88,
          comment: undefined,
          submittedAt: '2026-04-01T00:00:00Z',
          supersededBySubmissionId: undefined,
          isCurrentEffective: true
        }
      ],
      latestRereviewSubmissionId: 'SUB-REREVIEW-001',
      initialReviewContext: {
        pageMode: 'REVISION',
        hasDraft: false,
        hasSubmittedBase: true,
        readonly: false,
        blocked: false,
        blockedReason: null,
        scoreSheetVersionId: 'SS-001',
        allowedActions: ['REVISE_INITIAL_REVIEW'],
        currentSubmission: {
          submissionId: 'SUB-INITIAL-001',
          version: 1,
          status: 'SUBMITTED',
          submittedAt: '2026-04-01T00:00:00Z'
        },
        editableSubmission: undefined,
        basedOnVersion: {
          submissionId: 'SUB-INITIAL-001',
          version: 1,
          status: 'SUBMITTED',
          submittedAt: '2026-04-01T00:00:00Z'
        }
      },
      rereviewContext: {
        pageMode: 'EDIT_DRAFT',
        hasDraft: true,
        hasSubmittedBase: true,
        readonly: false,
        blocked: false,
        blockedReason: null,
        scoreSheetVersionId: 'SS-001',
        allowedActions: ['SAVE_REREVIEW_DRAFT', 'SUBMIT_REREVIEW'],
        currentSubmission: {
          submissionId: 'SUB-REREVIEW-001',
          version: 1,
          status: 'DRAFT',
          submittedAt: undefined
        },
        editableSubmission: {
          submissionId: 'SUB-REREVIEW-001',
          version: 1,
          status: 'DRAFT',
          submittedAt: undefined
        },
        basedOnVersion: {
          submissionId: 'SUB-REREVIEW-BASE-001',
          version: 1,
          status: 'SUBMITTED',
          submittedAt: '2026-04-01T01:00:00Z'
        },
        initialSubmissionId: 'SUB-INITIAL-001',
        initialSubmissionRevisionNo: 1,
        initialReviewerId: 'reviewer-1',
        initialReviewerName: null,
        initialSubmittedAt: '2026-04-01T00:00:00Z'
      }
    });
    // D-033：複審頁的快取不得保留初審分數或可反推初審分數的值，即使後端回傳了也一樣。
    const rereviewContext = (actual as { rereviewContext: Record<string, unknown> }).rereviewContext;
    for (const field of ['initialTotalScore', 'finalScore', 'closedRevisionException']) {
      expect(field in rereviewContext).withContext(field).toBeFalse();
    }
  });

  it('maps submission detail truth for minimal command payload reuse', () => {
    let actual: unknown;

    service.getSubmissionDetail('SUB-INITIAL-001').subscribe(result => {
      actual = result;
    });

    const request = httpMock.expectOne(`${environment.apiBasePath}/review-submissions/SUB-INITIAL-001`);
    expect(request.request.method).toBe('GET');
    request.flush(contractVariantResponse('GET /review-submissions/{submissionId}', 'full', {
        submissionId: 'SUB-INITIAL-001',
        caseId: 'CASE-012',
        stage: 'INITIAL',
        revisionNo: 1,
        status: 'DRAFT',
        reviewerId: 'reviewer-1',
        answers: [
          { itemId: 'ITEM-1', answerValue: 'Y', derivedScore: 5 }
        ],
        comment: 'draft comment',
        attachmentRefsJson: null,
        totalScore: 5,
        createdAt: '2026-04-01T00:00:00Z',
        submittedAt: null,
        maskedFields: null
      }));

    expect(actual).toEqual({
      submissionId: 'SUB-INITIAL-001',
      caseId: 'CASE-012',
      stage: 'INITIAL',
      revisionNo: 1,
      status: 'DRAFT',
      reviewerId: 'reviewer-1',
      answers: [
        { itemId: 'ITEM-1', answerValue: 'Y', derivedScore: 5 }
      ],
      comment: 'draft comment',
      attachmentRefsJson: null,
      totalScore: 5,
      createdAt: '2026-04-01T00:00:00Z',
      submittedAt: null,
      maskedFields: []
    });
  });

  // RC-SBV-02、RC-SBV-03：遮罩與白名單形狀沒有作答明細，不能當成 full 形狀讀
  it('maps the masked and whitelist submission detail shapes without answers', () => {
    const actual: Array<{ answers: unknown[]; comment?: unknown; totalScore?: unknown; maskedFields: string[] }> = [];
    service.getSubmissionDetail('SUB-MASKED').subscribe(result => actual.push(result));
    service.getSubmissionDetail('SUB-WHITELIST').subscribe(result => actual.push(result));

    httpMock.expectOne(`${environment.apiBasePath}/review-submissions/SUB-MASKED`)
      .flush(contractVariantResponse('GET /review-submissions/{submissionId}', 'masked', {
        submissionId: 'SUB-MASKED', caseId: 'CASE-012', stage: 'INITIAL', revisionNo: 1, status: 'SUBMITTED',
        reviewerId: 'reviewer-1', answers: null, comment: null, attachmentRefsJson: null, totalScore: null,
        createdAt: '2026-04-01T00:00:00Z', submittedAt: '2026-04-01T01:00:00Z',
        maskedFields: ['answers', 'comment', 'totalScore']
      }));
    httpMock.expectOne(`${environment.apiBasePath}/review-submissions/SUB-WHITELIST`)
      .flush(contractVariantResponse('GET /review-submissions/{submissionId}', 'whitelist', {
        submissionId: 'SUB-WHITELIST', caseId: 'CASE-012', stage: 'INITIAL', revisionNo: 1, status: 'SUBMITTED',
        reviewerId: 'reviewer-1', submittedAt: '2026-04-01T01:00:00Z',
        maskedFields: ['answers', 'comment', 'totalScore']
      }));

    expect(actual.length).toBe(2);
    expect(actual[0].answers).toEqual([]);
    expect(actual[0].maskedFields).toEqual(['answers', 'comment', 'totalScore']);
    expect(actual[1].answers).toEqual([]);
    expect(actual[1].maskedFields).toEqual(['answers', 'comment', 'totalScore']);
  });

  it('maps initial-review command endpoints and payloads', () => {
    const savePayload = {
      answers: [{ itemId: 'ITEM-1', answerValue: 'Y' }],
      comment: 'save draft'
    };
    const revisePayload = {
      answers: [{ itemId: 'ITEM-2', answerValue: 'N' }],
      comment: 'revise comment'
    };
    const actual: unknown[] = [];

    service.startInitialReview('CASE-012').subscribe(result => actual.push(result));
    service.saveInitialReviewDraft('CASE-012', savePayload).subscribe(result => actual.push(result));
    service.submitInitialReview('CASE-012').subscribe(result => actual.push(result));
    service.reviseInitialReview('CASE-012', 'SUB-INITIAL-001', revisePayload).subscribe(result => actual.push(result));

    const startRequest = httpMock.expectOne(`${environment.apiBasePath}/review-cases/CASE-012/initial-review/start`);
    expect(startRequest.request.method).toBe('POST');
    expect(startRequest.request.body).toEqual({});
    startRequest.flush(contractResponse('POST /review-cases/{caseId}/initial-review/start', { submissionId: 'SUB-START-001' }));

    const saveRequest = httpMock.expectOne(`${environment.apiBasePath}/review-cases/CASE-012/initial-review/draft`);
    expect(saveRequest.request.method).toBe('POST');
    expect(saveRequest.request.body).toEqual(savePayload);
    saveRequest.flush(contractResponse('POST /review-cases/{caseId}/initial-review/draft', { submissionId: 'SUB-DRAFT-001', status: 'DRAFT', stage: 'INITIAL', totalScore: 5 }));

    const submitRequest = httpMock.expectOne(`${environment.apiBasePath}/review-cases/CASE-012/initial-review/submit`);
    expect(submitRequest.request.method).toBe('POST');
    expect(submitRequest.request.body).toEqual({});
    submitRequest.flush(contractResponse('POST /review-cases/{caseId}/initial-review/submit', {
        submissionId: 'SUB-DRAFT-001',
        status: 'SUBMITTED',
        caseId: 'CASE-012',
        caseStatus: 'PENDING_REREVIEW',
        totalScore: 91
      }));

    const reviseRequest = httpMock.expectOne(`${environment.apiBasePath}/review-cases/CASE-012/initial-review/submissions/SUB-INITIAL-001/revise`);
    expect(reviseRequest.request.method).toBe('POST');
    expect(reviseRequest.request.body).toEqual(revisePayload);
    reviseRequest.flush(contractResponse('POST /review-cases/{caseId}/initial-review/submissions/{submissionId}/revise', {
        newSubmissionId: 'SUB-INITIAL-002',
        oldSubmissionId: 'SUB-INITIAL-001',
        revisionNo: 2,
        totalScore: 93,
        status: 'SUBMITTED',
        stage: 'INITIAL',
        caseId: 'CASE-012'
      }));

    expect(actual).toEqual([
      { submissionId: 'SUB-START-001' },
      { submissionId: 'SUB-DRAFT-001', status: 'DRAFT', stage: 'INITIAL', totalScore: 5 },
      {
        submissionId: 'SUB-DRAFT-001',
        caseId: 'CASE-012',
        caseStatus: 'PENDING_REREVIEW',
        status: 'SUBMITTED',
        totalScore: 91
      },
      {
        caseId: 'CASE-012',
        status: 'SUBMITTED',
        stage: 'INITIAL',
        totalScore: 93,
        revisionNo: 2,
        oldSubmissionId: 'SUB-INITIAL-001',
        newSubmissionId: 'SUB-INITIAL-002',
        submissionId: 'SUB-INITIAL-002'
      }
    ]);
  });

  it('maps rereview command endpoints and payloads', () => {
    const draftPayload = {
      submissionId: 'SUB-REREVIEW-001',
      answers: [{ itemId: 'ITEM-1', answerValue: 'Y' }],
      comment: 'draft comment',
      totalScore: 88
    };
    const submitPayload = {
      submissionId: 'SUB-REREVIEW-001',
      answers: [{ itemId: 'ITEM-1', answerValue: 'Y' }],
      comment: 'submit comment'
    };
    const revisePayload = {
      answers: [{ itemId: 'ITEM-1', answerValue: 'N' }],
      comment: 'revise comment'
    };
    const actual: unknown[] = [];

    service.startRereview('CASE-013').subscribe(result => actual.push(result));
    service.saveRereviewDraft('CASE-013', draftPayload).subscribe(result => actual.push(result));
    service.submitRereview('CASE-013', submitPayload).subscribe(result => actual.push(result));
    service.reviseRereview('CASE-013', 'SUB-REREVIEW-001', revisePayload).subscribe(result => actual.push(result));

    const startRequest = httpMock.expectOne(`${environment.apiBasePath}/review-cases/CASE-013/start-rereview`);
    expect(startRequest.request.method).toBe('POST');
    expect(startRequest.request.body).toEqual({});
    startRequest.flush(contractVariantResponse('POST /review-cases/{caseId}/start-rereview', 'after', { submissionId: 'SUB-REREVIEW-001' }));

    const saveRequest = httpMock.expectOne(`${environment.apiBasePath}/review-cases/CASE-013/rereview/draft`);
    expect(saveRequest.request.method).toBe('POST');
    expect(saveRequest.request.body).toEqual(draftPayload);
    saveRequest.flush(contractResponse('POST /review-cases/{caseId}/rereview/draft', { submissionId: 'SUB-REREVIEW-001', status: 'DRAFT', stage: 'REREVIEW', totalScore: 88 }));

    const submitRequest = httpMock.expectOne(`${environment.apiBasePath}/review-cases/CASE-013/rereview/submit`);
    expect(submitRequest.request.method).toBe('POST');
    expect(submitRequest.request.body).toEqual(submitPayload);
    expect(submitRequest.request.body.totalScore).toBeUndefined();
    submitRequest.flush(contractResponse('POST /review-cases/{caseId}/rereview/submit', {
        submissionId: 'SUB-REREVIEW-001',
        status: 'SUBMITTED',
        caseId: 'CASE-013',
        caseStatus: 'REREVIEW_IN_PROGRESS'
      }));

    const reviseRequest = httpMock.expectOne(`${environment.apiBasePath}/review-cases/CASE-013/rereview/submissions/SUB-REREVIEW-001/revise`);
    expect(reviseRequest.request.method).toBe('POST');
    expect(reviseRequest.request.body).toEqual(revisePayload);
    reviseRequest.flush(contractResponse('POST /review-cases/{caseId}/rereview/submissions/{submissionId}/revise', {
        newSubmissionId: 'SUB-REREVIEW-002',
        oldSubmissionId: 'SUB-REREVIEW-001',
        revisionNo: 2,
        totalScore: 84,
        status: 'SUBMITTED',
        stage: 'REREVIEW',
        caseId: 'CASE-013'
      }));

    expect(actual).toEqual([
      { caseId: 'CASE-013' },
      { submissionId: 'SUB-REREVIEW-001', status: 'DRAFT', stage: 'REREVIEW', totalScore: 88 },
      {
        submissionId: 'SUB-REREVIEW-001',
        caseId: 'CASE-013',
        caseStatus: 'REREVIEW_IN_PROGRESS',
        status: 'SUBMITTED'
      },
      {
        caseId: 'CASE-013',
        status: 'SUBMITTED',
        stage: 'REREVIEW',
        totalScore: 84,
        revisionNo: 2,
        oldSubmissionId: 'SUB-REREVIEW-001',
        newSubmissionId: 'SUB-REREVIEW-002',
        submissionId: 'SUB-REREVIEW-002'
      }
    ]);
  });

  // D-148 第 3 點：過渡期間程式可能還是回 data: null（before 形狀）；開始複審不讀回應的內容
  it('starts rereview the same way when the response has no submissionId', () => {
    const actual: unknown[] = [];
    service.startRereview('CASE-013').subscribe(result => actual.push(result));

    httpMock.expectOne(`${environment.apiBasePath}/review-cases/CASE-013/start-rereview`)
      .flush(contractVariantResponse('POST /review-cases/{caseId}/start-rereview', 'before', null));

    expect(actual).toEqual([{ caseId: 'CASE-013' }]);
  });

  it('maps assignment context and candidate lookup truth for UI-011', () => {
    const actual: unknown[] = [];

    service.getAssignmentContext('CASE-011').subscribe(result => actual.push(result));
    service.getAssignmentCandidates('CASE-011', 'REREVIEWER', 'Reviewer').subscribe(result => actual.push(result));

    const contextRequest = httpMock.expectOne(`${environment.apiBasePath}/review-cases/CASE-011/assignment-context`);
    expect(contextRequest.request.method).toBe('GET');
    contextRequest.flush(contractResponse('GET /review-cases/{caseId}/assignment-context', {
        caseId: 'CASE-011',
        projectId: 'PROJECT-001',
        projectName: '2026 年第二季品質審查',
        batchId: 'BATCH-001',
        hospitalId: 'H001',
        sourceCaseKey: 'SRC-CASE-001',
        medicalRecordType: 'OUTPATIENT',
        status: 'PENDING_REREVIEW',
        pageMode: 'MIXED_ASSIGNMENT',
        blocked: false,
        blockedReason: null,
        allowedActions: ['ASSIGN_REREVIEWER'],
        currentReviewer: {
          userId: 'reviewer-1',
          displayName: 'Dr. Reviewer One',
          displayLabel: 'reviewer-1 | Dr. Reviewer One',
          assignedAt: '2026-04-18T01:00:00Z'
        },
        currentRereviewer: null,
        reviewerDueAt: '2026-04-20T04:00:00Z',
        rereviewerDueAt: '2026-04-26T04:00:00Z',
        effectiveDueAt: '2026-04-26T04:00:00Z'
      }));

    const candidateRequest = httpMock.expectOne(req => req.url === `${environment.apiBasePath}/review-cases/CASE-011/assignment-candidates`);
    expect(candidateRequest.request.method).toBe('GET');
    expect(candidateRequest.request.params.get('role')).toBe('REREVIEWER');
    expect(candidateRequest.request.params.get('keyword')).toBe('Reviewer');
    candidateRequest.flush(contractResponse('GET /review-cases/{caseId}/assignment-candidates', [
        {
          userId: 'rereviewer-1',
          displayName: 'Dr. ReReviewer One',
          displayLabel: 'rereviewer-1 | Dr. ReReviewer One',
          role: 'REREVIEWER',
          active: true,
          selectable: true,
          blockedReason: null
        },
        {
          userId: 'reviewer-1',
          displayName: 'Dr. Reviewer One',
          displayLabel: 'reviewer-1 | Dr. Reviewer One',
          role: 'REREVIEWER',
          active: true,
          selectable: false,
          blockedReason: 'REREVIEWER_SAME_AS_REVIEWER'
        }
      ]));

    expect(actual).toEqual([
      {
        caseId: 'CASE-011',
        projectId: 'PROJECT-001',
        projectName: '2026 年第二季品質審查',
        batchId: 'BATCH-001',
        hospitalId: 'H001',
        sourceCaseKey: 'SRC-CASE-001',
        medicalRecordType: 'OUTPATIENT',
        status: 'PENDING_REREVIEW',
        pageMode: 'MIXED_ASSIGNMENT',
        blocked: false,
        blockedReason: null,
        allowedActions: ['ASSIGN_REREVIEWER'],
        currentReviewer: {
          userId: 'reviewer-1',
          displayName: 'Dr. Reviewer One',
          displayLabel: 'reviewer-1 | Dr. Reviewer One',
          assignedAt: '2026-04-18T01:00:00Z'
        },
        currentRereviewer: undefined,
        reviewerDueAt: '2026-04-20T04:00:00Z',
        rereviewerDueAt: '2026-04-26T04:00:00Z',
        effectiveDueAt: '2026-04-26T04:00:00Z'
      },
      [
        {
          userId: 'rereviewer-1',
          displayName: 'Dr. ReReviewer One',
          displayLabel: 'rereviewer-1 | Dr. ReReviewer One',
          role: 'REREVIEWER',
          active: true,
          selectable: true,
          blockedReason: null
        },
        {
          userId: 'reviewer-1',
          displayName: 'Dr. Reviewer One',
          displayLabel: 'reviewer-1 | Dr. Reviewer One',
          role: 'REREVIEWER',
          active: true,
          selectable: false,
          blockedReason: 'REREVIEWER_SAME_AS_REVIEWER'
        }
      ]
    ]);
  });

  it('maps assignment command endpoints and payloads', () => {
    const reviewerPayload = {
      reviewerId: 'reviewer-1',
      dueAt: '2026-04-20T04:00:00Z'
    };
    const rereviewerPayload = {
      rereviewerId: 'rereviewer-1',
      dueAt: '2026-04-26T04:00:00Z'
    };
    const actual: unknown[] = [];

    service.assignReviewer('CASE-011', reviewerPayload).subscribe(result => actual.push(result));
    service.reassignReviewer('CASE-011', reviewerPayload).subscribe(result => actual.push(result));
    service.assignRereviewer('CASE-011', rereviewerPayload).subscribe(result => actual.push(result));
    service.reassignRereviewer('CASE-011', rereviewerPayload).subscribe(result => actual.push(result));

    const assignReviewerRequest = httpMock.expectOne(`${environment.apiBasePath}/review-cases/CASE-011/assign-reviewer`);
    expect(assignReviewerRequest.request.method).toBe('POST');
    expect(assignReviewerRequest.request.body).toEqual(reviewerPayload);
    assignReviewerRequest.flush(contractResponse('POST /review-cases/{caseId}/assign-reviewer', null));

    const reassignReviewerRequest = httpMock.expectOne(`${environment.apiBasePath}/review-cases/CASE-011/reassign-reviewer`);
    expect(reassignReviewerRequest.request.method).toBe('POST');
    expect(reassignReviewerRequest.request.body).toEqual(reviewerPayload);
    reassignReviewerRequest.flush(contractResponse('POST /review-cases/{caseId}/reassign-reviewer', null));

    const assignRereviewerRequest = httpMock.expectOne(`${environment.apiBasePath}/review-cases/CASE-011/assign-rereviewer`);
    expect(assignRereviewerRequest.request.method).toBe('POST');
    expect(assignRereviewerRequest.request.body).toEqual(rereviewerPayload);
    assignRereviewerRequest.flush(contractResponse('POST /review-cases/{caseId}/assign-rereviewer', null));

    const reassignRereviewerRequest = httpMock.expectOne(`${environment.apiBasePath}/review-cases/CASE-011/reassign-rereviewer`);
    expect(reassignRereviewerRequest.request.method).toBe('POST');
    expect(reassignRereviewerRequest.request.body).toEqual(rereviewerPayload);
    reassignRereviewerRequest.flush(contractResponse('POST /review-cases/{caseId}/reassign-rereviewer', null));

    expect(actual).toEqual([
      { caseId: 'CASE-011' },
      { caseId: 'CASE-011' },
      { caseId: 'CASE-011' },
      { caseId: 'CASE-011' }
    ]);
  });

  // D-038、D-044：草稿沒有變更時，後端回 409 NO_CHANGES；前端視為「已是最新」，不當成錯誤
  it('treats 409 NO_CHANGES on draft save as already up to date', () => {
    const results: unknown[] = [];
    const errors: unknown[] = [];

    service.saveInitialReviewDraft('CASE-012', { answers: [], comment: 'same' })
      .subscribe({ next: r => results.push(r), error: e => errors.push(e) });
    service.saveRereviewDraft('CASE-013', { submissionId: 'SUB-REREVIEW-001', answers: [], comment: 'same' })
      .subscribe({ next: r => results.push(r), error: e => errors.push(e) });

    const noChanges = { success: false, error: { code: 'NO_CHANGES', message: 'Draft content is unchanged' } };
    httpMock.expectOne(`${environment.apiBasePath}/review-cases/CASE-012/initial-review/draft`)
      .flush(noChanges, { status: 409, statusText: 'Conflict' });
    httpMock.expectOne(`${environment.apiBasePath}/review-cases/CASE-013/rereview/draft`)
      .flush(noChanges, { status: 409, statusText: 'Conflict' });

    expect(errors).toEqual([]);
    expect(results).toEqual([{ noChanges: true }, { noChanges: true }]);
  });

  it('posts the initial-review fix command without a body and maps the response (D-054)', () => {
    const actual: unknown[] = [];
    service.fixInitialReview('CASE-012', 'SUB-INITIAL-002').subscribe(result => actual.push(result));

    const request = httpMock.expectOne(`${environment.apiBasePath}/review-cases/CASE-012/initial-review/submissions/SUB-INITIAL-002/fix`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({});
    request.flush(contractResponse('POST /review-cases/{caseId}/initial-review/submissions/{submissionId}/fix', { caseId: 'CASE-012', caseStatus: 'PENDING_REREVIEW', submissionId: 'SUB-INITIAL-002', fixedAt: '2026-11-17T01:00:00Z' }));

    expect(actual).toEqual([{
      caseId: 'CASE-012', caseStatus: 'PENDING_REREVIEW', submissionId: 'SUB-INITIAL-002', fixedAt: '2026-11-17T01:00:00Z'
    }]);
  });

  it('posts the rereview close command without a body and maps the response (D-053)', () => {
    const actual: unknown[] = [];
    service.closeRereview('CASE-013', 'SUB-REREVIEW-002').subscribe(result => actual.push(result));

    const request = httpMock.expectOne(`${environment.apiBasePath}/review-cases/CASE-013/rereview/submissions/SUB-REREVIEW-002/close`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({});
    request.flush(contractResponse('POST /review-cases/{caseId}/rereview/submissions/{submissionId}/close', { caseId: 'CASE-013', caseStatus: 'CLOSED', submissionId: 'SUB-REREVIEW-002' }));

    expect(actual).toEqual([{ caseId: 'CASE-013', caseStatus: 'CLOSED', submissionId: 'SUB-REREVIEW-002' }]);
  });

  it('keeps other draft save conflicts as errors', () => {
    const results: unknown[] = [];
    const errors: unknown[] = [];

    service.saveInitialReviewDraft('CASE-012', { answers: [], comment: 'x' })
      .subscribe({ next: r => results.push(r), error: e => errors.push(e) });

    httpMock.expectOne(`${environment.apiBasePath}/review-cases/CASE-012/initial-review/draft`)
      .flush({ success: false, error: { code: 'SUBMISSION_NOT_DRAFT', message: 'x' } }, { status: 409, statusText: 'Conflict' });

    expect(results).toEqual([]);
    expect(errors.length).toBe(1);
  });

  // D-101：審查醫師作答時的題目（specs/review-case/http.yaml 的 GetReviewCaseScoreSheet）
  it('reads the score sheet of a case and keeps a null condition as null', () => {
    let actual: unknown;
    service.getCaseScoreSheet('CASE-012').subscribe(result => (actual = result));

    const request = httpMock.expectOne(`${environment.apiBasePath}/review-cases/CASE-012/score-sheet`);
    expect(request.request.method).toBe('GET');
    request.flush(contractResponse('GET /review-cases/{caseId}/score-sheet', {
        caseId: 'CASE-012',
        scoreSheetVersionId: 'SS-001',
        sections: [{
          sectionId: 'S1',
          title: '病歷品質',
          items: [
            { itemId: 'I1', code: 'c1', title: '完整性', scoreType: 'FIXED', maxScore: 20, weight: 1, requiredRule: 'ALWAYS_REQUIRED', conditionExpression: null },
            { itemId: 'I2', code: 'c2', title: '簽章', scoreType: 'RANGE', maxScore: 20, weight: 0.5, requiredRule: 'CONDITIONAL', conditionExpression: 'inpatient' }
          ]
        }]
      }));

    expect(actual).toEqual({
      caseId: 'CASE-012',
      scoreSheetVersionId: 'SS-001',
      sections: [{
        sectionId: 'S1',
        title: '病歷品質',
        items: [
          { itemId: 'I1', code: 'c1', title: '完整性', scoreType: 'FIXED', maxScore: 20, weight: 1, requiredRule: 'ALWAYS_REQUIRED', conditionExpression: null },
          { itemId: 'I2', code: 'c2', title: '簽章', scoreType: 'RANGE', maxScore: 20, weight: 0.5, requiredRule: 'CONDITIONAL', conditionExpression: 'inpatient' }
        ]
      }]
    });
  });
});
