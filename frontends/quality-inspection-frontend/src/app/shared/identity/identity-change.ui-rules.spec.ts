import { NO_ERRORS_SCHEMA, Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, Route, Router, convertToParamMap } from '@angular/router';
import { BehaviorSubject, NEVER, of } from 'rxjs';

import { RawShellContextState } from '@core/actor-context/actor-context.model';
import { ActorContextService } from '@core/actor-context/actor-context.service';
import { casesRoutes } from '@features/cases/cases-routing.module';
import { CaseDetailPageComponent } from '@features/cases/case-detail/case-detail-page.component';
import { CaseAssignmentPageComponent } from '@features/cases/cases-assignment-command/case-assignment-page.component';
import { InitialReviewPageComponent } from '@features/cases/cases-initial-review/initial-review-page.component';
import { RereviewPageComponent } from '@features/cases/cases-rereview/rereview-page.component';
import { CaseListPageComponent } from '@features/cases/cases-worklist/case-list-page.component';
import { RevisionHistoryPageComponent } from '@features/cases/revision-history/revision-history-page.component';
import { CasesService } from '@features/cases/services/cases.service';
import { ReportDashboardPageComponent } from '@features/reports/report-dashboard/report-dashboard-page.component';
import { reportsRoutes } from '@features/reports/reports-routing.module';
import { ReportDashboardService } from '@features/reports/services/report-dashboard.service';
import { SamplingBatchListPageComponent } from '@features/sampling/batch-list/sampling-batch-list-page.component';
import { SamplingExecutePageComponent } from '@features/sampling/sampling-execute/sampling-execute-page.component';
import { samplingRoutes } from '@features/sampling/sampling-routing.module';
import { SamplingService } from '@features/sampling/services/sampling.service';
import { ReviewProjectsService } from '@shared/projects/review-projects.service';
import { SharedModule } from '@shared/shared.module';

import { UI_RULES } from '../../contract/ui-rules.generated';
import { IdentityScopeComponent } from './identity-scope.component';

/**
 * 執行 specs-ui/identity-change/ 的範例（D-182）。期望值都讀規格，這裡不手寫。
 * 頁面元件、IdentityScopeComponent、ActorContextService 與路由表都是真的；
 * 假的只有 shell 的來源、Router 與各個讀資料的服務（一直不回）。子元件不畫：這裡只看頁面有沒有換、讀了幾次。
 *
 * 每一頁讀到資料之後畫面上有什麼、新的身分讀不讀得到，不在這裡。
 */
type Row = (typeof UI_RULES)['identity-change']['rows'][number];

/** 每一頁：真的路由表、路由的 path、頁面元件、進頁面時讀的那一個端點。 */
const PAGES: Record<string, { routes: Route[]; path: string; page: Type<unknown>; read: () => jasmine.Spy }> = {};

const BASE: RawShellContextState = {
  userInfo: { userId: 'U-1', userName: '甲', hospitalId: 'H-1' },
  userRoles: ['HOSPITAL_MANAGER', 'REVIEWER', 'REREVIEWER'],
  currentRole: 'HOSPITAL_MANAGER'
};

function changed(change: string): RawShellContextState {
  switch (change) {
    case 'user': return { ...BASE, userInfo: { ...BASE.userInfo!, userId: 'U-2' } };
    case 'hospital': return { ...BASE, userInfo: { ...BASE.userInfo!, hospitalId: 'H-2' } };
    case 'current_role': return { ...BASE, currentRole: 'REVIEWER' };
    case 'roles': return { ...BASE, userRoles: [...BASE.userRoles, 'AUDITOR'] };
    case 'roles_order': return { ...BASE, userRoles: [...BASE.userRoles].reverse() };
    case 'user_name': return { ...BASE, userInfo: { ...BASE.userInfo!, userName: '乙' } };
    case 'same': return { ...BASE, userInfo: { ...BASE.userInfo! }, userRoles: [...BASE.userRoles] };
    default: throw new Error(`規格裡有不認得的 change：${change}`);
  }
}

describe('頁面開著時身分改變（specs-ui/identity-change）', () => {
  const spec = UI_RULES['identity-change'];
  let cases: jasmine.SpyObj<CasesService>;
  let sampling: jasmine.SpyObj<SamplingService>;
  let dashboard: jasmine.SpyObj<ReportDashboardService>;
  let source: BehaviorSubject<RawShellContextState>;

  beforeEach(() => {
    cases = jasmine.createSpyObj<CasesService>('CasesService', [
      'getCases', 'getCaseDetail', 'getCaseDetailOrMetadata', 'getAssignmentContext', 'getAssignmentCandidates',
      'getRevisionHistory', 'getCaseScoreSheet', 'getSubmissionDetail'
    ]);
    sampling = jasmine.createSpyObj<SamplingService>('SamplingService', ['getExecuteContext', 'getBatches']);
    dashboard = jasmine.createSpyObj<ReportDashboardService>('ReportDashboardService', ['fetchSummary']);
    [cases, sampling, dashboard].forEach(service =>
      Object.values(service as unknown as Record<string, jasmine.Spy>).forEach(spy => spy.and.returnValue(NEVER)));
    const projects = jasmine.createSpyObj<ReviewProjectsService>('ReviewProjectsService', ['listOptions']);
    projects.listOptions.and.returnValue(of([]));
    source = new BehaviorSubject<RawShellContextState>(BASE);
    const actor = new ActorContextService({ rawState$: source, initialize: () => undefined });
    actor.initialize();

    Object.assign(PAGES, {
      'UI-006': { routes: samplingRoutes, path: ':projectId', page: SamplingExecutePageComponent, read: () => sampling.getExecuteContext },
      'UI-007': { routes: samplingRoutes, path: 'batches', page: SamplingBatchListPageComponent, read: () => sampling.getBatches },
      'UI-009': { routes: casesRoutes, path: '', page: CaseListPageComponent, read: () => cases.getCases },
      'UI-010': { routes: casesRoutes, path: ':caseId', page: CaseDetailPageComponent, read: () => cases.getCaseDetailOrMetadata },
      'UI-011': { routes: casesRoutes, path: ':caseId/assign', page: CaseAssignmentPageComponent, read: () => cases.getAssignmentContext },
      'UI-012': { routes: casesRoutes, path: ':caseId/initial-review', page: InitialReviewPageComponent, read: () => cases.getCaseDetail },
      'UI-013': { routes: casesRoutes, path: ':caseId/rereview', page: RereviewPageComponent, read: () => cases.getCaseDetail },
      'UI-014': { routes: casesRoutes, path: ':caseId/revisions', page: RevisionHistoryPageComponent, read: () => cases.getRevisionHistory },
      'UI-015': { routes: reportsRoutes, path: 'dashboard', page: ReportDashboardPageComponent, read: () => dashboard.fetchSummary }
    });

    TestBed.configureTestingModule({
      declarations: Object.values(PAGES).map(entry => entry.page),
      imports: [SharedModule, FormsModule],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: CasesService, useValue: cases },
        { provide: SamplingService, useValue: sampling },
        { provide: ReportDashboardService, useValue: dashboard },
        { provide: ReviewProjectsService, useValue: projects },
        { provide: ActorContextService, useValue: actor },
        { provide: Router, useValue: jasmine.createSpyObj<Router>('Router', ['navigate']) }
      ]
    });
  });

  it('規格有範例', () => {
    expect(spec.rows.length).toBeGreaterThan(0);
  });

  spec.rows.forEach((row: Row, index: number) => {
    it(`第 ${index + 1} 列：${row.page}、${row.change} → 新的頁面 ${row.new_page}、讀 ${row.reads} 次`, () => {
      const entry = PAGES[row.page];
      if (!entry) {
        throw new Error(`規格裡有不認得的 page：${row.page}`);
      }
      const route = entry.routes.find(candidate => candidate.path === entry.path && candidate.component);
      if (!route?.component) {
        throw new Error(`路由表裡找不到 ${row.page} 的路由（${entry.path}）`);
      }
      // 路由寫的不是頁面本身時，頁面要放在 data.page（IdentityScopeComponent 的用法）
      const routedPage = route.component === IdentityScopeComponent ? route.data?.['page'] : route.component;
      expect(routedPage).withContext('路由指到的頁面').toBe(entry.page);

      TestBed.overrideProvider(ActivatedRoute, {
        useValue: {
          snapshot: {
            data: route.data ?? {},
            paramMap: convertToParamMap({ caseId: 'C-1', projectId: 'P-1' }),
            queryParamMap: convertToParamMap({})
          },
          queryParams: of({})
        }
      });
      const fixture = TestBed.createComponent(route.component as Type<unknown>);
      fixture.detectChanges();
      const current = (): unknown => route.component === entry.page
        ? fixture.componentInstance
        : fixture.debugElement.query(By.directive(entry.page))?.componentInstance;
      const before = current();
      expect(before).withContext('進頁面時畫出了頁面').toBeTruthy();

      source.next(changed(row.change));
      fixture.detectChanges();

      const after = current();
      expect(after).withContext('身分改變之後畫面上還是有頁面').toBeTruthy();
      expect(after !== before).withContext('頁面是不是新建立的').toBe(row.new_page);
      expect(fixture.debugElement.queryAll(By.directive(entry.page)).length + (route.component === entry.page ? 1 : 0))
        .withContext('畫面上只有一個頁面').toBe(1);
      expect(entry.read().calls.count()).withContext('進頁面時讀的端點被呼叫的次數').toBe(row.reads);
    });
  });
});
