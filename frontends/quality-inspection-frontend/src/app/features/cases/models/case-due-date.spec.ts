import { createdRangeQuery, dueAtText, dueAtTextInStage, dueRangeInvalid, dueRangeQuery, INITIAL_STAGE_STATUSES, REREVIEW_STAGE_STATUSES } from './case-due-date';

// D-140
describe('created range query', () => {
  it('uses the same day boundaries as the due range under createdFrom and createdTo', () => {
    expect(createdRangeQuery('2026-12-01', '2026-12-10')).toEqual({ createdFrom: '2026-12-01T00:00:00+08:00', createdTo: '2026-12-11T00:00:00+08:00' });
    expect(createdRangeQuery('2026-12-10', '2026-12-01')).toEqual({});
    expect(createdRangeQuery(undefined, undefined)).toEqual({});
  });
});

// D-138
describe('due range query', () => {
  it('sends the start day at 00:00 Taipei time and the day after the end day', () => {
    expect(dueRangeQuery('2026-12-01', '2026-12-10')).toEqual({ dueFrom: '2026-12-01T00:00:00+08:00', dueTo: '2026-12-11T00:00:00+08:00' });
  });

  it('rolls over months and years', () => {
    expect(dueRangeQuery(undefined, '2026-12-31')).toEqual({ dueTo: '2027-01-01T00:00:00+08:00' });
    expect(dueRangeQuery(undefined, '2026-11-30').dueTo).toBe('2026-12-01T00:00:00+08:00');
  });

  it('sends one end alone, and nothing for empty or malformed ends', () => {
    expect(dueRangeQuery('2026-12-01')).toEqual({ dueFrom: '2026-12-01T00:00:00+08:00' });
    expect(dueRangeQuery('', '')).toEqual({});
    expect(dueRangeQuery('12/01/2026', undefined)).toEqual({});
  });

  it('sends no range when the start is after the end', () => {
    expect(dueRangeQuery('2026-12-10', '2026-12-01')).toEqual({});
    expect(dueRangeInvalid('2026-12-10', '2026-12-01')).toBeTrue();
    expect(dueRangeInvalid('2026-12-01', '2026-12-01')).toBeFalse();
  });
});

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
