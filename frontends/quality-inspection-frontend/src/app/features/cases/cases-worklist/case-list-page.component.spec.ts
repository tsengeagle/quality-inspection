import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { BehaviorSubject, Subject, of } from 'rxjs';

import { ActorContextService } from '@core/actor-context/actor-context.service';
import { CasesService } from '../services/cases.service';
import { CASE_STATUSES } from '../models/case-status';
import { CaseListPageComponent } from './case-list-page.component';

class ActivatedRouteStub {
  private readonly queryParamsSubject = new BehaviorSubject<Params>({});

  readonly queryParams = this.queryParamsSubject.asObservable();

  setQueryParams(params: Params): void {
    this.queryParamsSubject.next(params);
  }
}

class ActorContextServiceStub {
  private readonly subject = new BehaviorSubject({
    userId: 'U-REVIEWER',
    userName: 'Reviewer',
    roles: ['REVIEWER'] as string[],
    currentRole: 'REVIEWER' as string | null,
    hospitalId: 'H-001'
  });

  readonly context$ = this.subject.asObservable();

  setRole(role: string): void {
    this.subject.next({
      userId: 'U-REVIEWER',
      userName: 'Reviewer',
      roles: [role],
      currentRole: role,
      hospitalId: 'H-001'
    });
  }

  setContext(patch: { userId?: string; hospitalId?: string }): void {
    this.subject.next({ ...this.subject.getValue(), ...patch });
  }

  setRoles(currentRole: string, roles: string[]): void {
    this.subject.next({ userId: 'U-REVIEWER', userName: 'Reviewer', roles, currentRole, hospitalId: 'H-001' });
  }

  getSnapshot(): { userId: string | null; currentRole: string | null; roles: string[] } {
    return this.subject.getValue();
  }

  resolvePrimaryRole(fallbackRole: string): string {
    return this.subject.getValue().currentRole ?? fallbackRole;
  }

  isManagementRole(role: string | null | undefined): boolean {
    return role === 'HOSPITAL_MANAGER';
  }

  isMetadataOnlyRole(role: string | null | undefined): boolean {
    return role === 'SYSTEM_ADMIN';
  }
}

describe('CaseListPageComponent', () => {
  let fixture: ComponentFixture<CaseListPageComponent>;
  let component: CaseListPageComponent;
  let activatedRoute: ActivatedRouteStub;
  let router: jasmine.SpyObj<Router>;
  let casesService: jasmine.SpyObj<CasesService>;
  let actorContextService: ActorContextServiceStub;

  beforeEach(async () => {
    activatedRoute = new ActivatedRouteStub();
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    casesService = jasmine.createSpyObj<CasesService>('CasesService', ['getCases']);
    actorContextService = new ActorContextServiceStub();
    casesService.getCases.and.returnValue(of({
      items: [],
      page: 0,
      size: 20,
      totalElements: 0,
      totalPages: 0,
      projectionType: 'FULL'
    }));

    await TestBed.configureTestingModule({
      declarations: [CaseListPageComponent],
      providers: [
        { provide: ActivatedRoute, useValue: activatedRoute },
        { provide: Router, useValue: router },
        { provide: CasesService, useValue: casesService },
        { provide: ActorContextService, useValue: actorContextService }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(CaseListPageComponent);
    component = fixture.componentInstance;
  });

  it('resolves metadata-only mode from backend list truth and hides business commands', () => {
    casesService.getCases.and.returnValue(of({
      items: [],
      page: 0,
      size: 20,
      totalElements: 0,
      totalPages: 0,
      projectionType: 'METADATA_ONLY'
    }));
    activatedRoute.setQueryParams({});

    fixture.detectChanges();

    expect(component.uiState.tab).toBe('MY_QUEUE');
    expect(component.showBusinessCommands).toBeFalse();
    expect(component.showProjectionNotice).toBeTrue();
    expect(component.modeLabel).toBe('唯讀（metadata-only）');
    expect(casesService.getCases).toHaveBeenCalledWith(jasmine.objectContaining({
      role: 'REVIEWER',
      awaitingMyAction: true,
      page: 0,
      size: 20
    }));
  });

  it('uses the manager default tab and persists tab changes through query params', () => {
    actorContextService.setRole('HOSPITAL_MANAGER');
    activatedRoute.setQueryParams({});

    fixture.detectChanges();
    component.onTabChange('MY_MANAGED_PROJECTS');

    expect(component.uiState.tab).toBe('MY_MANAGED_PROJECTS');
    expect(component.modeLabel).toBe('管理者視角');
    expect(router.navigate).toHaveBeenCalledWith([], {
      relativeTo: activatedRoute as unknown as ActivatedRoute,
      queryParams: { tab: 'MY_MANAGED_PROJECTS', status: 'SELECTED_PENDING_ASSIGNMENT', page: null },
      queryParamsHandling: 'merge'
    });
  });

  // D-117：專案的篩選（UI-009 §4.3）
  describe('project filter (D-117)', () => {
    const filter = (): HTMLElement | null => fixture.nativeElement.querySelector('[data-testid="case-list-project-filter"]');

    for (const role of ['HOSPITAL_MANAGER', 'AUDITOR', 'SYSTEM_ADMIN']) {
      it(`shows the project filter to ${role}`, () => {
        actorContextService.setRole(role);
        activatedRoute.setQueryParams({});
        fixture.detectChanges();
        expect(filter()).not.toBeNull();
        expect(filter()?.querySelector('app-project-select')).not.toBeNull();
      });
    }

    for (const role of ['REVIEWER', 'REREVIEWER']) {
      it(`does not show the project filter to an account that only holds ${role}`, () => {
        actorContextService.setRole(role);
        activatedRoute.setQueryParams({});
        fixture.detectChanges();
        expect(filter()).toBeNull();
        expect(fixture.nativeElement.querySelector('app-project-select')).toBeNull();
      });
    }

    it('shows the filter to a dual-role account whose current role is a doctor (union of roles)', () => {
      actorContextService.setRoles('REVIEWER', ['REVIEWER', 'HOSPITAL_MANAGER']);
      activatedRoute.setQueryParams({});
      fixture.detectChanges();
      expect(filter()).not.toBeNull();
    });

    it('passes the projectId query param to the list query', () => {
      actorContextService.setRole('HOSPITAL_MANAGER');
      activatedRoute.setQueryParams({ projectId: 'PRJ-001' });
      fixture.detectChanges();
      expect(component.uiState.projectId).toBe('PRJ-001');
      expect(casesService.getCases).toHaveBeenCalledWith(jasmine.objectContaining({ projectId: 'PRJ-001' }));
    });

    // D-140
    it('turns the created-date range in the URL into createdFrom and createdTo', () => {
      actorContextService.setRole('HOSPITAL_MANAGER');
      activatedRoute.setQueryParams({ createdFrom: '2026-12-01', createdTo: '2026-12-10' });
      fixture.detectChanges();
      expect(casesService.getCases.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({
        createdFrom: '2026-12-01T00:00:00+08:00', createdTo: '2026-12-11T00:00:00+08:00'
      }));
    });

    it('hides the created-date filter and sends no created range for SYSTEM_ADMIN', () => {
      actorContextService.setRole('SYSTEM_ADMIN');
      activatedRoute.setQueryParams({ createdFrom: '2026-12-01' });
      fixture.detectChanges();
      expect(casesService.getCases.calls.mostRecent().args[0].createdFrom).toBeUndefined();
      expect(fixture.nativeElement.querySelector('[data-testid="case-list-created-filter"]')).toBeNull();
    });

    // D-138
    it('turns the due-date range in the URL into dueFrom and dueTo', () => {
      actorContextService.setRole('HOSPITAL_MANAGER');
      activatedRoute.setQueryParams({ dueFrom: '2026-12-01', dueTo: '2026-12-10' });
      fixture.detectChanges();
      expect(casesService.getCases.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({
        dueFrom: '2026-12-01T00:00:00+08:00', dueTo: '2026-12-11T00:00:00+08:00'
      }));
    });

    it('sends no due-date range and shows a hint when the start is after the end', () => {
      actorContextService.setRole('HOSPITAL_MANAGER');
      activatedRoute.setQueryParams({ dueFrom: '2026-12-10', dueTo: '2026-12-01' });
      fixture.detectChanges();
      const criteria = casesService.getCases.calls.mostRecent().args[0];
      expect(criteria.dueFrom).toBeUndefined();
      expect(criteria.dueTo).toBeUndefined();
      expect(fixture.nativeElement.querySelector('[data-testid="case-list-due-invalid"]')).not.toBeNull();
    });

    it('sends no projectId when the query param is absent (全部專案)', () => {
      actorContextService.setRole('HOSPITAL_MANAGER');
      activatedRoute.setQueryParams({});
      fixture.detectChanges();
      expect(casesService.getCases.calls.mostRecent().args[0].projectId).toBeUndefined();
    });

    it('ignores a projectId in the URL for an account that cannot see the filter', () => {
      actorContextService.setRole('REVIEWER');
      activatedRoute.setQueryParams({ projectId: 'PRJ-001' });
      fixture.detectChanges();
      expect(component.uiState.projectId).toBeUndefined();
      expect(casesService.getCases.calls.mostRecent().args[0].projectId).toBeUndefined();
    });

    it('persists the chosen project in the query params and goes back to the first page', () => {
      actorContextService.setRole('HOSPITAL_MANAGER');
      activatedRoute.setQueryParams({ page: '3' });
      fixture.detectChanges();
      component.onProjectChange('PRJ-002');
      expect(router.navigate).toHaveBeenCalledWith([], jasmine.objectContaining({
        queryParams: { projectId: 'PRJ-002', page: null },
        queryParamsHandling: 'merge'
      }));
    });

    it('removes the query param when 全部專案 is chosen', () => {
      actorContextService.setRole('HOSPITAL_MANAGER');
      activatedRoute.setQueryParams({ projectId: 'PRJ-001' });
      fixture.detectChanges();
      component.onProjectChange('');
      expect(router.navigate).toHaveBeenCalledWith([], jasmine.objectContaining({
        queryParams: { projectId: null, page: null }
      }));
    });

    it('keeps the chosen project when the tab changes (query params are merged)', () => {
      actorContextService.setRole('HOSPITAL_MANAGER');
      activatedRoute.setQueryParams({ projectId: 'PRJ-001' });
      fixture.detectChanges();
      component.onTabChange('ALL_CASES');
      const extras = router.navigate.calls.mostRecent().args[1];
      expect(extras?.queryParamsHandling).toBe('merge');
      expect(Object.keys(extras?.queryParams ?? {})).not.toContain('projectId');
    });
  });

  // 頁面開著時身分改變（hosted 模式下 shell 換了使用者、院區或角色）：整頁照新的身分重新載入
  describe('actor context change', () => {
    const listResult = (caseId: string) => ({
      items: [{ caseId } as never], page: 0, size: 20, totalElements: 1, totalPages: 1, projectionType: 'FULL' as const
    });

    it('reloads the cases with the new role and its default tab when the role changes', () => {
      actorContextService.setRole('HOSPITAL_MANAGER');
      activatedRoute.setQueryParams({});
      fixture.detectChanges();
      expect(component.uiState.tab).toBe('MY_MANAGED_PROJECTS');
      casesService.getCases.calls.reset();

      actorContextService.setRole('AUDITOR');
      fixture.detectChanges();

      expect(component.role).toBe('AUDITOR');
      expect(component.uiState.tab).toBe('ALL_CASES');
      expect(component.uiState.status).toBeUndefined();
      expect(casesService.getCases).toHaveBeenCalledTimes(1);
      expect(casesService.getCases.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ role: 'AUDITOR' }));
    });

    it('reloads when the user or the hospital changes even if the role stays the same', () => {
      actorContextService.setRole('HOSPITAL_MANAGER');
      activatedRoute.setQueryParams({});
      fixture.detectChanges();
      casesService.getCases.calls.reset();

      actorContextService.setContext({ userId: 'U-OTHER', hospitalId: 'H-002' });
      fixture.detectChanges();
      expect(casesService.getCases).toHaveBeenCalledTimes(1);
    });

    it('does not reload when the context is re-emitted unchanged', () => {
      actorContextService.setRole('HOSPITAL_MANAGER');
      activatedRoute.setQueryParams({});
      fixture.detectChanges();
      casesService.getCases.calls.reset();

      actorContextService.setRole('HOSPITAL_MANAGER');
      fixture.detectChanges();
      expect(casesService.getCases).not.toHaveBeenCalled();
    });

    it('clears the listed cases at once and drops the in-flight response of the previous identity', () => {
      const previous = new Subject<ReturnType<typeof listResult>>();
      casesService.getCases.and.returnValue(previous as never);
      actorContextService.setRole('HOSPITAL_MANAGER');
      activatedRoute.setQueryParams({});
      fixture.detectChanges();

      const next = new Subject<ReturnType<typeof listResult>>();
      casesService.getCases.and.returnValue(next as never);
      actorContextService.setContext({ userId: 'U-OTHER' });
      fixture.detectChanges();
      expect(component.cases).toEqual([]);

      previous.next(listResult('CASE-OLD'));
      expect(component.cases).toEqual([]);
      next.next(listResult('CASE-NEW'));
      expect(component.cases.map(c => c.caseId)).toEqual(['CASE-NEW']);
    });

    it('goes back to all projects and the first page: the previous identity\'s project is removed from the URL', () => {
      actorContextService.setRole('HOSPITAL_MANAGER');
      activatedRoute.setQueryParams({ projectId: 'PRJ-001', page: '2' });
      fixture.detectChanges();
      casesService.getCases.calls.reset();

      actorContextService.setContext({ userId: 'U-OTHER', hospitalId: 'H-002' });
      fixture.detectChanges();

      // D-183：網址要改時不先查，等網址的變化帶出唯一的一次查詢
      expect(router.navigate).toHaveBeenCalledWith([], jasmine.objectContaining({
        queryParams: jasmine.objectContaining({ projectId: null, page: null }),
        queryParamsHandling: 'merge'
      }));
      expect(casesService.getCases).not.toHaveBeenCalled();
      expect(component.listLoaded).toBeFalse();

      activatedRoute.setQueryParams({});
      fixture.detectChanges();

      expect(component.uiState.projectId).toBeUndefined();
      expect(component.uiState.page).toBe(0);
      expect(casesService.getCases).toHaveBeenCalledTimes(1);
      expect(casesService.getCases.calls.mostRecent().args[0].projectId).toBeUndefined();
    });

    it('falls back to the default tab when the new identity cannot see the tab in the URL', () => {
      actorContextService.setRole('HOSPITAL_MANAGER');
      activatedRoute.setQueryParams({ tab: 'MY_MANAGED_PROJECTS', status: 'SELECTED_PENDING_ASSIGNMENT' });
      fixture.detectChanges();

      actorContextService.setRole('REVIEWER');
      fixture.detectChanges();
      expect(component.uiState.tab).toBe('MY_QUEUE');
      expect(component.uiState.status).toBeUndefined();
      expect(casesService.getCases.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ awaitingMyAction: true }));
    });

    it('gives the project select a key that changes with the identity, so its options reload (D-117)', () => {
      actorContextService.setRole('HOSPITAL_MANAGER');
      activatedRoute.setQueryParams({});
      fixture.detectChanges();
      const before = component.contextKey;
      expect(before).toBeTruthy();

      actorContextService.setContext({ hospitalId: 'H-002' });
      fixture.detectChanges();
      expect(component.contextKey).not.toBe(before);
    });

    it('stops reacting after the page is destroyed', () => {
      actorContextService.setRole('HOSPITAL_MANAGER');
      activatedRoute.setQueryParams({});
      fixture.detectChanges();
      casesService.getCases.calls.reset();
      fixture.destroy();

      actorContextService.setRole('AUDITOR');
      expect(casesService.getCases).not.toHaveBeenCalled();
    });
  });

  // 抽選執行頁、批次清單導覽過來時網址帶 batchId；原本列表頁沒有把它交給查詢
  it('passes the batchId query param to the list query and shows it as an applied filter', () => {
    actorContextService.setRole('HOSPITAL_MANAGER');
    activatedRoute.setQueryParams({ batchId: 'BATCH-007' });

    fixture.detectChanges();

    expect(component.uiState.batchId).toBe('BATCH-007');
    expect(casesService.getCases).toHaveBeenCalledWith(jasmine.objectContaining({ batchId: 'BATCH-007' }));
    const chip = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="case-list-batch-filter"]');
    expect(chip?.textContent).toContain('BATCH-007');
  });

  it('does not send a batchId and shows no batch filter when the query param is absent', () => {
    activatedRoute.setQueryParams({});

    fixture.detectChanges();

    expect(component.uiState.batchId).toBeUndefined();
    expect(casesService.getCases.calls.mostRecent().args[0].batchId).toBeUndefined();
    expect((fixture.nativeElement as HTMLElement).querySelector('[data-testid="case-list-batch-filter"]')).toBeNull();
  });

  it('clears the batch filter by removing the query param', () => {
    activatedRoute.setQueryParams({ batchId: 'BATCH-007' });
    fixture.detectChanges();

    component.clearBatchFilter();

    expect(router.navigate).toHaveBeenCalledWith([], {
      relativeTo: activatedRoute as unknown as ActivatedRoute,
      queryParams: { batchId: null, page: null },
      queryParamsHandling: 'merge'
    });
  });

  it('never sends a status the backend rejects, whatever the tab', () => {
    for (const role of ['REVIEWER', 'REREVIEWER', 'HOSPITAL_MANAGER', 'AUDITOR', 'SYSTEM_ADMIN']) {
      for (const tab of ['MY_QUEUE', 'ALL_CASES', 'MY_MANAGED_PROJECTS']) {
        actorContextService.setRole(role);
        casesService.getCases.calls.reset();
        fixture = TestBed.createComponent(CaseListPageComponent);
        activatedRoute.setQueryParams({ tab });
        fixture.detectChanges();

        const status = casesService.getCases.calls.mostRecent().args[0].status;
        if (status !== undefined) {
          expect(CASE_STATUSES as readonly string[]).withContext(`${role} ${tab}`).toContain(status);
        }
      }
    }
  });
  // D-109（取代 D-108 第 7 點）：「我的佇列」是等我處理的案件
  describe('my queue (D-109)', () => {
    const lastCriteria = () => casesService.getCases.calls.mostRecent().args[0];

    it('asks the backend for the cases awaiting the actor, with no default status', () => {
      for (const roles of [['REVIEWER'], ['REREVIEWER'], ['REREVIEWER', 'REVIEWER']]) {
        actorContextService.setRoles(roles[0], roles);
        fixture = TestBed.createComponent(CaseListPageComponent);
        activatedRoute.setQueryParams({});
        fixture.detectChanges();

        expect(fixture.componentInstance.uiState.tab).withContext(roles.join('+')).toBe('MY_QUEUE');
        expect(fixture.componentInstance.isAwaitingQueue).withContext(roles.join('+')).toBeTrue();
        expect(lastCriteria().awaitingMyAction).withContext(roles.join('+')).toBeTrue();
        expect(lastCriteria().assignedToMe).withContext(roles.join('+')).toBeUndefined();
        expect(lastCriteria().status).withContext(roles.join('+')).toBeUndefined();
      }
    });

    it('lists the actor\'s cases in a status once a status is picked', () => {
      activatedRoute.setQueryParams({ tab: 'MY_QUEUE', status: 'CLOSED' });
      fixture.detectChanges();

      expect(component.isAwaitingQueue).toBeFalse();
      expect(lastCriteria().assignedToMe).toBeTrue();
      expect(lastCriteria().awaitingMyAction).toBeUndefined();
      expect(lastCriteria().status).toBe('CLOSED');
    });

    it('does not narrow the list on the other tabs', () => {
      activatedRoute.setQueryParams({ tab: 'ALL_CASES' });
      fixture.detectChanges();

      expect(lastCriteria().assignedToMe).toBeUndefined();
      expect(lastCriteria().awaitingMyAction).toBeUndefined();
    });

    it('clears the status when the active status is picked again', () => {
      activatedRoute.setQueryParams({ tab: 'MY_QUEUE', status: 'CLOSED' });
      fixture.detectChanges();

      component.onFilterChange('CLOSED');
      expect(router.navigate).toHaveBeenCalledWith([], jasmine.objectContaining({
        queryParams: { status: null, tab: 'MY_QUEUE', page: null }
      }));

      component.onFilterChange('PENDING_REREVIEW');
      expect(router.navigate).toHaveBeenCalledWith([], jasmine.objectContaining({
        queryParams: { status: 'PENDING_REREVIEW', tab: 'MY_QUEUE', page: null }
      }));
    });

    it('drops the status when switching to the my-queue tab', () => {
      activatedRoute.setQueryParams({ tab: 'ALL_CASES', status: 'CLOSED' });
      fixture.detectChanges();

      component.onTabChange('MY_QUEUE');
      expect(router.navigate).toHaveBeenCalledWith([], jasmine.objectContaining({
        queryParams: { tab: 'MY_QUEUE', status: null, page: null }
      }));
    });

    it('tells the table who the actor is and whether the list is the awaiting queue', () => {
      activatedRoute.setQueryParams({});
      fixture.detectChanges();
      expect(component.actorUserId).toBe('U-REVIEWER');
      expect(component.canAssign).toBeFalse();

      actorContextService.setRole('HOSPITAL_MANAGER');
      expect(component.canAssign).toBeTrue();
    });

    it('shows the my-queue tab to doctors only, and sends other roles to all cases', () => {
      for (const [role, shown, tab] of [
        ['REVIEWER', true, 'MY_QUEUE'], ['REREVIEWER', true, 'MY_QUEUE'],
        ['AUDITOR', false, 'ALL_CASES'], ['HOSPITAL_MANAGER', false, 'MY_MANAGED_PROJECTS'],
        ['SYSTEM_ADMIN', false, 'ALL_CASES']
      ] as Array<[string, boolean, string]>) {
        actorContextService.setRole(role);
        fixture = TestBed.createComponent(CaseListPageComponent);
        activatedRoute.setQueryParams({});
        fixture.detectChanges();

        expect(fixture.componentInstance.showMyQueueTab).withContext(role).toBe(shown);
        expect(fixture.componentInstance.uiState.tab).withContext(role).toBe(tab);
        expect(!!fixture.nativeElement.querySelector('[data-testid="case-list-tab-my-queue"]')).withContext(role).toBe(shown);
      }
    });
  });

  describe('「我管理的專案」只給管理者（UI-009 §4.2.1 第 6 點，負責人 2026-12-05；實測的 Y-08）', () => {
    const tabSelector = '[data-testid="case-list-tab-managed-projects"]';

    it('shows the tab to the hospital manager only', () => {
      for (const [role, shown] of [
        ['HOSPITAL_MANAGER', true], ['SYSTEM_ADMIN', false], ['AUDITOR', false],
        ['REVIEWER', false], ['REREVIEWER', false]
      ] as Array<[string, boolean]>) {
        actorContextService.setRole(role);
        fixture = TestBed.createComponent(CaseListPageComponent);
        activatedRoute.setQueryParams({});
        fixture.detectChanges();

        expect(fixture.componentInstance.showManagedProjectsTab).withContext(role).toBe(shown);
        expect(!!fixture.nativeElement.querySelector(tabSelector)).withContext(role).toBe(shown);
      }
    });

    it('falls back to the default tab when the url asks for the tab but the actor cannot see it', () => {
      actorContextService.setRole('SYSTEM_ADMIN');
      fixture = TestBed.createComponent(CaseListPageComponent);
      activatedRoute.setQueryParams({ tab: 'MY_MANAGED_PROJECTS' });
      fixture.detectChanges();

      expect(fixture.componentInstance.uiState.tab).toBe('ALL_CASES');
      expect(fixture.componentInstance.uiState.status).toBeUndefined();
      expect(casesService.getCases.calls.mostRecent().args[0].status).toBeUndefined();
    });

    it('keeps the tab from the url for the hospital manager', () => {
      actorContextService.setRole('HOSPITAL_MANAGER');
      fixture = TestBed.createComponent(CaseListPageComponent);
      activatedRoute.setQueryParams({ tab: 'MY_MANAGED_PROJECTS' });
      fixture.detectChanges();

      expect(fixture.componentInstance.uiState.tab).toBe('MY_MANAGED_PROJECTS');
      expect(fixture.componentInstance.uiState.status).toBe('SELECTED_PENDING_ASSIGNMENT');
    });
  });
});