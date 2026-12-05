import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { of, throwError } from 'rxjs';

import { ActorContextService } from '@core/actor-context/actor-context.service';
import { CaseSummaryHeaderComponent } from '../components/case-summary-header/case-summary-header.component';
import { ModeIndicatorStripComponent } from '../components/mode-indicator-strip/mode-indicator-strip.component';
import { ProjectionNoticeBannerComponent } from '../components/projection-notice-banner/projection-notice-banner.component';
import { StatusOrBlockedBannerComponent } from '../components/status-or-blocked-banner/status-or-blocked-banner.component';
import {
  CaseDetailViewModel,
  CaseMetadataViewModel,
  CaseScoreSheetViewModel,
  CasesService,
  SubmissionDetailViewModel,
  SubmissionSummaryItem
} from '../services/cases.service';
import { casesRoutes } from '../cases-routing.module';
import { CaseDetailPageComponent } from './case-detail-page.component';
import { CaseControlCenterNavComponent } from './components/case-control-center-nav/case-control-center-nav.component';
import { InitialSummaryRegionComponent } from './components/initial-summary-region/initial-summary-region.component';
import { LifecycleProgressRegionComponent } from './components/lifecycle-progress-region/lifecycle-progress-region.component';
import { SubmissionAnswersRegionComponent } from './components/submission-answers-region/submission-answers-region.component';
import { ScoreSheetAnswerFormComponent } from '../components/score-sheet-answer-form/score-sheet-answer-form.component';
import { RereviewSummaryRegionComponent } from './components/rereview-summary-region/rereview-summary-region.component';

function buildDetail(overrides: Partial<CaseDetailViewModel> = {}): CaseDetailViewModel {
  return {
    caseId: 'CASE-010',
    status: 'PENDING_INITIAL_REVIEW',
    projectionType: 'FULL',
    actorRole: 'REVIEWER',
    isOwner: false,
    batchId: 'BATCH-001',
    hospitalId: 'H001',
    reviewerId: 'reviewer-1',
    rereviewerId: 'rereviewer-1',
    medicalRecordType: 'OUTPATIENT',
    sourceCaseKey: 'SK-001',
    submissions: [],
    latestRereviewSubmissionId: null,
    ...overrides
  };
}

class ActorContextServiceStub {
  toCanonicalRole(role: string | null | undefined): string | null {
    switch (role) {
      case 'MANAGER':
        return 'HOSPITAL_MANAGER';
      case 'ADMIN':
      case 'SYSADMIN':
        return 'SYSTEM_ADMIN';
      case 'SYSTEM_ADMIN':
      case 'HOSPITAL_MANAGER':
      case 'AUDITOR':
      case 'REREVIEWER':
      case 'REVIEWER':
        return role;
      default:
        return null;
    }
  }

  isManagementRole(role: string | null | undefined): boolean {
    return this.toCanonicalRole(role) === 'HOSPITAL_MANAGER';
  }
}

describe('CaseDetailPageComponent', () => {
  let fixture: ComponentFixture<CaseDetailPageComponent>;
  let component: CaseDetailPageComponent;
  let casesService: jasmine.SpyObj<CasesService>;

  const activatedRouteStub = {
    snapshot: {
      paramMap: convertToParamMap({ caseId: 'CASE-010' })
    }
  };

  beforeEach(async () => {
    casesService = jasmine.createSpyObj<CasesService>('CasesService', [
      'getCaseDetailOrMetadata', 'getCaseScoreSheet', 'getSubmissionDetail'
    ]);
    casesService.getCaseScoreSheet.and.returnValue(of({ caseId: 'CASE-010', scoreSheetVersionId: 'SS-001', sections: [] }));

    await TestBed.configureTestingModule({
      declarations: [
        CaseDetailPageComponent,
        CaseSummaryHeaderComponent,
        StatusOrBlockedBannerComponent,
        ModeIndicatorStripComponent,
        ProjectionNoticeBannerComponent,
        CaseControlCenterNavComponent,
        InitialSummaryRegionComponent,
        RereviewSummaryRegionComponent,
        LifecycleProgressRegionComponent,
        SubmissionAnswersRegionComponent,
        ScoreSheetAnswerFormComponent
      ],
      providers: [
        { provide: ActivatedRoute, useValue: activatedRouteStub },
        { provide: Router, useValue: jasmine.createSpyObj<Router>('Router', ['navigate']) },
        { provide: CasesService, useValue: casesService },
        { provide: ActorContextService, useValue: new ActorContextServiceStub() }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(CaseDetailPageComponent);
    component = fixture.componentInstance;
  });

  function render(detail: CaseDetailViewModel | CaseMetadataViewModel): void {
    casesService.getCaseDetailOrMetadata.and.returnValue(of(detail));
    fixture.detectChanges();
  }

  it('resolves the metadata-only control center from the seven-field metadata view model (D-036、D-094)', () => {
    render({
      projectionType: 'METADATA_ONLY',
      caseId: 'CASE-010',
      status: 'REREVIEW_IN_PROGRESS',
      projectName: '品質審查專案',
      hospitalId: 'H001',
      reviewerId: 'reviewer-1',
      rereviewerId: null,
      updatedAt: '2026-11-19T09:00:00Z'
    });

    expect(component.mode).toBe('METADATA_CONTROL_CENTER');
    expect(component.showProjectionNotice).toBeTrue();
    expect(component.showBanner).toBeFalse();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('app-status-or-blocked-banner')).toBeNull();
    expect(element.textContent).toContain('控制中心（Metadata）');
    // UI-010 §5.5：頁首的狀態來自 caseStatus
    expect(element.querySelector('app-case-summary-header')?.textContent).toContain('REREVIEW_IN_PROGRESS');
    // 案件 metadata 區塊：七欄裡頁首以外的五欄
    const block = element.querySelector('[data-testid="case-metadata-block"]');
    expect(block).not.toBeNull();
    expect(element.querySelector('[data-testid="case-metadata-project-name"]')?.textContent).toContain('品質審查專案');
    expect(element.querySelector('[data-testid="case-metadata-hospital-id"]')?.textContent).toContain('H001');
    expect(element.querySelector('[data-testid="case-metadata-reviewer-id"]')?.textContent).toContain('reviewer-1');
    expect(element.querySelector('[data-testid="case-metadata-rereviewer-id"]')?.textContent).toContain('—');
    expect(element.querySelector('[data-testid="case-metadata-updated-at"]')?.textContent).toContain('2026-11-19 17:00');
    // 摘要區不顯示；生命週期與「Revision 歷程」保留
    expect(element.querySelector('app-initial-summary-region')).toBeNull();
    expect(element.querySelector('app-rereview-summary-region')).toBeNull();
    expect(element.querySelector('app-lifecycle-progress-region')).not.toBeNull();
    expect(element.textContent).toContain('Revision 歷程');
    expect(element.textContent).not.toContain('初審作業');
    expect(element.textContent).not.toContain('複審作業');
    expect(element.textContent).not.toContain('案件指派');
  });

  // D-111 第 4 點：full 形狀顯示截止日（沒有值是「—」）；metadata 形狀不顯示這一格
  it('shows the due date of a full case detail and none for the metadata shape', () => {
    render(buildDetail({ dueAt: '2026-12-31T04:00:00Z' }));
    expect(component.dueAtText).toBe('2026-12-31 12:00');

    component.caseDetail = buildDetail({ dueAt: null });
    expect(component.dueAtText).toBe('—');

    component.caseDetail = null;
    expect(component.dueAtText).toBeNull();
  });

  it('navigates from the Revision 歷程 button to a route that exists', () => {
    render(buildDetail({ status: 'PENDING_INITIAL_REVIEW', actorRole: 'HOSPITAL_MANAGER' }));
    const router = TestBed.inject(Router) as jasmine.SpyObj<Router>;
    const button = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.control-center-nav button'))
      .find(item => item.textContent?.includes('Revision 歷程')) as HTMLButtonElement;

    button.click();

    expect(router.navigate).toHaveBeenCalledOnceWith(['/cases', 'CASE-010', 'revisions']);
    // 導覽的目的地必須是路由表裡真的有的路徑（原本寫成 revision-history，被導到預設頁）
    expect(casesRoutes.some(route => route.path === ':caseId/revisions')).toBeTrue();
  });

  it('does not show the metadata block for a full case detail', () => {
    render(buildDetail({ status: 'PENDING_INITIAL_REVIEW', actorRole: 'HOSPITAL_MANAGER' }));

    expect(component.mode).toBe('FULL_CONTROL_CENTER');
    expect((fixture.nativeElement as HTMLElement).querySelector('[data-testid="case-metadata-block"]')).toBeNull();
  });

  it('resolves the full control center and keeps the shared region order', () => {
    render(buildDetail({
      status: 'PENDING_REREVIEW',
      actorRole: 'HOSPITAL_MANAGER',
      projectionType: 'FULL',
      isOwner: false,
      submissions: [
        {
          submissionId: 'SUB-002',
          stage: 'REREVIEW',
          reviewerId: 'rereviewer-1',
          status: 'SUBMITTED',
          revisionNo: 2,
          isCurrentEffective: true
        }
      ],
      latestRereviewSubmissionId: 'SUB-002'
    }));

    expect(component.mode).toBe('FULL_CONTROL_CENTER');

    const tags = Array.from((fixture.nativeElement as HTMLElement).children)
      .map(node => node.tagName.toLowerCase());
    expect(tags.slice(0, 2)).toEqual(['app-case-summary-header', 'app-mode-indicator-strip']);
    expect(fixture.nativeElement.textContent).toContain('案件指派');
    expect(fixture.nativeElement.textContent).toContain('Revision 歷程');
  });

  it('keeps legacy manager aliases scoped to foundation canonicalization only', () => {
    render(buildDetail({
      status: 'PENDING_REREVIEW',
      actorRole: 'MANAGER',
      projectionType: 'FULL',
      isOwner: false
    }));

    expect(component.mode).toBe('FULL_CONTROL_CENTER');
  });

  it('resolves role-limited access for owned reviewer cases', () => {
    render(buildDetail({
      status: 'PENDING_INITIAL_REVIEW',
      actorRole: 'REVIEWER',
      projectionType: 'FULL',
      isOwner: true,
      submissions: [
        {
          submissionId: 'SUB-003',
          stage: 'INITIAL',
          reviewerId: 'reviewer-1',
          status: 'SUBMITTED',
          revisionNo: 1,
          isCurrentEffective: true
        }
      ]
    }));

    expect(component.mode).toBe('ROLE_LIMITED');
    expect(fixture.nativeElement.textContent).toContain('初審作業');
    expect((fixture.nativeElement as HTMLElement).querySelector('app-initial-summary-region')).not.toBeNull();
    expect((fixture.nativeElement as HTMLElement).querySelector('app-rereview-summary-region')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('案件指派');
  });

  it('summarises a case without a rereview submission by its final score only (D-084 第 9 點)', () => {
    render(buildDetail({ status: 'CLOSED', finalScore: 88 }));
    expect(component.rereviewSummary).toBe('FINAL / 88');

    component.caseDetail = buildDetail({ status: 'CLOSED', finalScore: 0 });
    expect(component.rereviewSummary).toBe('FINAL / 0');

    component.caseDetail = buildDetail({ status: 'PENDING_INITIAL_REVIEW' });
    expect(component.rereviewSummary).toBeUndefined();
  });

  it('shows rereview summary for role-limited rereviewer cases only', () => {
    render(buildDetail({
      status: 'REREVIEW_IN_PROGRESS',
      actorRole: 'REREVIEWER',
      projectionType: 'FULL',
      isOwner: true,
      submissions: [
        {
          submissionId: 'SUB-004',
          stage: 'INITIAL',
          reviewerId: 'reviewer-1',
          status: 'SUBMITTED',
          revisionNo: 1,
          isCurrentEffective: false
        },
        {
          submissionId: 'SUB-005',
          stage: 'REREVIEW',
          reviewerId: 'rereviewer-1',
          status: 'SUBMITTED',
          revisionNo: 1,
          isCurrentEffective: true
        }
      ],
      latestRereviewSubmissionId: 'SUB-005'
    }));

    expect(component.mode).toBe('ROLE_LIMITED');
    expect((fixture.nativeElement as HTMLElement).querySelector('app-initial-summary-region')).not.toBeNull();
    expect((fixture.nativeElement as HTMLElement).querySelector('app-rereview-summary-region')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('複審作業');
    expect(fixture.nativeElement.textContent).not.toContain('案件指派');
  });

  it('resolves terminal mode and shows the blocked banner before the mode strip', () => {
    render(buildDetail({
      status: 'CLOSED',
      actorRole: 'HOSPITAL_MANAGER',
      projectionType: 'FULL',
      isOwner: false
    }));

    expect(component.mode).toBe('READONLY_TERMINAL');
    expect(component.showBanner).toBeTrue();

    const tags = Array.from((fixture.nativeElement as HTMLElement).children)
      .map(node => node.tagName.toLowerCase());
    expect(tags.slice(0, 3)).toEqual([
      'app-case-summary-header',
      'app-status-or-blocked-banner',
      'app-mode-indicator-strip'
    ]);
    expect(fixture.nativeElement.textContent).not.toContain('案件指派');
    expect(fixture.nativeElement.textContent).not.toContain('前往複審修正');
  });

  describe('案件載入失敗時的畫面（UI-010 §9.2、§9.3；實測的 Y-04）', () => {
    function renderLoadError(status: number): void {
      casesService.getCaseDetailOrMetadata.and.returnValue(throwError(() => ({ status })));
      fixture.detectChanges();
    }

    function element(): HTMLElement {
      return fixture.nativeElement as HTMLElement;
    }

    it('says the actor has no permission on 403 and shows no summary regions', () => {
      renderLoadError(403);

      expect(element().textContent).toContain('無權限查看此案件');
      expect(element().querySelector('.case-detail-content')).toBeNull();
      expect(element().textContent).not.toContain('已結案/取消');
      expect(element().textContent).not.toContain('終止狀態');
      expect(element().querySelector('[data-testid="case-detail-back-to-list"]')).not.toBeNull();
    });

    it('says the case does not exist on 404 and offers the way back to the list', () => {
      renderLoadError(404);

      expect(element().textContent).toContain('案件不存在');
      expect(element().querySelector('.case-detail-content')).toBeNull();
      expect(element().querySelector('[data-testid="case-detail-back-to-list"]')).not.toBeNull();
    });

    it('says loading failed on any other error', () => {
      renderLoadError(500);

      expect(element().textContent).toContain('案件載入失敗');
      expect(element().textContent).not.toContain('無權限');
      expect(element().querySelector('.case-detail-content')).toBeNull();
    });

    it('goes back to the case list', () => {
      renderLoadError(404);

      (element().querySelector('[data-testid="case-detail-back-to-list"]') as HTMLButtonElement).click();

      expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith(['/cases']);
    });
  });

  describe('作答內容區（UI-010 §4.5.1；實測的 X-03、Y-03）', () => {
    const scoreSheet: CaseScoreSheetViewModel = {
      caseId: 'CASE-010',
      scoreSheetVersionId: 'SS-001',
      sections: [{
        sectionId: 'SEC-1',
        title: '第一章',
        items: [
          { itemId: 'ITEM-1', code: 'q1', title: '病歷完整', scoreType: 'RANGE', maxScore: 30, weight: 1, requiredRule: 'ALWAYS_REQUIRED', conditionExpression: null },
          { itemId: 'ITEM-2', code: 'q2', title: '簽章', scoreType: 'BOOLEAN', maxScore: 10, weight: 1, requiredRule: 'OPTIONAL', conditionExpression: null }
        ]
      }]
    };

    function summary(overrides: Partial<SubmissionSummaryItem>): SubmissionSummaryItem {
      return {
        submissionId: 'SUB-I-1', stage: 'INITIAL', reviewerId: 'reviewer-1', status: 'SUBMITTED', revisionNo: 1,
        supersededBySubmissionId: null, isCurrentEffective: true, ...overrides
      };
    }

    function submission(overrides: Partial<SubmissionDetailViewModel>): SubmissionDetailViewModel {
      return {
        submissionId: 'SUB-I-1', caseId: 'CASE-010', stage: 'INITIAL', revisionNo: 1, status: 'SUBMITTED',
        reviewerId: 'reviewer-1', answers: [{ itemId: 'ITEM-1', answerValue: '24', derivedScore: 24 }, { itemId: 'ITEM-2', answerValue: 'true' }],
        comment: '初審的評語', totalScore: 34, submittedAt: '2026-12-01T02:00:00Z', maskedFields: [], ...overrides
      };
    }

    const bothStages = [
      summary({ submissionId: 'SUB-I-1', stage: 'INITIAL' }),
      summary({ submissionId: 'SUB-R-1', stage: 'REREVIEW', reviewerId: 'rereviewer-1' })
    ];

    function stubSubmissions(): void {
      casesService.getCaseScoreSheet.and.returnValue(of(scoreSheet));
      casesService.getSubmissionDetail.and.callFake((id: string) => id === 'SUB-R-1'
        ? of(submission({ submissionId: 'SUB-R-1', stage: 'REREVIEW', reviewerId: 'rereviewer-1',
            answers: [{ itemId: 'ITEM-1', answerValue: '18' }], comment: null, totalScore: 18 }))
        : of(submission({ submissionId: id })));
    }

    function el<T extends HTMLElement>(testId: string): T | null {
      return (fixture.nativeElement as HTMLElement).querySelector<T>(`[data-testid="${testId}"]`);
    }

    function renderFull(detail: CaseDetailViewModel | CaseMetadataViewModel): void {
      render(detail);
      fixture.detectChanges();
    }

    for (const role of ['HOSPITAL_MANAGER', 'AUDITOR']) {
      it(`shows the effective initial and rereview answers item by item to ${role}`, () => {
        stubSubmissions();
        renderFull(buildDetail({ actorRole: role, status: 'REREVIEW_IN_PROGRESS', submissions: bothStages }));

        expect(casesService.getCaseScoreSheet).toHaveBeenCalledOnceWith('CASE-010');
        expect(casesService.getSubmissionDetail.calls.allArgs()).toEqual([['SUB-I-1'], ['SUB-R-1']]);

        expect(el('case-detail-initial-answers-revision')?.textContent).toContain('第 1 版');
        expect(el('case-detail-initial-answers-reviewer')?.textContent).toContain('reviewer-1');
        expect(el('case-detail-initial-answers-submitted-at')?.textContent).toContain('2026-12-01 10:00');
        expect(el('case-detail-initial-answers-total-score')?.textContent).toContain('34');
        expect(el('case-detail-initial-answers-comment')?.textContent).toContain('初審的評語');
        expect(el('case-detail-initial-answers')?.textContent).toContain('病歷完整');
        expect(el<HTMLInputElement>('case-detail-initial-answers-item-ITEM-1-input')?.value).toBe('24');
        expect(el('case-detail-initial-answers-item-ITEM-1-score')?.textContent?.trim()).toBe('得分 24');
        expect(el<HTMLInputElement>('case-detail-initial-answers-item-ITEM-1-input')?.disabled).toBeTrue();
        expect(el<HTMLInputElement>('case-detail-initial-answers-item-ITEM-2-true')?.checked).toBeTrue();

        expect(el('case-detail-rereview-answers-reviewer')?.textContent).toContain('rereviewer-1');
        expect(el('case-detail-rereview-answers-total-score')?.textContent).toContain('18');
        expect(el('case-detail-rereview-answers-comment')?.textContent).toContain('—');
        expect(el<HTMLInputElement>('case-detail-rereview-answers-item-ITEM-1-input')?.value).toBe('18');
        // 沒有作答的題目留空
        expect(el<HTMLInputElement>('case-detail-rereview-answers-item-ITEM-2-true')?.checked).toBeFalse();
        expect(el<HTMLInputElement>('case-detail-rereview-answers-item-ITEM-2-false')?.checked).toBeFalse();
      });
    }

    it('still shows the answers after the case is closed', () => {
      stubSubmissions();
      renderFull(buildDetail({ actorRole: 'AUDITOR', status: 'CLOSED', submissions: bothStages }));

      expect(component.mode).toBe('READONLY_TERMINAL');
      expect(el<HTMLInputElement>('case-detail-initial-answers-item-ITEM-1-input')?.value).toBe('24');
    });

    it('reads only the effective version: no draft, no superseded revision', () => {
      stubSubmissions();
      renderFull(buildDetail({
        actorRole: 'HOSPITAL_MANAGER',
        status: 'REREVIEW_IN_PROGRESS',
        submissions: [
          summary({ submissionId: 'SUB-I-1', revisionNo: 1, supersededBySubmissionId: 'SUB-I-2', isCurrentEffective: false }),
          summary({ submissionId: 'SUB-I-2', revisionNo: 2 }),
          summary({ submissionId: 'SUB-R-D', stage: 'REREVIEW', status: 'DRAFT', isCurrentEffective: false })
        ]
      }));

      expect(casesService.getSubmissionDetail.calls.allArgs()).toEqual([['SUB-I-2']]);
      expect(el('case-detail-rereview-answers-none')?.textContent).toContain('尚未提交');
    });

    it('reads nothing when neither stage has an effective version', () => {
      renderFull(buildDetail({ actorRole: 'HOSPITAL_MANAGER', submissions: [] }));

      expect(casesService.getSubmissionDetail).not.toHaveBeenCalled();
      expect(casesService.getCaseScoreSheet).not.toHaveBeenCalled();
      expect(el('case-detail-initial-answers-none')).not.toBeNull();
      expect(el('case-detail-rereview-answers-none')).not.toBeNull();
    });

    for (const role of ['REVIEWER', 'REREVIEWER']) {
      it(`does not show or read the answers for ${role}`, () => {
        stubSubmissions();
        renderFull(buildDetail({ actorRole: role, isOwner: true, status: 'REREVIEW_IN_PROGRESS', submissions: bothStages }));

        expect(casesService.getSubmissionDetail).not.toHaveBeenCalled();
        expect(casesService.getCaseScoreSheet).not.toHaveBeenCalled();
        expect(fixture.nativeElement.querySelector('app-submission-answers-region')).toBeNull();
      });
    }

    it('does not show or read the answers in the metadata view (SYSTEM_ADMIN)', () => {
      stubSubmissions();
      renderFull({
        projectionType: 'METADATA_ONLY', caseId: 'CASE-010', status: 'CLOSED', projectName: 'P', hospitalId: 'H001',
        reviewerId: 'reviewer-1', rereviewerId: null, updatedAt: '2026-11-19T09:00:00Z'
      });

      expect(casesService.getSubmissionDetail).not.toHaveBeenCalled();
      expect(casesService.getCaseScoreSheet).not.toHaveBeenCalled();
      expect(fixture.nativeElement.querySelector('app-submission-answers-region')).toBeNull();
    });

    it('says one version failed to load without affecting the other', () => {
      stubSubmissions();
      casesService.getSubmissionDetail.and.callFake((id: string) => id === 'SUB-I-1'
        ? throwError(() => ({ status: 403 }))
        : of(submission({ submissionId: 'SUB-R-1', stage: 'REREVIEW', totalScore: 18 })));
      renderFull(buildDetail({ actorRole: 'HOSPITAL_MANAGER', status: 'REREVIEW_IN_PROGRESS', submissions: bothStages }));

      expect(el('case-detail-initial-answers-failed')?.textContent).toContain('作答內容載入失敗');
      expect(el('case-detail-initial-answers-total-score')).toBeNull();
      expect(el('case-detail-rereview-answers-total-score')?.textContent).toContain('18');
    });

    it('keeps the score and comment when the items fail to load', () => {
      stubSubmissions();
      casesService.getCaseScoreSheet.and.returnValue(throwError(() => ({ status: 500 })));
      renderFull(buildDetail({ actorRole: 'HOSPITAL_MANAGER', status: 'PENDING_REREVIEW', submissions: [bothStages[0]] }));

      expect(el('case-detail-initial-answers-score-sheet-failed')?.textContent).toContain('題目載入失敗');
      expect(el('case-detail-initial-answers-total-score')?.textContent).toContain('34');
      expect(el('case-detail-initial-answers-comment')?.textContent).toContain('初審的評語');
      expect(fixture.nativeElement.querySelector('app-score-sheet-answer-form')).toBeNull();
    });
  });
});
