import { Injectable } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivate, CanActivateChild, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { Observable } from 'rxjs';
import { map, take } from 'rxjs/operators';

import { ActorContextService } from '@core/actor-context/actor-context.service';
import { AccessControlService } from '@shared/access/access-control.service';

@Injectable({ providedIn: 'root' })
export class ProjectionGuard implements CanActivate, CanActivateChild {
  constructor(
    private readonly actorContextService: ActorContextService,
    private readonly accessControlService: AccessControlService,
    private readonly router: Router
  ) {}

  canActivate(route: ActivatedRouteSnapshot, _state: RouterStateSnapshot): Observable<boolean | UrlTree> {
    return this.evaluateRoute(route);
  }

  canActivateChild(childRoute: ActivatedRouteSnapshot, _state: RouterStateSnapshot): Observable<boolean | UrlTree> {
    return this.evaluateRoute(childRoute);
  }

  private evaluateRoute(route: ActivatedRouteSnapshot): Observable<boolean | UrlTree> {
    return this.actorContextService.context$.pipe(
      take(1),
      map(context => {
        const metadataOnlyRoleRequired = route.data['metadataOnlyRoleRequired'] === true;

        if (!metadataOnlyRoleRequired) {
          return true;
        }

        if (!this.accessControlService.isResolvedContext(context)) {
          return false;
        }

        return this.accessControlService.canAccess({ projectionType: 'METADATA_ONLY' }, context);
      }),
      // 擋下時導到 forbidden 頁，不停在空白頁（UI-007 §9.4、UI-009 §8.4、UI-017 等頁面規格）
      map(allowed => (allowed ? true : this.router.createUrlTree(['/forbidden'])))
    );
  }
}
