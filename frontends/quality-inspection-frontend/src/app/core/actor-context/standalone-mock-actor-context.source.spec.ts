import { firstValueFrom } from 'rxjs';

import { resolveStandaloneState, StandaloneMockActorContextSource } from './standalone-mock-actor-context.source';

describe('StandaloneMockActorContextSource', () => {
  it('defaults to the hospital manager when the url has no actor', () => {
    const state = resolveStandaloneState('');

    expect(state.userRoles).toEqual(['HOSPITAL_MANAGER']);
    expect(state.currentRole).toBe('HOSPITAL_MANAGER');
    expect(state.userInfo?.userId).toBe('standalone-manager');
    expect(state.userInfo?.hospitalId).toBe('HOSPITAL-001');
  });

  it('switches to the role named in the url', () => {
    const state = resolveStandaloneState('?standaloneActor=REVIEWER');

    expect(state.userRoles).toEqual(['REVIEWER']);
    expect(state.currentRole).toBe('REVIEWER');
    expect(state.userInfo?.userId).toBe('standalone-reviewer');
    expect(state.userInfo?.hospitalId).toBe('HOSPITAL-001');
  });

  it('accepts several roles separated by commas, in any letter case', () => {
    const state = resolveStandaloneState('?other=1&standaloneActor=reviewer, REREVIEWER');

    expect(state.userRoles).toEqual(['REVIEWER', 'REREVIEWER']);
    expect(state.currentRole).toBe('REVIEWER');
  });

  it('keeps the manager when any requested role is unknown', () => {
    expect(resolveStandaloneState('?standaloneActor=REVIEWER,ROOT').userRoles).toEqual(['HOSPITAL_MANAGER']);
    expect(resolveStandaloneState('?standaloneActor=').userRoles).toEqual(['HOSPITAL_MANAGER']);
    expect(resolveStandaloneState('?standaloneActor=,').userRoles).toEqual(['HOSPITAL_MANAGER']);
  });

  it('emits the state resolved from the search string it was built with', async () => {
    const source = new StandaloneMockActorContextSource('?standaloneActor=REREVIEWER');

    expect((await firstValueFrom(source.rawState$)).userRoles).toEqual(['REREVIEWER']);
  });
});
