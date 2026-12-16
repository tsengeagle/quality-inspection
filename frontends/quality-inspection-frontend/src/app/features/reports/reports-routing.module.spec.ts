import { appRoutes } from '../../app-routing.module';
import { RoleGuard } from '../../guards/role.guard';
import { ScopeGuard } from '../../guards/scope.guard';
import { ReportDashboardPageComponent } from './report-dashboard/report-dashboard-page.component';
import { ReportExportPageComponent } from './report-export/report-export-page.component';
import { reportsRoutes } from './reports-routing.module';

// UI-017 §1：/reports/export，只允許 HOSPITAL_MANAGER、AUDITOR、SYSTEM_ADMIN。
describe('reports routes', () => {
  it('lazy-loads /reports behind the same guards as the other features', () => {
    const route = appRoutes.find(r => r.path === 'reports');
    expect(route?.loadChildren).toBeDefined();
    // D-180 第 3 點：ProjectionGuard 刪掉了，守衛是兩個
    expect(route?.canActivate).toEqual([RoleGuard, ScopeGuard]);
    expect(route?.canActivateChild).toEqual([RoleGuard, ScopeGuard]);
    expect(appRoutes.indexOf(route!)).toBeLessThan(appRoutes.findIndex(r => r.path === '**'));
  });

  it('maps export to UI-017 for the three report roles only', () => {
    const route = reportsRoutes.find(r => r.path === 'export');
    expect(route?.component).toBe(ReportExportPageComponent);
    expect(route?.data?.['roles']).toEqual(['HOSPITAL_MANAGER', 'AUDITOR', 'SYSTEM_ADMIN']);
    expect(route?.data?.['roles']).not.toContain('REVIEWER');
    expect(route?.data?.['roles']).not.toContain('REREVIEWER');
  });

  // UI-015 §1：/reports/dashboard，角色與 UI-017 相同。
  it('maps dashboard to UI-015 for the three report roles only', () => {
    const route = reportsRoutes.find(r => r.path === 'dashboard');
    expect(route?.component).toBe(ReportDashboardPageComponent);
    expect(route?.data?.['roles']).toEqual(['HOSPITAL_MANAGER', 'AUDITOR', 'SYSTEM_ADMIN']);
  });
});
