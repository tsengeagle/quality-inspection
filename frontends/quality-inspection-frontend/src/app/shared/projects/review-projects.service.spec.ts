import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '@env/environment';
import { contractVariantResponse } from '../../contract/contract-fixture';
import { ListReviewProjectsAfterData, ListReviewProjectsBeforeData } from '../../contract/http-contract.generated';
import { ProjectOption, ReviewProjectsService, toProjectOptions } from './review-projects.service';

const URL = `${environment.apiBasePath}/review-projects`;

type ProjectItem = ListReviewProjectsAfterData['items'][number];

function project(overrides: Partial<ProjectItem> = {}): ProjectItem {
  return {
    projectId: 'PRJ-001', hospitalId: 'H001', name: '門診病歷審查', description: null, medicalRecordTypes: ['OUTPATIENT'],
    status: 'ACTIVE', scoreSheetVersionId: null, currentVersionNumber: 1, currentVersionPublished: true,
    qualityThreshold: 7, initialReviewWeight: 0.5, rereviewWeight: 0.5,
    ...overrides
  };
}

// D-117；UI-015 §3.1、UI-009 §4.3「專案的下拉選單」
describe('ReviewProjectsService', () => {
  let service: ReviewProjectsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HttpClientTestingModule] });
    service = TestBed.inject(ReviewProjectsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('calls GET /review-projects without params and maps each item to an option, in response order', () => {
    let result: ProjectOption[] | undefined;
    service.listOptions().subscribe(r => (result = r));

    const req = http.expectOne(r => r.url === URL);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys()).toEqual([]);
    req.flush(contractVariantResponse('GET /review-projects', 'after', {
      items: [project({ projectId: 'PRJ-B', name: '乙專案' }), project({ projectId: 'PRJ-A', name: '甲專案' })]
    }));

    expect(result).toEqual([
      { projectId: 'PRJ-B', label: '乙專案' },
      { projectId: 'PRJ-A', label: '甲專案' }
    ]);
  });

  // D-148 第 2 點：過渡期間程式可能還是回沒有計分輸入的 before 形狀；選單只用名稱
  it('maps the items the same way when they have no scoring inputs', () => {
    let result: ProjectOption[] | undefined;
    service.listOptions().subscribe(r => (result = r));

    const before: ListReviewProjectsBeforeData['items'][number] = {
      projectId: 'PRJ-A', hospitalId: 'H001', name: '甲專案', description: null, status: 'ACTIVE',
      scoreSheetVersionId: null, currentVersionNumber: 1, currentVersionPublished: true
    };
    http.expectOne(r => r.url === URL).flush(contractVariantResponse('GET /review-projects', 'before', { items: [before] }));

    expect(result).toEqual([{ projectId: 'PRJ-A', label: '甲專案' }]);
  });

  it('passes the error through so the caller can show 專案清單載入失敗', () => {
    let failed = false;
    service.listOptions().subscribe({ error: () => (failed = true) });
    http.expectOne(r => r.url === URL).flush(null, { status: 403, statusText: 'Forbidden' });
    expect(failed).toBeTrue();
  });
});

describe('toProjectOptions (D-117 第 4 點)', () => {
  it('shows the name alone when it is unique', () => {
    expect(toProjectOptions([project()])).toEqual([{ projectId: 'PRJ-001', label: '門診病歷審查' }]);
  });

  it('appends the project id only to the names that appear more than once', () => {
    const options = toProjectOptions([
      project({ projectId: 'PRJ-001', name: '年度審查' }),
      project({ projectId: 'PRJ-002', name: '年度審查' }),
      project({ projectId: 'PRJ-003', name: '急診審查' })
    ]);
    expect(options.map(o => o.label)).toEqual(['年度審查（PRJ-001）', '年度審查（PRJ-002）', '急診審查']);
  });

  it('lists deactivated projects and marks them 已停用', () => {
    const options = toProjectOptions([project({ status: 'DEACTIVATED' })]);
    expect(options).toEqual([{ projectId: 'PRJ-001', label: '門診病歷審查（已停用）' }]);
  });

  it('puts the id before the 已停用 mark when both apply', () => {
    const options = toProjectOptions([
      project({ projectId: 'PRJ-001', name: '年度審查', status: 'DEACTIVATED' }),
      project({ projectId: 'PRJ-002', name: '年度審查' })
    ]);
    expect(options.map(o => o.label)).toEqual(['年度審查（PRJ-001）（已停用）', '年度審查（PRJ-002）']);
  });

  it('returns an empty list for no projects', () => {
    expect(toProjectOptions([])).toEqual([]);
  });
});
