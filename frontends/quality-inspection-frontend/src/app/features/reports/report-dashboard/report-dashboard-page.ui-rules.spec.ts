import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { of } from 'rxjs';

import { RawShellContextState } from '@core/actor-context/actor-context.model';
import { ActorContextService } from '@core/actor-context/actor-context.service';
import { ProjectSelectComponent } from '@shared/projects/project-select.component';
import { ReviewProjectsService } from '@shared/projects/review-projects.service';
import { UI_RULES } from '../../../contract/ui-rules.generated';
import { DashboardSummary, ReportDashboardService } from '../services/report-dashboard.service';
import { ReportDashboardPageComponent } from './report-dashboard-page.component';

/**
 * 頁面行為的範例（D-172）：specs-ui/dashboard-page/rules.yaml 的每一列，畫出整頁後比對。
 * 登入脈絡服務、權限服務、頁面元件與專案選單都是真的；只有 ReportDashboardService、ReviewProjectsService 是假的（D-172 第 2 點）。
 * 規則改了就改 specs-ui/ 再執行 node tools/ui-rules/generate.js；這裡不手寫期望值。
 *
 * 送給後端的請求、後端回什麼、日期區間、卡片的數字、身分改變時的處理不在這裡。
 */
function rawState(roles: string): RawShellContextState {
  if (roles === 'none') {
    return { userInfo: null, userRoles: [], currentRole: null };
  }
  return {
    userInfo: { userId: 'U-1', userName: 'User One', hospitalId: 'H-1' },
    userRoles: roles.split('+'),
    currentRole: null
  };
}

const SUMMARY: DashboardSummary = {
  totalCases: 10, closedCases: 5, rereviewedCases: 2, overdueCases: 1,
  completionRate: 0.5, rereviewRate: 0.2, overdueRate: 0.1
};

async function open(roles: string, typedHospital: string | null) {
  const actor = new ActorContextService({ rawState$: of(rawState(roles)), initialize: () => undefined });
  actor.initialize();
  const dashboard = jasmine.createSpyObj<ReportDashboardService>('ReportDashboardService', ['fetchSummary']);
  dashboard.fetchSummary.and.returnValue(of(SUMMARY));
  const projects = jasmine.createSpyObj<ReviewProjectsService>('ReviewProjectsService', ['listOptions']);
  projects.listOptions.and.returnValue(of([]));

  await TestBed.configureTestingModule({
    declarations: [ReportDashboardPageComponent, ProjectSelectComponent],
    imports: [FormsModule, RouterTestingModule],
    // system-container、system-block 是外殼提供的元素
    schemas: [CUSTOM_ELEMENTS_SCHEMA],
    providers: [
      { provide: ReportDashboardService, useValue: dashboard },
      { provide: ReviewProjectsService, useValue: projects },
      { provide: ActorContextService, useValue: actor }
    ]
  }).compileComponents();

  const fixture = TestBed.createComponent(ReportDashboardPageComponent);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const one = (id: string): HTMLElement | null => root.querySelector(`[data-testid="${id}"]`);

  const autoQueries = dashboard.fetchSummary.calls.count();
  const projectListLoads = projects.listOptions.calls.count();

  if (typedHospital !== null) {
    const input = one('dashboard-hospital-input') as HTMLInputElement | null;
    if (input) {
      input.value = typedHospital;
      input.dispatchEvent(new Event('input'));
    } else {
      // 沒有院區欄位的人：直接把值放進表單，檢查「表單裡留著值也不送」（UI015-PAGE-02）
      fixture.componentInstance.form.hospitalId = typedHospital;
    }
    fixture.detectChanges();
    (one('dashboard-query') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const scope = Array.from(one('dashboard-scope')?.querySelectorAll('span') ?? [])
    .map(span => (span.textContent ?? '').trim())
    .find(text => text.startsWith('院區範圍：'));
  return {
    autoQueries,
    projectListLoads,
    queries: dashboard.fetchSummary.calls.count(),
    hospitalField: one('dashboard-hospital') !== null,
    sentHospital: dashboard.fetchSummary.calls.mostRecent()?.args[0].hospitalId ?? null,
    scope: scope ? scope.replace('院區範圍：', '') : null
  };
}

describe('UI-015 儀表板（specs-ui/dashboard-page）', () => {
  const spec = UI_RULES['dashboard-page'];

  it('has examples to run', () => {
    expect(spec.rows.length).toBeGreaterThan(0);
  });

  spec.rows.forEach((row, index) => {
    it(`第 ${index + 1} 列：${row.roles}、填院區 ${row.typed_hospital} → 送 ${row.sent_hospital}、範圍 ${row.scope}`, async () => {
      const page = await open(row.roles, row.typed_hospital);

      expect(page.autoQueries).withContext('進頁面自動查詢的次數').toBe(row.auto_query ? 1 : 0);
      expect(page.projectListLoads).withContext('載入專案清單的次數').toBe(row.auto_query ? 1 : 0);
      expect(page.hospitalField).withContext('院區欄位').toBe(row.hospital_field);
      expect(page.sentHospital).withContext('最後一次查詢送出的院區').toBe(row.sent_hospital);
      expect(page.scope).withContext('條件摘要的院區範圍').toBe(row.scope);
      // 填了院區的列要真的多查一次，sent_hospital 才是那一次的；不自動查詢的人什麼都不送
      const expectedQueries = row.auto_query ? (row.typed_hospital === null ? 1 : 2) : 0;
      expect(page.queries).withContext('查詢的總次數').toBe(expectedQueries);
    });
  });
});
