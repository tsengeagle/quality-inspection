import { BehaviorSubject } from 'rxjs';

import { UI_RULES } from '../../contract/ui-rules.generated';
import { CanonicalActorRole, RawShellContextState } from './actor-context.model';
import { ActorContextService } from './actor-context.service';

/**
 * 執行 specs-ui/actor-roles/ 的範例（D-180）。期望值都讀規格，這裡不手寫。
 * 用真的 ActorContextService（裡面是真的角色整理），只有 shell 的來源是假的。
 */
type Row = (typeof UI_RULES)['actor-roles']['rows'][number];

function serviceOf(row: Row): ActorContextService {
  const userRoles = row.user_roles === 'none' ? [] : String(row.user_roles).split(',');
  const state: RawShellContextState = {
    userInfo: { userId: 'u-1', userName: '測試', hospitalId: 'H-1' },
    userRoles,
    currentRole: row.curr_role
  };
  const service = new ActorContextService({ rawState$: new BehaviorSubject(state), initialize: () => undefined });
  service.initialize();
  return service;
}

describe('登入脈絡的角色（specs-ui/actor-roles）', () => {
  const spec = UI_RULES['actor-roles'];

  it('規格有範例', () => {
    expect(spec.rows.length).toBeGreaterThan(0);
  });

  spec.rows.forEach((row: Row, index: number) => {
    const label = `第 ${index + 1} 列：userRoles=[${row.user_roles}]／currRole=${row.curr_role}／actorRole=${row.actor_role}`;

    it(label, () => {
      const service = serviceOf(row);

      if (row.actor_role !== 'absent') {
        // ACTOR-04
        expect(service.toCanonicalRole(row.actor_role)).withContext('後端的 actorRole 整理之後').toBe(row.canonical_actor_role);
        return;
      }

      // ACTOR-01、02：持有的角色
      const context = service.getSnapshot();
      const expectedRoles = row.roles === 'none' ? [] : String(row.roles).split('+');
      expect(([...context.roles] as string[]).sort()).withContext('持有的角色').toEqual([...expectedRoles].sort());

      // ACTOR-02、03：主要角色
      expect(context.currentRole).withContext('主要角色').toBe(row.primary_role);

      // ACTOR-03：頁面拿到的主要角色；空的時候是頁面自己給的預設值
      const fallbacks: CanonicalActorRole[] = ['AUDITOR', 'REVIEWER'];
      for (const fallback of fallbacks) {
        expect(service.resolvePrimaryRole(fallback)).withContext(`頁面拿到的主要角色（預設值 ${fallback}）`).toBe(row.primary_role ?? fallback);
      }
    });
  });
});
