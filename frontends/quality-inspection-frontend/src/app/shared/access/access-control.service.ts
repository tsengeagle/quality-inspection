import { Injectable } from '@angular/core';

import { ActorContext, CanonicalActorRole } from '@core/actor-context/actor-context.model';
import { ActorContextService } from '@core/actor-context/actor-context.service';

import {
  ACCESS_PAGE_POLICIES,
  AccessCheck,
  AccessPage,
  AccessProfile,
  AccessPermission,
  ROLE_PERMISSION_MAP
} from './access-control.model';

/**
 * 前端的權限判斷（specs-ui/access-permissions/，D-180）。
 * 持有的角色只看登入脈絡的 roles；權限是各角色的聯集；沒有角色時沒有任何權限。
 */
@Injectable({ providedIn: 'root' })
export class AccessControlService {
  constructor(private readonly actorContextService: ActorContextService) {}

  getProfile(context: ActorContext): AccessProfile {
    const actorRoles = Array.from(new Set(context.roles));
    const permissions = Array.from(new Set(actorRoles.flatMap(role => ROLE_PERMISSION_MAP[role] ?? [])));

    return { actorRoles, permissions };
  }

  hasAnyRole(roles: CanonicalActorRole[] | CanonicalActorRole, context: ActorContext = this.actorContextService.getSnapshot()): boolean {
    const expectedRoles = Array.isArray(roles) ? roles : [roles];
    const profile = this.getProfile(context);

    return expectedRoles.some(role => profile.actorRoles.includes(role));
  }

  hasAnyPermission(permissions: AccessPermission[] | AccessPermission, context: ActorContext = this.actorContextService.getSnapshot()): boolean {
    const expectedPermissions = Array.isArray(permissions) ? permissions : [permissions];
    const profile = this.getProfile(context);

    return expectedPermissions.some(permission => profile.permissions.includes(permission));
  }

  /** 條件裡給的每一項都要成立；什麼都沒給時不成立（DIRECTIVE-03，D-180 第 11 點）。 */
  canAccess(check: AccessCheck, context: ActorContext = this.actorContextService.getSnapshot()): boolean {
    const profile = this.getProfile(context);
    const groups: AccessPermission[][] = [];

    if (check.page) {
      groups.push(ACCESS_PAGE_POLICIES[check.page].anyPermissions ?? []);
    }
    if (check.anyPermissions?.length) {
      groups.push(check.anyPermissions);
    }
    if (groups.length === 0) {
      return false;
    }

    return groups.every(group => group.some(permission => profile.permissions.includes(permission)));
  }

  canAccessPage(page: AccessPage, context: ActorContext = this.actorContextService.getSnapshot()): boolean {
    return this.canAccess({ page }, context);
  }
}
