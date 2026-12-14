import { BehaviorSubject } from 'rxjs';

import { ActorContextSource } from './actor-context-source';
import { RawShellContextState } from './actor-context.model';

const STANDALONE_MOCK_STATE: RawShellContextState = {
  userInfo: {
    userId: 'standalone-manager',
    userName: 'Standalone Manager',
    hospitalId: 'HOSPITAL-001'
  },
  userRoles: ['HOSPITAL_MANAGER'],
  currentRole: 'HOSPITAL_MANAGER'
};

/** 網址參數的名稱：?standaloneActor=REVIEWER，多個角色用逗號分開。 */
export const STANDALONE_ACTOR_PARAM = 'standaloneActor';

const SELECTABLE_ROLES = ['SYSTEM_ADMIN', 'HOSPITAL_MANAGER', 'AUDITOR', 'REREVIEWER', 'REVIEWER'];

/**
 * 獨立模式的假登入脈絡（D-168 第 3 點之後補的）：預設是管理者；
 * 網址帶 ?standaloneActor=<角色> 時改成那個身分，讓獨立模式與 E2E 進得了只給醫師的作業頁。
 * 只在應用程式啟動時讀一次；重新整理而沒有帶參數就回到管理者。
 * 參數裡有不認得的角色時整個不採用，維持管理者。只有獨立模式用這個來源；整合模式的登入脈絡來自外殼。
 */
export function resolveStandaloneState(search: string): RawShellContextState {
  const requested = new URLSearchParams(search).get(STANDALONE_ACTOR_PARAM);
  if (!requested) {
    return STANDALONE_MOCK_STATE;
  }

  const roles = requested.split(',').map(role => role.trim().toUpperCase()).filter(role => role.length > 0);
  if (roles.length === 0 || roles.some(role => !SELECTABLE_ROLES.includes(role))) {
    return STANDALONE_MOCK_STATE;
  }

  const label = roles.join('+').toLowerCase();
  return {
    userInfo: {
      userId: `standalone-${label}`,
      userName: `Standalone ${label}`,
      hospitalId: 'HOSPITAL-001'
    },
    userRoles: roles,
    currentRole: roles[0]
  };
}

export class StandaloneMockActorContextSource implements ActorContextSource {
  private readonly rawStateSubject: BehaviorSubject<RawShellContextState>;

  readonly rawState$;

  constructor(search: string = typeof window === 'undefined' ? '' : window.location.search) {
    this.rawStateSubject = new BehaviorSubject<RawShellContextState>(resolveStandaloneState(search));
    this.rawState$ = this.rawStateSubject.asObservable();
  }

  initialize(): void {
    // Standalone mode uses a stable mock payload with the same normalized shape as integrated mode.
  }
}
