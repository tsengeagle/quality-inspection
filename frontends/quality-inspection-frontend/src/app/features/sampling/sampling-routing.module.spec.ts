import { samplingRoutes } from './sampling-routing.module';

describe('sampling route policy rollout', () => {
  it('formalizes role policy for the batch list and execute routes', () => {
    const batchListRoute = samplingRoutes.find(route => route.path === 'batches');
    const executeRoute = samplingRoutes.find(route => route.path === ':projectId');

    // D-182：data 另外帶著 page（真正的頁面元件），這裡只看權限的部分
    expect(batchListRoute?.data).toEqual(jasmine.objectContaining({
      accessPage: 'UI_007_BATCH_LIST',
      roles: ['HOSPITAL_MANAGER', 'AUDITOR', 'SYSTEM_ADMIN']
    }));
    expect(executeRoute?.data).toEqual(jasmine.objectContaining({
      accessPage: 'UI_006_SAMPLING_EXECUTE',
      roles: ['HOSPITAL_MANAGER'],
      requiresHospitalScope: true
    }));
  });
});
