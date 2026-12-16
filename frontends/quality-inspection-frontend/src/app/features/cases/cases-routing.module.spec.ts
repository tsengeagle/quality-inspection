import { casesRoutes } from './cases-routing.module';

describe('cases route policy rollout', () => {
  it('formalizes manager-only assignment access with hospital scope requirements', () => {
    const assignmentRoute = casesRoutes.find(route => route.path === ':caseId/assign');

    // D-182：data 另外帶著 page（真正的頁面元件），這裡只看權限的部分
    expect(assignmentRoute?.data).toEqual(jasmine.objectContaining({
      accessPage: 'UI_011_CASE_ASSIGNMENT',
      roles: ['HOSPITAL_MANAGER'],
      requiresHospitalScope: true
    }));
  });
});
