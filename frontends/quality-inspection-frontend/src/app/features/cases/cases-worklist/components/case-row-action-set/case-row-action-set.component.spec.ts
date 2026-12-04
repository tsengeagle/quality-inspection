import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { CaseRowActionSetComponent, resolveCaseRowWorkAction } from './case-row-action-set.component';

// D-109 第 7、8 點（UI-009 §4.2.2）
describe('CaseRowActionSetComponent', () => {
  describe('resolveCaseRowWorkAction', () => {
    const mine = { reviewerId: 'me', rereviewerId: 'someone' };
    const myRereview = { reviewerId: 'someone', rereviewerId: 'me' };

    it('names the action of the reviewer', () => {
      expect(resolveCaseRowWorkAction({ ...mine, status: 'PENDING_INITIAL_REVIEW' }, 'me', false))
        .toEqual({ label: '開始初審', page: 'initial-review' });
      expect(resolveCaseRowWorkAction({ ...mine, status: 'INITIAL_REVIEW_IN_PROGRESS' }, 'me', false))
        .toEqual({ label: '繼續初審', page: 'initial-review' });
    });

    it('treats a completed initial review as the reviewer\'s turn only in the awaiting list', () => {
      expect(resolveCaseRowWorkAction({ ...mine, status: 'INITIAL_REVIEW_COMPLETED' }, 'me', true))
        .toEqual({ label: '繼續初審', page: 'initial-review' });
      expect(resolveCaseRowWorkAction({ ...mine, status: 'INITIAL_REVIEW_COMPLETED' }, 'me', false)).toBeNull();
    });

    it('names the action of the rereviewer', () => {
      expect(resolveCaseRowWorkAction({ ...myRereview, status: 'PENDING_REREVIEW' }, 'me', false))
        .toEqual({ label: '開始複審', page: 'rereview' });
      expect(resolveCaseRowWorkAction({ ...myRereview, status: 'REREVIEW_IN_PROGRESS' }, 'me', false))
        .toEqual({ label: '繼續複審', page: 'rereview' });
    });

    it('offers nothing when it is not the actor\'s turn', () => {
      // 實測的 Y-02：案件進入待複審之後，對它的初審醫師不再顯示動作
      expect(resolveCaseRowWorkAction({ ...mine, status: 'PENDING_REREVIEW' }, 'me', false)).toBeNull();
      expect(resolveCaseRowWorkAction({ ...mine, status: 'REREVIEW_IN_PROGRESS' }, 'me', false)).toBeNull();
      expect(resolveCaseRowWorkAction({ ...myRereview, status: 'PENDING_INITIAL_REVIEW' }, 'me', false)).toBeNull();
      for (const status of ['SELECTED_PENDING_ASSIGNMENT', 'RETURNED', 'CLOSED', 'CANCELLED']) {
        expect(resolveCaseRowWorkAction({ ...mine, status }, 'me', true)).withContext(status).toBeNull();
        expect(resolveCaseRowWorkAction({ ...myRereview, status }, 'me', true)).withContext(status).toBeNull();
      }
    });

    it('offers nothing on another doctor\'s case or without a known actor', () => {
      const others = { reviewerId: 'a', rereviewerId: 'b', status: 'PENDING_INITIAL_REVIEW' };
      expect(resolveCaseRowWorkAction(others, 'me', true)).toBeNull();
      expect(resolveCaseRowWorkAction({ ...mine, status: 'PENDING_INITIAL_REVIEW' }, null, true)).toBeNull();
      expect(resolveCaseRowWorkAction({ reviewerId: null, rereviewerId: null, status: 'PENDING_REREVIEW' }, null, true)).toBeNull();
    });
  });

  describe('rendering', () => {
    let fixture: ComponentFixture<CaseRowActionSetComponent>;
    let router: jasmine.SpyObj<Router>;
    const el = (id: string): HTMLButtonElement | null => fixture.nativeElement.querySelector(`[data-testid="${id}"]`);

    beforeEach(async () => {
      router = jasmine.createSpyObj<Router>('Router', ['navigate']);
      await TestBed.configureTestingModule({
        declarations: [CaseRowActionSetComponent],
        providers: [{ provide: Router, useValue: router }]
      }).compileComponents();
      fixture = TestBed.createComponent(CaseRowActionSetComponent);
      Object.assign(fixture.componentInstance, { caseId: 'C1', status: 'PENDING_REREVIEW', reviewerId: 'r', rereviewerId: 'me' });
    });

    it('shows a verb button that opens the work page when it is the actor\'s turn', () => {
      fixture.componentInstance.actorUserId = 'me';
      fixture.detectChanges();

      expect(el('case-row-work-action')?.textContent?.trim()).toBe('開始複審');
      el('case-row-work-action')?.click();
      expect(router.navigate).toHaveBeenCalledWith(['/', 'cases', 'C1', 'rereview']);
    });

    it('shows only the view button when it is not the actor\'s turn', () => {
      fixture.componentInstance.actorUserId = 'r';
      fixture.detectChanges();

      expect(el('case-row-view')).not.toBeNull();
      expect(el('case-row-work-action')).toBeNull();
      expect(el('case-row-assign')).toBeNull();
    });

    it('shows the assign button to managers only', () => {
      fixture.componentInstance.status = 'SELECTED_PENDING_ASSIGNMENT';
      fixture.detectChanges();
      expect(el('case-row-assign')).toBeNull();

      fixture.componentInstance.canAssign = true;
      fixture.detectChanges();
      expect(el('case-row-assign')).not.toBeNull();

      fixture.componentInstance.status = 'CLOSED';
      fixture.detectChanges();
      expect(el('case-row-assign')).toBeNull();
    });

    it('renders no business buttons in metadata-only mode', () => {
      Object.assign(fixture.componentInstance, { actorUserId: 'me', canAssign: true, showBusinessCommands: false });
      fixture.detectChanges();

      expect(el('case-row-view')).not.toBeNull();
      expect(el('case-row-work-action')).toBeNull();
    });
  });
});
