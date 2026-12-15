import { expect, Page, test } from '@playwright/test';
import { contractResponse, contractVariantResponse } from '../../src/app/contract/contract-fixture';
import { fullCaseDetailSample, initialReviewContextSample, rereviewContextSample } from '../../src/app/contract/contract-samples';
import {
  AssignmentAction,
  AssignmentBlockedReason,
  CaseStatus,
  GetCaseAssignmentContextData,
  InitialReviewAction,
  RereviewAction
} from '../../src/app/contract/http-contract.generated';

async function mockAssignmentCase(
  page: Page,
  options?: {
    caseId?: string;
    mode?: 'ASSIGN_INITIAL' | 'REASSIGN_INITIAL' | 'MIXED_ASSIGNMENT' | 'READONLY_BLOCKED';
    blocked?: boolean;
    blockedReason?: AssignmentBlockedReason | null;
    allowedActions?: AssignmentAction[];
    commandStatus?: number;
    onCommandRequest?: (body: unknown) => void;
  }
): Promise<void> {
  const caseId = options?.caseId ?? 'CASE-011';
  const commandStatus = options?.commandStatus ?? 200;
  let status: CaseStatus = options?.mode === 'MIXED_ASSIGNMENT' ? 'PENDING_REREVIEW' : 'SELECTED_PENDING_ASSIGNMENT';
  let mode = options?.mode ?? 'ASSIGN_INITIAL';
  let blocked = options?.blocked ?? false;
  let blockedReason = options?.blockedReason ?? null;
  let allowedActions: AssignmentAction[] = options?.allowedActions ?? (mode === 'MIXED_ASSIGNMENT' ? ['ASSIGN_REREVIEWER'] : ['ASSIGN_REVIEWER']);
  let currentReviewer: GetCaseAssignmentContextData['currentReviewer'] = null;
  const currentRereviewer: GetCaseAssignmentContextData['currentRereviewer'] = null;

  await page.route(`**/api/quality-inspection/review-cases/${caseId}/assignment-context`, async route => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(contractResponse('GET /review-cases/{caseId}/assignment-context', {
          caseId,
          projectId: 'PROJECT-001',
          projectName: '2026 年第二季品質審查',
          batchId: 'BATCH-001',
          hospitalId: 'H001',
          sourceCaseKey: 'SK-011',
          medicalRecordType: 'OUTPATIENT',
          status,
          pageMode: mode,
          blocked,
          blockedReason,
          allowedActions,
          currentReviewer,
          currentRereviewer,
          reviewerDueAt: '2026-04-20T12:00:00+08:00',
          rereviewerDueAt: mode === 'MIXED_ASSIGNMENT' ? '2026-04-26T12:00:00+08:00' : null,
          effectiveDueAt: mode === 'MIXED_ASSIGNMENT' ? '2026-04-26T12:00:00+08:00' : '2026-04-20T12:00:00+08:00'
        }))
    });
  });

  await page.route(`**/api/quality-inspection/review-cases/${caseId}/assignment-candidates?role=REVIEWER*`, async route => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(contractResponse('GET /review-cases/{caseId}/assignment-candidates', [
          {
            userId: 'reviewer-1',
            displayName: 'Dr. Reviewer One',
            displayLabel: 'reviewer-1 | Dr. Reviewer One',
            role: 'REVIEWER',
            active: true,
            selectable: true,
            blockedReason: null
          },
          {
            userId: 'reviewer-inactive',
            displayName: 'Dr. Inactive',
            displayLabel: 'reviewer-inactive | Dr. Inactive',
            role: 'REVIEWER',
            active: false,
            selectable: false,
            blockedReason: 'CANDIDATE_INACTIVE'
          }
        ]))
    });
  });

  await page.route(`**/api/quality-inspection/review-cases/${caseId}/assignment-candidates?role=REREVIEWER*`, async route => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(contractResponse('GET /review-cases/{caseId}/assignment-candidates', [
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
        ]))
    });
  });

  await page.route(`**/api/quality-inspection/review-cases/${caseId}/assign-reviewer`, async route => {
    options?.onCommandRequest?.(route.request().postDataJSON());
    if (commandStatus === 200) {
      status = 'PENDING_INITIAL_REVIEW';
      mode = 'REASSIGN_INITIAL';
      allowedActions = ['REASSIGN_REVIEWER'];
      currentReviewer = {
        userId: 'reviewer-1',
        displayName: 'Dr. Reviewer One',
        displayLabel: 'reviewer-1 | Dr. Reviewer One',
        assignedAt: '2026-04-18T09:00:00+08:00'
      };
    }
    await route.fulfill({
      status: commandStatus,
      contentType: 'application/json',
      body: JSON.stringify(commandStatus === 200
        ? contractResponse('POST /review-cases/{caseId}/assign-reviewer', null)
        : {
            success: false,
            message: 'assignment failed'
          })
    });
  });
}

async function mockInitialReviewCase(
  page: Page,
  options?: {
    caseId?: string;
    allowedActions?: InitialReviewAction[];
    commandStatus?: number;
    onReviseRequest?: (body: unknown) => void;
  }
): Promise<void> {
  const caseId = options?.caseId ?? 'CASE-012';
  await mockCaseScoreSheet(page, caseId);
  const allowedActions: InitialReviewAction[] = options?.allowedActions ?? ['REVISE_INITIAL_REVIEW'];
  const commandStatus = options?.commandStatus ?? 200;

  await page.route(`**/api/quality-inspection/review-cases/${caseId}`, async route => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(contractVariantResponse('GET /review-cases/{caseId}', 'full', fullCaseDetailSample({
          caseId,
          projectId: 'PROJECT-001',
          batchId: 'BATCH-001',
          hospitalId: 'H001',
          status: 'INITIAL_REVIEW_COMPLETED',
          reviewerId: 'reviewer-1',
          rereviewerId: 'rereviewer-1',
          medicalRecordType: 'OUTPATIENT',
          sourceCaseKey: 'SK-012',
          submissions: [],
          latestRereviewSubmissionId: null,
          projectionType: 'FULL',
          actorRole: 'REVIEWER',
          owner: true,
          initialReviewContext: initialReviewContextSample({
            pageMode: 'REVISION',
            hasDraft: false,
            hasSubmittedBase: true,
            readonly: false,
            blocked: false,
            blockedReason: null,
            scoreSheetVersionId: 'SS-001',
            allowedActions,
            basedOnVersion: {
              submissionId: 'SUB-INITIAL-002',
              revisionNo: 2,
              status: 'SUBMITTED',
              submittedAt: '2026-04-15T09:00:00+08:00'
            }
          })
        })))
    });
  });

  await page.route('**/api/quality-inspection/review-submissions/SUB-INITIAL-002', async route => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(contractVariantResponse('GET /review-submissions/{submissionId}', 'full', {
          submissionId: 'SUB-INITIAL-002',
          caseId,
          stage: 'INITIAL',
          revisionNo: 2,
          status: 'SUBMITTED',
          reviewerId: 'reviewer-1',
          answers: [
            { itemId: 'ITEM-1', answerValue: '5', derivedScore: 5 }
          ],
          comment: 'revision base comment',
          attachmentRefsJson: null,
          totalScore: 5,
          createdAt: '2026-04-15T08:00:00+08:00',
          submittedAt: '2026-04-15T09:00:00+08:00',
          maskedFields: null
        }))
    });
  });

  await page.route(`**/api/quality-inspection/review-cases/${caseId}/initial-review/submissions/SUB-INITIAL-002/revise`, async route => {
    options?.onReviseRequest?.(route.request().postDataJSON());
    await route.fulfill({
      status: commandStatus,
      contentType: 'application/json',
      body: JSON.stringify(commandStatus === 200
        ? contractResponse('POST /review-cases/{caseId}/initial-review/submissions/{submissionId}/revise', {
              newSubmissionId: 'SUB-INITIAL-003',
              oldSubmissionId: 'SUB-INITIAL-002',
              revisionNo: 3,
              totalScore: 5,
              status: 'SUBMITTED',
              stage: 'INITIAL',
              caseId
            })
        : {
            success: false,
            message: 'revise failed'
          })
    });
  });
}

/** GET /review-cases/{caseId}/score-sheet（D-101）：作業頁的題目。形狀照 specs/review-case/http.yaml。 */
async function mockCaseScoreSheet(page: Page, caseId: string): Promise<void> {
  await page.route(`**/api/quality-inspection/review-cases/${caseId}/score-sheet`, async route => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(contractResponse('GET /review-cases/{caseId}/score-sheet', {
          caseId,
          scoreSheetVersionId: 'SS-001',
          sections: [
            {
              sectionId: 'SEC-1',
              title: '病歷品質',
              items: [
                {
                  itemId: 'ITEM-1', code: 'record-complete', title: '病歷完整性', scoreType: 'RANGE',
                  maxScore: 20, weight: 1, requiredRule: 'ALWAYS_REQUIRED', conditionExpression: null
                }
              ]
            }
          ]
        }))
    });
  });
}

async function mockRereviewCase(  page: Page,
  options?: {
    caseId?: string;
    allowedActions?: RereviewAction[];
    commandStatus?: number;
    onReviseRequest?: (body: unknown) => void;
  }
): Promise<void> {
  const caseId = options?.caseId ?? 'CASE-013';
  await mockCaseScoreSheet(page, caseId);
  const allowedActions: RereviewAction[] = options?.allowedActions ?? ['REVISE_REREVIEW'];
  const commandStatus = options?.commandStatus ?? 500;

  await page.route(`**/api/quality-inspection/review-cases/${caseId}`, async route => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(contractVariantResponse('GET /review-cases/{caseId}', 'full', fullCaseDetailSample({
          caseId,
          projectId: 'PROJECT-001',
          batchId: 'BATCH-001',
          hospitalId: 'H001',
          status: 'REREVIEW_IN_PROGRESS',
          reviewerId: 'reviewer-1',
          rereviewerId: 'rereviewer-1',
          medicalRecordType: 'OUTPATIENT',
          sourceCaseKey: 'SK-013',
          submissions: [],
          latestRereviewSubmissionId: 'SUB-REREVIEW-002',
          projectionType: 'FULL',
          actorRole: 'REREVIEWER',
          owner: true,
          rereviewContext: rereviewContextSample({
            pageMode: 'REVISION',
            hasDraft: false,
            hasSubmittedBase: true,
            readonly: false,
            blocked: false,
            blockedReason: null,
            scoreSheetVersionId: 'SS-001',
            allowedActions,
            basedOnVersion: {
              submissionId: 'SUB-REREVIEW-002',
              revisionNo: 2,
              status: 'SUBMITTED',
              submittedAt: '2026-04-15T11:00:00+08:00'
            },
            initialSubmissionId: 'SUB-INITIAL-001',
            initialReviewerId: 'reviewer-1',
            initialReviewerName: null,
            // D-033：後端若誤送這些值，頁面也不得顯示
            initialTotalScore: 79,
            finalScore: 84
          })
        })))
    });
  });

  await page.route('**/api/quality-inspection/review-submissions/SUB-REREVIEW-002', async route => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(contractVariantResponse('GET /review-submissions/{submissionId}', 'full', {
          submissionId: 'SUB-REREVIEW-002',
          caseId,
          stage: 'REREVIEW',
          revisionNo: 2,
          status: 'SUBMITTED',
          reviewerId: 'rereviewer-1',
          answers: [
            { itemId: 'ITEM-1', answerValue: '4', derivedScore: 4 }
          ],
          comment: 'revise base',
          attachmentRefsJson: null,
          totalScore: 84,
          createdAt: '2026-04-15T10:00:00+08:00',
          submittedAt: '2026-04-15T11:00:00+08:00',
          maskedFields: null
        }))
    });
  });

  await page.route(`**/api/quality-inspection/review-cases/${caseId}/rereview/submissions/SUB-REREVIEW-002/revise`, async route => {
    options?.onReviseRequest?.(route.request().postDataJSON());
    await route.fulfill({
      status: commandStatus,
      contentType: 'application/json',
      body: JSON.stringify(commandStatus === 200
        ? contractResponse('POST /review-cases/{caseId}/rereview/submissions/{submissionId}/revise', {
              newSubmissionId: 'SUB-REREVIEW-003',
              oldSubmissionId: 'SUB-REREVIEW-002',
              revisionNo: 3,
              totalScore: 84,
              status: 'SUBMITTED',
              stage: 'REREVIEW',
              caseId
            })
        : {
            success: false,
            message: 'revise failed'
          })
    });
  });
}

/** 管理者看的案件詳情：一筆有效的初審提交（UI-010 §4.5.1）。形狀照 specs/review-case/http.yaml。 */
async function mockManagerCaseDetail(page: Page, caseId: string): Promise<void> {
  await mockCaseScoreSheet(page, caseId);
  await page.route(`**/api/quality-inspection/review-cases/${caseId}`, async route => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(contractVariantResponse('GET /review-cases/{caseId}', 'full', fullCaseDetailSample({
          caseId,
          projectId: 'PROJECT-001',
          batchId: 'BATCH-001',
          hospitalId: 'H001',
          status: 'PENDING_REREVIEW',
          reviewerId: 'reviewer-1',
          rereviewerId: null,
          medicalRecordType: 'OUTPATIENT',
          sourceCaseKey: 'SK-010',
          submissions: [
            {
              submissionId: 'SUB-INITIAL-001', stage: 'INITIAL', reviewerId: 'reviewer-1', status: 'SUBMITTED',
              revisionNo: 1, totalScore: 16, submittedAt: '2026-12-01T02:00:00Z'
            }
          ],
          latestRereviewSubmissionId: null,
          projectionType: 'FULL',
          actorRole: 'HOSPITAL_MANAGER',
          owner: false
        })))
    });
  });
  await page.route('**/api/quality-inspection/review-submissions/SUB-INITIAL-001', async route => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(contractVariantResponse('GET /review-submissions/{submissionId}', 'full', {
          submissionId: 'SUB-INITIAL-001', caseId, stage: 'INITIAL', revisionNo: 1, status: 'SUBMITTED',
          reviewerId: 'reviewer-1', answers: [{ itemId: 'ITEM-1', answerValue: '16', derivedScore: 16 }],
          comment: '病歷記載完整，簽章齊全。', attachmentRefsJson: null, totalScore: 16,
          createdAt: '2026-12-01T01:00:00Z', submittedAt: '2026-12-01T02:00:00Z', maskedFields: null
        }))
    });
  });
}

test.describe('Wave 5 command-flow limited wiring smoke', () => {
  test('shows the effective initial answers to a manager on the case detail page (UI-010 §4.5.1)', async ({ page }) => {
    await mockManagerCaseDetail(page, 'CASE-010');
    await page.goto('/cases/CASE-010');

    const initial = page.getByTestId('case-detail-initial-answers');
    await expect(initial).toContainText('第 1 版');
    await expect(page.getByTestId('case-detail-initial-answers-submitted-at')).toHaveText('2026-12-01 10:00');
    await expect(page.getByTestId('case-detail-initial-answers-total-score')).toHaveText('16');
    await expect(page.getByTestId('case-detail-initial-answers-comment')).toHaveText('病歷記載完整，簽章齊全。');
    await expect(initial).toContainText('病歷完整性');
    await expect(page.getByTestId('case-detail-initial-answers-item-ITEM-1-input')).toHaveValue('16');
    await expect(page.getByTestId('case-detail-initial-answers-item-ITEM-1-input')).toBeDisabled();
    await expect(page.getByTestId('case-detail-rereview-answers-none')).toHaveText('尚未提交。');
    if (process.env['QI_E2E_SCREENSHOT_DIR']) {
      await page.screenshot({ path: `${process.env['QI_E2E_SCREENSHOT_DIR']}/case-detail-manager-answers.png`, fullPage: true });
    }
  });

  test('says the actor has no permission when the case detail returns 403', async ({ page }) => {
    await page.route('**/api/quality-inspection/review-cases/CASE-403', async route => {
      await route.fulfill({
        status: 403,
        contentType: 'application/json',
        body: JSON.stringify({ success: false, error: { code: 'ACCESS_DENIED', message: 'denied' } })
      });
    });
    await page.goto('/cases/CASE-403');

    await expect(page.getByText('無權限查看此案件。')).toBeVisible();
    await expect(page.getByTestId('case-detail-back-to-list')).toBeVisible();
    await expect(page.locator('.case-detail-content')).toHaveCount(0);
  });

  test('loads /cases/:caseId/assign with backend assignment truth and candidate state', async ({ page }) => {
    await mockAssignmentCase(page);
    await page.goto('/cases/CASE-011/assign');

    await expect(page.locator('.assignment-page-title')).toHaveText('初審指派');
    await expect(page.locator('.mode-indicator-strip__label')).toHaveText('待初審指派');
    await expect(page.locator('[data-testid="reviewer-picker-slot"]')).toBeVisible();
    await expect(page.getByText('reviewer-1 | Dr. Reviewer One')).toBeVisible();
    await expect(page.getByText('此候選人目前未啟用，不能指派。')).toBeVisible();
    // D-179 第 4 點：頁面不替使用者選人，選了人之前提交按鈕不能按
    await expect(page.getByRole('button', { name: '提交初審指派' })).toBeDisabled();
    await page.getByText('reviewer-1 | Dr. Reviewer One').click();
    await expect(page.getByRole('button', { name: '提交初審指派' })).toBeEnabled();
  });

  test('executes assignment command and refetches backend truth after success', async ({ page }) => {
    let requestBody: unknown;
    await mockAssignmentCase(page, {
      onCommandRequest: body => {
        requestBody = body;
      }
    });

    await page.goto('/cases/CASE-011/assign');
    await page.getByText('reviewer-1 | Dr. Reviewer One').click(); // D-179 第 4 點：使用者自己選
    await page.getByRole('button', { name: '提交初審指派' }).click();

    expect(requestBody).toEqual({
      reviewerId: 'reviewer-1',
      dueAt: '2026-04-20T12:00:00+08:00'
    });
    await expect(page.getByText('初審指派已送出。')).toBeVisible();
    await expect(page.locator('.mode-indicator-strip__label')).toHaveText('初審改派');
    await expect(page.getByText('目前初審醫師：Dr. Reviewer One')).toBeVisible();
  });

  test('consumes backend truth and executes initial-review revise successfully', async ({ page }) => {
    let requestBody: unknown;
    await mockInitialReviewCase(page, {
      onReviseRequest: body => {
        requestBody = body;
      }
    });
    await page.goto('/cases/CASE-012/initial-review?standaloneActor=REVIEWER');

    await expect(page.locator('.initial-review-title')).toHaveText('初審作業頁');
    await expect(page.locator('.mode-indicator-strip__label')).toHaveText('REVISION');
    await expect(page.locator('[data-testid="initial-review-form-placeholder"]')).toBeVisible();
    await expect(page.locator('[data-testid="initial-review-commentary-placeholder"]')).toBeVisible();
    await expect(page.locator('[data-testid="initial-review-append-only-baseline"]')).toBeVisible();
    await expect(page.getByRole('button', { name: '提交初審修正' })).toBeEnabled();

    await expect(page.getByTestId('initial-review-item-ITEM-1')).toContainText('病歷完整性');
    await expect(page.getByTestId('initial-review-item-ITEM-1-input')).toHaveValue('5');
    await page.getByTestId('initial-review-item-ITEM-1-input').fill('8');
    await page.getByTestId('initial-review-comment-input').fill('updated from page state');

    await page.getByRole('button', { name: '提交初審修正' }).click();

    expect(requestBody).toEqual({
      answers: [{ itemId: 'ITEM-1', answerValue: '8' }],
      comment: 'updated from page state'
    });
    await expect(page.getByText('初審修正已提交。')).toBeVisible();
  });

  test('disables initial-review revise CTA when backend allowedActions removes the path', async ({ page }) => {
    await mockInitialReviewCase(page, { caseId: 'CASE-012-DISABLED', allowedActions: [] });
    await page.goto('/cases/CASE-012-DISABLED/initial-review?standaloneActor=REVIEWER');

    await expect(page.locator('.mode-indicator-strip__label')).toHaveText('REVISION');
    await expect(page.getByRole('button', { name: '提交初審修正' })).toBeDisabled();
  });

  test('shows minimal error handling when rereview revise fails', async ({ page }) => {
    let requestBody: unknown;
    await mockRereviewCase(page, {
      onReviseRequest: body => {
        requestBody = body;
      }
    });
    await page.goto('/cases/CASE-013/rereview?standaloneActor=REREVIEWER');

    await expect(page.locator('.rereview-title')).toHaveText('複審作業頁');
    await expect(page.locator('.mode-indicator-strip__label')).toHaveText('REVISION');
    await expect(page.locator('[data-testid="rereview-initial-summary-reference"]')).toBeVisible();
    await expect(page.locator('[data-testid="rereview-form-placeholder"]')).toBeVisible();
    // D-033：複審頁不顯示初審分數、最終分數與最終結論
    await expect(page.locator('[data-testid="rereview-final-decision-summary"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="rereview-initial-summary-reference"]')).not.toContainText('79');
    await expect(page.locator('body')).not.toContainText('最終分數');
    await expect(page.getByRole('button', { name: '提交複審修正' })).toBeEnabled();

    await expect(page.getByTestId('rereview-item-ITEM-1-input')).toHaveValue('4');
    await page.getByTestId('rereview-item-ITEM-1-input').fill('9');
    await page.getByTestId('rereview-comment-input').fill('revision from page state');

    await page.getByRole('button', { name: '提交複審修正' }).click();

    expect(requestBody).toEqual({
      answers: [{ itemId: 'ITEM-1', answerValue: '9' }],
      comment: 'revision from page state'
    });
    await expect(page.getByText('複審 command 執行失敗，limited wiring 僅提供最小錯誤提示。')).toBeVisible();
  });
});
