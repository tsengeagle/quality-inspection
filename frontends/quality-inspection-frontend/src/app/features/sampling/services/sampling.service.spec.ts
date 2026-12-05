import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '@env/environment';
import { contractResponse } from '../../../contract/contract-fixture';
import { SamplingService } from './sampling.service';

const BATCHES = `${environment.apiBasePath}/sampling-batches`;
const PROJECTS = `${environment.apiBasePath}/review-projects`;

// 假回應經過 contract-fixture（D-099 第 5、6 點）：形狀由 specs/sampling-batch/http.yaml 決定
describe('SamplingService', () => {
  let service: SamplingService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HttpClientTestingModule] });
    service = TestBed.inject(SamplingService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sends RETRYABLE as status=FAILED and maps a batch row', () => {
    let items: unknown[] | undefined;
    service.getBatches({ status: 'RETRYABLE', projectId: 'PROJECT-001', page: 0, size: 20 }).subscribe(r => (items = r.items));

    const req = http.expectOne(r => r.url === BATCHES);
    expect(req.request.params.get('status')).toBe('FAILED');
    expect(req.request.params.get('projectId')).toBe('PROJECT-001');
    req.flush(contractResponse('GET /sampling-batches', {
      content: [{
        batchId: 'BATCH-001', projectId: 'PROJECT-001', projectName: '品質審查專案', executionMode: 'MANUAL', status: 'FAILED',
        populationCount: 120, eligibleCount: 80, excludedCount: 40, selectedCount: 0,
        projectVersionId: 'PV-001', projectVersionNumber: 1, retryOfBatchId: null,
        startedAt: '2026-04-01T00:00:00Z', finishedAt: '2026-04-01T00:10:00Z'
      }],
      page: 0, size: 20, totalElements: 1, totalPages: 1
    }));

    expect(items?.length).toBe(1);
    expect(items?.[0]).toEqual(jasmine.objectContaining({
      batchId: 'BATCH-001', status: 'FAILED', projectName: '品質審查專案',
      createdAt: '2026-04-01T00:00:00Z', populationCount: 120, eligibleCount: 80
    }));
  });

  it('posts the preview command and returns the three counts', () => {
    let result: unknown;
    service.previewSampling('PROJECT-001').subscribe(r => (result = r));

    const req = http.expectOne(`${PROJECTS}/PROJECT-001/sampling/preview`);
    expect(req.request.method).toBe('POST');
    req.flush(contractResponse('POST /review-projects/{projectId}/sampling/preview', {
      populationCount: 120, eligibleCount: 80, excludedCount: 40
    }));

    expect(result).toEqual({ populationCount: 120, eligibleCount: 80, excludedCount: 40 });
  });

  it('posts the execute command and returns the new batch id', () => {
    let result: unknown;
    service.executeSampling('PROJECT-001').subscribe(r => (result = r));

    const req = http.expectOne(`${PROJECTS}/PROJECT-001/sampling/execute`);
    expect(req.request.method).toBe('POST');
    req.flush(contractResponse('POST /review-projects/{projectId}/sampling/execute', { batchId: 'BATCH-002' }));

    expect(result).toEqual({ batchId: 'BATCH-002' });
  });

  it('posts the retry command and returns the new batch id', () => {
    let result: unknown;
    service.retrySamplingBatch('BATCH-001').subscribe(r => (result = r));

    const req = http.expectOne(`${BATCHES}/BATCH-001/retry`);
    expect(req.request.method).toBe('POST');
    req.flush(contractResponse('POST /sampling-batches/{batchId}/retry', { batchId: 'BATCH-003' }));

    expect(result).toEqual({ batchId: 'BATCH-003' });
  });

  it('keeps a null blockedReason and summary of the execute context', () => {
    let result: { blockedReason: unknown; postExecuteSummary: unknown; projectName: string } | undefined;
    service.getExecuteContext('PROJECT-001').subscribe(r => (result = r));

    http.expectOne(`${PROJECTS}/PROJECT-001/sampling/execute-context`)
      .flush(contractResponse('GET /review-projects/{projectId}/sampling/execute-context', {
        projectId: 'PROJECT-001', projectName: '品質審查專案', hospitalId: 'H001', projectStatus: 'ACTIVE', versionNo: 1,
        scoreSheetId: 'ss-test', qualityThreshold: '未設定', ruleSummary: '專案版本：v1',
        previewReady: false, executing: false, executeFailed: false, executedBatchId: null,
        blockedReason: null, previewStats: null, postExecuteSummary: null
      }));

    expect(result?.projectName).toBe('品質審查專案');
    expect(result?.blockedReason).toBeNull();
    expect(result?.postExecuteSummary).toBeNull();
  });
});
