import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { caseStatusLabel, CASE_STATUSES } from '../../../models/case-status';
import { CaseWorkQueueTableComponent } from './case-work-queue-table.component';

// D-109 第 9 點（UI-009 §4.4）：狀態欄顯示中文名稱
describe('CaseWorkQueueTableComponent', () => {
  let fixture: ComponentFixture<CaseWorkQueueTableComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [CaseWorkQueueTableComponent],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
    fixture = TestBed.createComponent(CaseWorkQueueTableComponent);
  });

  it('shows the status by its name, not its code', () => {
    fixture.componentInstance.cases = [
      { caseId: 'C1', status: 'PENDING_REREVIEW', projectionType: 'FULL', batchId: 'B', hospitalId: 'H' },
      { caseId: 'C2', status: 'REREVIEW_IN_PROGRESS', projectionType: 'FULL', batchId: 'B', hospitalId: 'H' }
    ];
    fixture.detectChanges();

    const cells = Array.from(fixture.nativeElement.querySelectorAll('[data-testid="case-row-status"]')) as HTMLElement[];
    expect(cells.map(c => c.textContent?.trim())).toEqual(['待複審', '複審中']);
  });

  it('has a name for every case status and falls back to the raw value', () => {
    for (const status of CASE_STATUSES) {
      expect(caseStatusLabel(status)).withContext(status).not.toBe(status);
    }
    expect(caseStatusLabel('SOMETHING_NEW')).toBe('SOMETHING_NEW');
    expect(caseStatusLabel(null)).toBe('');
  });
});
