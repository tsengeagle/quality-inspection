import { CanonicalActorRole } from '@core/actor-context/actor-context.model';

export type AccessPermission =
  | 'VIEW_SAMPLING_BATCH_LIST'
  | 'VIEW_SAMPLING_BATCH_METRICS'
  | 'VIEW_SAMPLING_BATCH_CASES'
  | 'RETRY_SAMPLING_BATCH'
  | 'EXECUTE_SAMPLING'
  | 'VIEW_CASE_ASSIGNMENT_PAGE';

export type AccessPage = 'UI_006_SAMPLING_EXECUTE' | 'UI_007_BATCH_LIST' | 'UI_011_CASE_ASSIGNMENT';

/** 一個條件：符合某一頁的進入條件，或有其中一個權限。兩個都給時都要成立；都沒給時不成立（DIRECTIVE-03）。 */
export interface AccessCheck {
  page?: AccessPage;
  anyPermissions?: AccessPermission[];
}

export interface AccessProfile {
  /** 持有的角色：只看登入脈絡的 roles（ACCESS-03） */
  actorRoles: CanonicalActorRole[];
  permissions: AccessPermission[];
}

export interface AccessPagePolicy extends Omit<AccessCheck, 'page'> {}

/** 頁面的進入條件（specs-ui/access-permissions/ 的 ACCESS-04）。院區由 ScopeGuard 看 hospitalId（ROUTE-04）。 */
export const ACCESS_PAGE_POLICIES: Record<AccessPage, AccessPagePolicy> = {
  // D-168 第 7 點：同時持有 SYSTEM_ADMIN 的管理者也進得了（後端只檢查持有 HOSPITAL_MANAGER）
  UI_006_SAMPLING_EXECUTE: {
    anyPermissions: ['EXECUTE_SAMPLING']
  },
  UI_007_BATCH_LIST: {
    anyPermissions: ['VIEW_SAMPLING_BATCH_LIST']
  },
  UI_011_CASE_ASSIGNMENT: {
    anyPermissions: ['VIEW_CASE_ASSIGNMENT_PAGE']
  }
};

export const ROLE_PERMISSION_MAP: Record<CanonicalActorRole, AccessPermission[]> = {
  // D-169 第 3 點（UI007-ROW-02）：SYSTEM_ADMIN 看得到批次列表的「查看案件」；進去之後是 metadata 視角
  // D-170 第 3 點（UI007-PAGE-07）：批次的筆數不是案件的內容，SYSTEM_ADMIN 看得到四個件數（D-123）
  SYSTEM_ADMIN: ['VIEW_SAMPLING_BATCH_LIST', 'VIEW_SAMPLING_BATCH_METRICS', 'VIEW_SAMPLING_BATCH_CASES'],
  HOSPITAL_MANAGER: [
    'VIEW_SAMPLING_BATCH_LIST',
    'VIEW_SAMPLING_BATCH_METRICS',
    'VIEW_SAMPLING_BATCH_CASES',
    'RETRY_SAMPLING_BATCH',
    'EXECUTE_SAMPLING',
    'VIEW_CASE_ASSIGNMENT_PAGE'
  ],
  AUDITOR: [
    'VIEW_SAMPLING_BATCH_LIST',
    'VIEW_SAMPLING_BATCH_METRICS',
    'VIEW_SAMPLING_BATCH_CASES'
  ],
  REREVIEWER: [],
  REVIEWER: []
};
