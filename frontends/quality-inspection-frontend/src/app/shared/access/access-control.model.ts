import { CanonicalActorRole } from '@core/actor-context/actor-context.model';

export type AccessPermission =
  | 'VIEW_SAMPLING_BATCH_LIST'
  | 'VIEW_SAMPLING_BATCH_METRICS'
  | 'VIEW_SAMPLING_BATCH_CASES'
  | 'RETRY_SAMPLING_BATCH'
  | 'EXECUTE_SAMPLING'
  | 'VIEW_CASE_ASSIGNMENT_PAGE';

export type AccessScope =
  | 'GLOBAL_METADATA'
  | 'HOSPITAL'
  | 'AUTHORIZED_HOSPITALS'
  | 'SELF_ASSIGNED'
  | 'SELF_SUBMITTED';

export type AccessProjectionType = 'FULL' | 'METADATA_ONLY';

export type AccessPage = 'UI_006_SAMPLING_EXECUTE' | 'UI_007_BATCH_LIST' | 'UI_011_CASE_ASSIGNMENT';

export interface AccessCheck {
  page?: AccessPage;
  anyRoles?: CanonicalActorRole[];
  anyPermissions?: AccessPermission[];
  allPermissions?: AccessPermission[];
  requiredScopes?: AccessScope[];
  projectionType?: AccessProjectionType;
}

export interface AccessProfile {
  currentRole: CanonicalActorRole | null;
  actorRoles: CanonicalActorRole[];
  permissions: AccessPermission[];
  scopes: AccessScope[];
  projectionType: AccessProjectionType;
  hospitalId: string | null;
  userId: string | null;
  isResolved: boolean;
}

export interface AccessPagePolicy extends Omit<AccessCheck, 'page'> {}

export const ACCESS_PAGE_POLICIES: Record<AccessPage, AccessPagePolicy> = {
  // D-168 第 7 點：不要求 FULL 投影。同時持有 SYSTEM_ADMIN 的管理者也進得了（後端只檢查持有 HOSPITAL_MANAGER）
  UI_006_SAMPLING_EXECUTE: {
    anyPermissions: ['EXECUTE_SAMPLING'],
    requiredScopes: ['HOSPITAL']
  },
  UI_007_BATCH_LIST: {
    anyPermissions: ['VIEW_SAMPLING_BATCH_LIST']
  },
  UI_011_CASE_ASSIGNMENT: {
    anyPermissions: ['VIEW_CASE_ASSIGNMENT_PAGE'],
    requiredScopes: ['HOSPITAL']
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

export const ROLE_SCOPE_MAP: Record<CanonicalActorRole, AccessScope[]> = {
  SYSTEM_ADMIN: ['GLOBAL_METADATA'],
  HOSPITAL_MANAGER: ['HOSPITAL'],
  AUDITOR: ['AUTHORIZED_HOSPITALS'],
  REREVIEWER: ['SELF_ASSIGNED', 'SELF_SUBMITTED'],
  REVIEWER: ['SELF_ASSIGNED', 'SELF_SUBMITTED']
};
