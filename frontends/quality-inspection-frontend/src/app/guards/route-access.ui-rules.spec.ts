import { firstValueFrom, Observable, of } from 'rxjs';
import { ActivatedRouteSnapshot, Route, Router, Routes, UrlTree } from '@angular/router';

import { ActorContextService } from '@core/actor-context/actor-context.service';
import { RawShellContextState } from '@core/actor-context/actor-context.model';
import { AccessControlService } from '@shared/access/access-control.service';
import { UI_RULES } from '../contract/ui-rules.generated';
import { appRoutes } from '../app-routing.module';
import { casesRoutes } from '../features/cases/cases-routing.module';
import { reportsRoutes } from '../features/reports/reports-routing.module';
import { samplingRoutes } from '../features/sampling/sampling-routing.module';

/**
 * 路由權限的範例（D-168）：specs-ui/route-access/rules.yaml 的每一列，
 * 拿真的路由設定與真的守衛執行。規則改了就改 specs-ui/ 再執行 node tools/ui-rules/generate.js；這裡不手寫期望值。
 *
 * 執行的是守衛與路由設定，不是瀏覽器裡的導航：路由的順序、延遲載入、登入脈絡的時序不在這裡。
 */
type Guard = {
  canActivate(route: ActivatedRouteSnapshot, state: never): Observable<boolean | UrlTree>;
  canActivateChild(route: ActivatedRouteSnapshot, state: never): Observable<boolean | UrlTree>;
};
type GuardType = new (actor: ActorContextService, access: AccessControlService, router: Router) => Guard;

/** 延遲載入的子路由：上層路由的 path → 子路由設定。新增延遲載入的模組時要加在這裡，否則下面的檢查會失敗。 */
const CHILD_ROUTES: Record<string, Routes> = {
  sampling: samplingRoutes,
  cases: casesRoutes,
  reports: reportsRoutes
};

interface GuardedRoute {
  path: string;
  parent: Route;
  child: Route;
}

function guardedRoutes(): GuardedRoute[] {
  const out: GuardedRoute[] = [];
  for (const parent of appRoutes) {
    if (!parent.loadChildren) continue;
    const children = CHILD_ROUTES[parent.path as string];
    if (!children) throw new Error(`延遲載入的路由 ${parent.path} 沒有列在 CHILD_ROUTES`);
    for (const child of children) {
      if (child.redirectTo !== undefined) continue;
      out.push({ path: `/${parent.path}${child.path ? '/' + child.path : ''}`, parent, child });
    }
  }
  return out;
}

function rawState(roles: string, hospital: boolean): RawShellContextState {
  if (roles === 'none') {
    return { userInfo: null, userRoles: [], currentRole: null };
  }
  return {
    userInfo: { userId: 'U-1', userName: 'User One', hospitalId: hospital ? 'H-1' : null },
    userRoles: roles.split('+'),
    currentRole: null
  };
}

function snapshot(data: Route['data']): ActivatedRouteSnapshot {
  const route = new ActivatedRouteSnapshot();
  route.data = data ?? {};
  return route;
}

/** 回傳 allow，或被導去的路徑（例如 /forbidden）。 */
async function enter(target: GuardedRoute, roles: string, hospital: boolean): Promise<string> {
  const actor = new ActorContextService({ rawState$: of(rawState(roles, hospital)), initialize: () => undefined });
  actor.initialize();
  const access = new AccessControlService(actor);
  const router = { createUrlTree: (commands: string[]) => ({ toString: () => commands.join('/') }) } as unknown as Router;

  const steps: Array<[GuardType[], 'canActivate' | 'canActivateChild', Route]> = [
    [(target.parent.canActivate ?? []) as GuardType[], 'canActivate', target.parent],
    [(target.parent.canActivateChild ?? []) as GuardType[], 'canActivateChild', target.child]
  ];
  for (const [guards, method, route] of steps) {
    for (const guardType of guards) {
      const result = await firstValueFrom(new guardType(actor, access, router)[method](snapshot(route.data), {} as never));
      if (result !== true) {
        return result === false ? 'blocked-without-redirect' : result.toString();
      }
    }
  }
  return 'allow';
}

describe('路由權限（specs-ui/route-access）', () => {
  const spec = UI_RULES['route-access'];
  const routes = guardedRoutes();

  it('has examples to run', () => {
    expect(spec.rows.length).toBeGreaterThan(0);
  });

  it('每一條有守衛的路由都出現在規格，規格裡的每一條路由都存在（D-168 第 8 點）', () => {
    const configured = routes.map(route => route.path).sort();
    const specified = Array.from(new Set(spec.rows.map(row => row.route as string))).sort();
    expect(specified).toEqual(configured);
  });

  it('三個上層路由都掛著守衛，子路由也經過守衛', () => {
    for (const route of routes) {
      expect((route.parent.canActivateChild ?? []).length).withContext(route.path).toBeGreaterThan(0);
    }
  });

  spec.rows.forEach((row, index) => {
    it(`第 ${index + 1} 列：${row.route}、${row.roles}、院區=${row.hospital} → ${row.result}`, async () => {
      const target = routes.find(route => route.path === row.route);
      if (!target) {
        fail(`路由設定裡沒有 ${row.route}`);
        return;
      }
      const expected = row.result === 'allow' ? 'allow' : '/forbidden';
      expect(await enter(target, row.roles, row.hospital)).toBe(expected);
    });
  });
});
