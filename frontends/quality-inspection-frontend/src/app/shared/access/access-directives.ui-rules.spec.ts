import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BehaviorSubject } from 'rxjs';

import { RawShellContextState } from '@core/actor-context/actor-context.model';
import { ActorContextService } from '@core/actor-context/actor-context.service';

import { UI_RULES } from '../../contract/ui-rules.generated';
import { AccessCheck, AccessPage, AccessPermission } from './access-control.model';
import { CanAccessDirective } from './can-access.directive';
import { HasPermissionDirective } from './has-permission.directive';

/**
 * 執行 specs-ui/access-directives/ 的範例（D-180）。期望值都讀規格，這裡不手寫。
 * 用真的 directive、真的 AccessControlService 與 ActorContextService；只有 shell 的來源是假的，
 * 外面包一個只放 directive 的測試用元件。
 */
type Row = (typeof UI_RULES)['access-directives']['rows'][number];

@Component({
  template: `
    <span *ngIf="kind === 'has_permission'"><i data-testid="content" *appHasPermission="permission"></i></span>
    <span *ngIf="kind === 'can_access'"><i data-testid="content" *appCanAccess="check"></i></span>
  `
})
class HostComponent {
  kind: 'has_permission' | 'can_access' = 'has_permission';
  permission: AccessPermission | AccessPermission[] | null = null;
  check: AccessCheck | null = null;
}

function rawState(roles: string | null): RawShellContextState {
  if (roles === 'none') {
    return { userInfo: null, userRoles: [], currentRole: null };
  }
  return { userInfo: { userId: 'u-1', userName: '測試', hospitalId: 'H-1' }, userRoles: String(roles).split('+'), currentRole: null };
}

function applyCondition(host: HostComponent, row: Row): void {
  const condition = row.condition;
  if (row.directive === 'has_permission') {
    host.kind = 'has_permission';
    host.permission = condition === null ? null : condition === 'empty' ? [] : (condition as AccessPermission);
    return;
  }
  if (row.directive === 'can_access') {
    host.kind = 'can_access';
    if (condition === null) {
      host.check = null;
    } else if (condition === 'empty') {
      host.check = {};
    } else if (condition.startsWith('permission:')) {
      host.check = { anyPermissions: [condition.slice('permission:'.length) as AccessPermission] };
    } else if (condition.startsWith('page:')) {
      host.check = { page: condition.slice('page:'.length) as AccessPage };
    } else {
      throw new Error(`規格裡有不認得的 condition：${condition}`);
    }
    return;
  }
  throw new Error(`規格裡有不認得的 directive：${String((row as { directive: unknown }).directive)}`);
}

describe('有權限才顯示的 directive（specs-ui/access-directives）', () => {
  const spec = UI_RULES['access-directives'];

  it('規格有範例', () => {
    expect(spec.rows.length).toBeGreaterThan(0);
  });

  spec.rows.forEach((row: Row, index: number) => {
    it(`第 ${index + 1} 列：${row.directive}／${row.condition}／${row.roles}／之後 ${row.then_roles}`, () => {
      const source = new BehaviorSubject<RawShellContextState>(rawState(row.roles));
      const actor = new ActorContextService({ rawState$: source, initialize: () => undefined });
      actor.initialize();

      TestBed.configureTestingModule({
        declarations: [HostComponent, HasPermissionDirective, CanAccessDirective],
        providers: [{ provide: ActorContextService, useValue: actor }]
      });
      const fixture = TestBed.createComponent(HostComponent);
      applyCondition(fixture.componentInstance, row);
      fixture.detectChanges();
      const shown = (): boolean => (fixture.nativeElement as HTMLElement).querySelector('[data-testid="content"]') !== null;

      // DIRECTIVE-01～03
      expect(shown()).withContext('內容有沒有顯示').toBe(row.shown);

      // DIRECTIVE-04
      if (row.then_roles !== null) {
        source.next(rawState(row.then_roles));
        fixture.detectChanges();
        expect(shown()).withContext(`登入脈絡改成 ${row.then_roles} 之後`).toBe(row.then_shown as boolean);
      }
    });
  });
});
