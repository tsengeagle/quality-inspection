import { dueAtText, dueAtTextInStage, INITIAL_STAGE_STATUSES, REREVIEW_STAGE_STATUSES } from './case-due-date';

// D-111
describe('case due date text', () => {
  it('shows dueAt in Taipei time and a dash when there is none', () => {
    expect(dueAtText('2026-12-31T04:00:00Z')).toBe('2026-12-31 12:00');
    expect(dueAtText(null)).toBe('—');
    expect(dueAtText(undefined)).toBe('—');
  });

  it('shows dueAt on the initial-review page only in the initial stage', () => {
    for (const status of ['PENDING_INITIAL_REVIEW', 'INITIAL_REVIEW_IN_PROGRESS']) {
      expect(dueAtTextInStage(status, '2026-12-31T04:00:00Z', INITIAL_STAGE_STATUSES)).withContext(status).toBe('2026-12-31 12:00');
    }
    for (const status of ['INITIAL_REVIEW_COMPLETED', 'PENDING_REREVIEW', 'REREVIEW_IN_PROGRESS', 'RETURNED', 'CLOSED', 'CANCELLED']) {
      expect(dueAtTextInStage(status, '2026-12-31T04:00:00Z', INITIAL_STAGE_STATUSES)).withContext(status).toBe('—');
    }
  });

  it('shows dueAt on the rereview page only in the rereview stage', () => {
    for (const status of ['PENDING_REREVIEW', 'REREVIEW_IN_PROGRESS']) {
      expect(dueAtTextInStage(status, '2026-06-30T04:00:00Z', REREVIEW_STAGE_STATUSES)).withContext(status).toBe('2026-06-30 12:00');
    }
    for (const status of ['PENDING_INITIAL_REVIEW', 'INITIAL_REVIEW_COMPLETED', 'CLOSED', 'CANCELLED']) {
      expect(dueAtTextInStage(status, '2026-06-30T04:00:00Z', REREVIEW_STAGE_STATUSES)).withContext(status).toBe('—');
    }
  });

  it('shows a dash in the stage when the deadline is not set', () => {
    expect(dueAtTextInStage('PENDING_REREVIEW', null, REREVIEW_STAGE_STATUSES)).toBe('—');
  });
});
