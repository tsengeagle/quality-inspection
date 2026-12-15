import { BehaviorSubject } from 'rxjs';

import { ActorContextService } from '@core/actor-context/actor-context.service';

import { UI_RULES } from '../../contract/ui-rules.generated';
import { AccessPage, AccessPermission } from './access-control.model';
import { AccessControlService } from './access-control.service';

/**
 * 執行 specs-ui/access-permissions/ 的範例（D-180）。期望值都讀規格，這裡不手寫。
 * 用真的 ActorContextService 與 AccessControlService，只有 shell 的來源是假的。
 */
type Row = (typeof UI_RULES)['access-permissions']['rows'][number];

const PERMISSION_COLUMNS: Array<[keyof Row, AccessPermission]> = [
  ['batch_list', 'VIEW_SAMPLING_BATCH_LIST'],
  ['batch_metrics', 'VIEW_SAMPLING_BATCH_METRICS'],
  ['batch_cases', 'VIEW_SAMPLING_BATCH_CASES'],
  ['retry', 'RETRY_SAMPLING_BATCH'],
  ['execute_sampling', 'EXECUTE_SAMPLING'],
  ['assign_page', 'VIEW_CASE_ASSIGNMENT_PAGE']
];

const PAGE_COLUMNS: Array<[keyof Row, AccessPage]> = [
  ['ui006', 'UI_006_SAMPLING_EXECUTE'],
  ['ui007', 'UI_007_BATCH_LIST'],
  ['ui011', 'UI_011_CASE_ASSIGNMENT']
];

function accessOf(row: Row): AccessControlService {
  const userRoles = row.roles === 'none' ? [] : String(row.roles).split('+');
  const actor = new ActorContextService({
    rawState$: new BehaviorSubject({
      userInfo: { userId: 'u-1', userName: '測試', hospitalId: 'H-1' },
      userRoles,
      currentRole: row.curr_role
    }),
    initialize: () => undefined
  });
  actor.initialize();
  return new AccessControlService(actor);
}

describe('前端的權限對照表（specs-ui/access-permissions）', () => {
  const spec = UI_RULES['access-permissions'];

  it('規格有範例', () => {
    expect(spec.rows.length).toBeGreaterThan(0);
  });

  it('規格的欄位涵蓋程式裡每一個權限與每一個有進入條件的頁面', () => {
    // 程式多了一個權限或頁面而規格沒有跟著加欄位時，這裡會紅
    const permissions: Record<AccessPermission, true> = {
      VIEW_SAMPLING_BATCH_LIST: true, VIEW_SAMPLING_BATCH_METRICS: true, VIEW_SAMPLING_BATCH_CASES: true,
      RETRY_SAMPLING_BATCH: true, EXECUTE_SAMPLING: true, VIEW_CASE_ASSIGNMENT_PAGE: true
    };
    const pages: Record<AccessPage, true> = { UI_006_SAMPLING_EXECUTE: true, UI_007_BATCH_LIST: true, UI_011_CASE_ASSIGNMENT: true };
    expect(PERMISSION_COLUMNS.map(([, permission]): string => permission).sort()).toEqual(Object.keys(permissions).sort());
    expect(PAGE_COLUMNS.map(([, page]): string => page).sort()).toEqual(Object.keys(pages).sort());
  });

  spec.rows.forEach((row: Row, index: number) => {
    it(`第 ${index + 1} 列：${row.roles}／currRole=${row.curr_role}`, () => {
      const access = accessOf(row);

      for (const [column, permission] of PERMISSION_COLUMNS) {
        expect(access.hasAnyPermission(permission)).withContext(`權限 ${permission}`).toBe(row[column] as boolean);
      }
      for (const [column, page] of PAGE_COLUMNS) {
        expect(access.canAccessPage(page)).withContext(`進得了 ${page}`).toBe(row[column] as boolean);
      }
    });
  });
});
