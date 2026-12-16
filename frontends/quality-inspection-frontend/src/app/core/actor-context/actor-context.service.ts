import { Inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { distinctUntilChanged, map, shareReplay } from 'rxjs/operators';

import { ACTOR_CONTEXT_SOURCE, ActorContextSource } from './actor-context-source';
import { ActorContext, CanonicalActorRole, EMPTY_ACTOR_CONTEXT } from './actor-context.model';
import { canonicalizeRole, normalizeActorContext } from './actor-role.resolver';

@Injectable({ providedIn: 'root' })
export class ActorContextService {
  private currentSnapshot: ActorContext = EMPTY_ACTOR_CONTEXT;

  readonly context$: Observable<ActorContext> = this.source.rawState$.pipe(
    map(rawState => normalizeActorContext(rawState)),
    distinctUntilChanged((previous, current) => JSON.stringify(previous) === JSON.stringify(current)),
    map(context => {
      this.currentSnapshot = context;
      return context;
    }),
    shareReplay({ bufferSize: 1, refCount: true })
  );

  constructor(@Inject(ACTOR_CONTEXT_SOURCE) private readonly source: ActorContextSource) {}

  initialize(): void {
    this.source.initialize();
    this.context$.subscribe();
  }

  getSnapshot(): ActorContext {
    return this.currentSnapshot;
  }

  resolvePrimaryRole(fallbackRole: CanonicalActorRole): CanonicalActorRole {
    // 登入脈絡的主要角色已經照 ACTOR-03 決定好；沒有任何角色時才用頁面給的預設值（D-180 第 7 點）
    return this.currentSnapshot.currentRole ?? fallbackRole;
  }

  toCanonicalRole(role: string | null | undefined): CanonicalActorRole | null {
    return canonicalizeRole(role);
  }

  isManagementRole(role: string | null | undefined): boolean {
    return this.toCanonicalRole(role) === 'HOSPITAL_MANAGER';
  }

  hasHospitalScope(context: ActorContext = this.currentSnapshot): boolean {
    return context.hospitalId !== null;
  }
}
