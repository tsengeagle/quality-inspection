import { FormsModule } from '@angular/forms';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of, throwError } from 'rxjs';
import { Router } from '@angular/router';

import { CaseSummaryHeaderComponent } from '../components/case-summary-header/case-summary-header.component';
import { ModeIndicatorStripComponent } from '../components/mode-indicator-strip/mode-indicator-strip.component';
import { ProjectionNoticeBannerComponent } from '../components/projection-notice-banner/projection-notice-banner.component';
import { StatusOrBlockedBannerComponent } from '../components/status-or-blocked-banner/status-or-blocked-banner.component';
import {
  AssignmentCandidateViewModel,
  AssignmentContextViewModel,
  CasesService
} from '../services/cases.service';
import {
  ASSIGNMENT_BLOCKED_REASON_VALUES,
  ASSIGNMENT_CANDIDATE_BLOCKED_REASON_VALUES,
  AssignmentBlockedReason
} from '../../../contract/http-contract.generated';
import { CaseAssignmentPageComponent } from './case-assignment-page.component';

describe('CaseAssignmentPageComponent', () => {
  let fixture: ComponentFixture<CaseAssignmentPageComponent>;
  let component: CaseAssignmentPageComponent;
  let casesService: jasmine.SpyObj<CasesService>;
  let router: jasmine.SpyObj<Router>;

  beforeEach(async () => {
    casesService = jasmine.createSpyObj<CasesService>('CasesService', [
      'getAssignmentContext',
      'getAssignmentCandidates',
      'assignReviewer',
      'reassignReviewer',
      'assignRereviewer',
      'reassignRereviewer'
    ]);
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);

    casesService.getAssignmentContext.and.returnValue(of(buildAssignmentContext()));
    casesService.getAssignmentCandidates.and.callFake((_: string, role: 'REVIEWER' | 'REREVIEWER') => {
      return of(role === 'REVIEWER' ? buildReviewerCandidates() : buildRereviewerCandidates());
    });
    casesService.assignReviewer.and.returnValue(of({ caseId: 'CASE-011' }));
    casesService.reassignReviewer.and.returnValue(of({ caseId: 'CASE-011' }));
    casesService.assignRereviewer.and.returnValue(of({ caseId: 'CASE-011' }));
    casesService.reassignRereviewer.and.returnValue(of({ caseId: 'CASE-011' }));

    await TestBed.configureTestingModule({
      imports: [FormsModule],
      declarations: [
        CaseAssignmentPageComponent,
        CaseSummaryHeaderComponent,
        ProjectionNoticeBannerComponent,
        StatusOrBlockedBannerComponent,
        ModeIndicatorStripComponent
      ],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ caseId: 'CASE-011' })
            }
          }
        },
        {
          provide: CasesService,
          useValue: casesService
        },
        {
          provide: Router,
          useValue: router
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(CaseAssignmentPageComponent);
    component = fixture.componentInstance;
  });

  function buildAssignmentContext(overrides: Partial<AssignmentContextViewModel> = {}): AssignmentContextViewModel {
    return {
      caseId: 'CASE-011',
      projectId: 'PROJECT-001',
      projectName: '2026 年第二季品質審查',
      batchId: 'BATCH-001',
      hospitalId: 'H001',
      sourceCaseKey: 'SRC-CASE-001',
      medicalRecordType: 'OUTPATIENT',
      status: 'SELECTED_PENDING_ASSIGNMENT',
      pageMode: 'ASSIGN_INITIAL',
      blocked: false,
      blockedReason: null,
      allowedActions: ['ASSIGN_REVIEWER'],
      currentReviewer: undefined,
      currentRereviewer: undefined,
      reviewerDueAt: '2026-04-20T04:00:00Z',
      rereviewerDueAt: undefined,
      effectiveDueAt: '2026-04-20T04:00:00Z',
      ...overrides
    };
  }

  function buildReviewerCandidates(): AssignmentCandidateViewModel[] {
    return [
      {
        userId: 'reviewer-1',
        displayName: 'Dr. Reviewer One',
        displayLabel: 'reviewer-1 | Dr. Reviewer One',
        role: 'REVIEWER',
        active: true,
        selectable: true,
        blockedReason: null
      },
      {
        userId: 'reviewer-inactive',
        displayName: 'Dr. Inactive',
        displayLabel: 'reviewer-inactive | Dr. Inactive',
        role: 'REVIEWER',
        active: false,
        selectable: false,
        blockedReason: 'CANDIDATE_INACTIVE'
      }
    ];
  }

  function buildRereviewerCandidates(): AssignmentCandidateViewModel[] {
    return [
      {
        userId: 'rereviewer-1',
        displayName: 'Dr. ReReviewer One',
        displayLabel: 'rereviewer-1 | Dr. ReReviewer One',
        role: 'REREVIEWER',
        active: true,
        selectable: true,
        blockedReason: null
      },
      {
        userId: 'reviewer-1',
        displayName: 'Dr. Reviewer One',
        displayLabel: 'reviewer-1 | Dr. Reviewer One',
        role: 'REREVIEWER',
        active: true,
        selectable: false,
        blockedReason: 'REREVIEWER_SAME_AS_REVIEWER'
      }
    ];
  }

  it('loads backend assignment context and candidate truth for initial assignment mode', () => {
    fixture.detectChanges();

    expect(component.mode).toBe('ASSIGN_INITIAL');
    expect(casesService.getAssignmentContext).toHaveBeenCalledWith('CASE-011');
    expect(casesService.getAssignmentCandidates).toHaveBeenCalledWith('CASE-011', 'REVIEWER', '');
    expect(casesService.getAssignmentCandidates).toHaveBeenCalledWith('CASE-011', 'REREVIEWER', '');
    expect(fixture.nativeElement.querySelector('.reviewer-assignment-section')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.rereviewer-assignment-section')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('reviewer-1 | Dr. Reviewer One');
    expect(fixture.nativeElement.textContent).toContain('此候選人目前未啟用，不能指派。');
    expect(fixture.nativeElement.textContent).toContain('案件尚未進入複審指派階段，先完成初審流程後再處理。');
    expect(fixture.nativeElement.textContent).toContain('2026 年第二季品質審查');
    expect(fixture.nativeElement.textContent).toContain('SRC-CASE-001');
    expect(component.primaryActionLabel).toBe('提交初審指派');
    // D-179 第 4 點：頁面不替使用者選人，選了人之前提交按鈕不能按（原本這裡斷言一進頁面就能按）
    expect(component.selectedReviewerId).toBeNull();
    expect(component.primaryActionDisabled).toBeTrue();

    component.selectReviewerCandidate(buildReviewerCandidates()[0]);

    expect(component.primaryActionDisabled).toBeFalse();
  });

  it('重新搜尋之後，原本選的人不在新清單或變成不可選時清掉選取（D-179 第 4 點）', () => {
    fixture.detectChanges();
    component.selectReviewerCandidate(buildReviewerCandidates()[0]);
    expect(component.selectedReviewerId).toBe('reviewer-1');

    // 還在清單裡而且可選：留著
    component.onSearchReviewerCandidates();
    expect(component.selectedReviewerId).toBe('reviewer-1');

    // 變成不可選：清掉
    casesService.getAssignmentCandidates.and.returnValue(of([{ ...buildReviewerCandidates()[0], selectable: false }]));
    component.onSearchReviewerCandidates();
    expect(component.selectedReviewerId).toBeNull();
    expect(component.primaryActionDisabled).toBeTrue();

    // 不在新清單：清掉，也不改選別人
    casesService.getAssignmentCandidates.and.callFake(() => of(buildReviewerCandidates()));
    component.onSearchReviewerCandidates();
    component.selectReviewerCandidate(buildReviewerCandidates()[0]);
    casesService.getAssignmentCandidates.and.returnValue(of([{ ...buildReviewerCandidates()[0], userId: 'reviewer-9' }]));
    component.onSearchReviewerCandidates();
    expect(component.selectedReviewerId).toBeNull();
  });

  describe('複審那一側（規格的範例沒有這兩種情況，由這裡守）', () => {
    const mixed = () => buildAssignmentContext({
      status: 'PENDING_REREVIEW',
      pageMode: 'MIXED_ASSIGNMENT',
      allowedActions: ['ASSIGN_REREVIEWER'],
      reviewerDueAt: undefined,
      rereviewerDueAt: undefined,
      effectiveDueAt: undefined
    });

    it('複審候選人讀取失敗時不顯示「沒有候選人」（D-179 第 5 點）', () => {
      casesService.getAssignmentContext.and.returnValue(of(mixed()));
      casesService.getAssignmentCandidates.and.callFake((_: string, role: 'REVIEWER' | 'REREVIEWER') =>
        role === 'REREVIEWER' ? throwError(() => new Error('failed')) : of(buildReviewerCandidates()));

      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('[data-testid="rereviewer-picker-slot"]')).not.toBeNull();
      expect(fixture.nativeElement.querySelector('.candidate-list__empty')).toBeNull();
    });

    it('複審選了人但截止日沒有值時提交按鈕不能按（D-179 第 4 點）', () => {
      casesService.getAssignmentContext.and.returnValue(of(mixed()));

      fixture.detectChanges();
      component.selectRereviewerCandidate(buildRereviewerCandidates().find(item => item.selectable)!);

      expect(component.selectedRereviewerId).not.toBeNull();
      expect(component.rereviewerDueAtInput).toBe('');
      expect(component.primaryActionDisabled).toBeTrue();
    });
  });

  it('沒有選人時按提交不送出命令（D-179 第 4 點）', () => {
    fixture.detectChanges();
    component.onPrimaryAction();

    expect(casesService.assignReviewer).not.toHaveBeenCalled();
  });

  it('renders mixed assignment mode with rereviewer candidate blocked reason', () => {
    casesService.getAssignmentContext.and.returnValue(of(buildAssignmentContext({
      status: 'PENDING_REREVIEW',
      pageMode: 'MIXED_ASSIGNMENT',
      allowedActions: ['ASSIGN_REREVIEWER'],
      currentReviewer: {
        userId: 'reviewer-1',
        displayName: 'Dr. Reviewer One',
        displayLabel: 'reviewer-1 | Dr. Reviewer One',
        assignedAt: '2026-04-18T01:00:00Z'
      },
      rereviewerDueAt: '2026-04-26T04:00:00Z',
      effectiveDueAt: '2026-04-26T04:00:00Z'
    })));

    fixture.detectChanges();

    expect(component.mode).toBe('MIXED_ASSIGNMENT');
    expect(fixture.nativeElement.querySelector('.rereviewer-assignment-section')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('初審指派時間：2026-04-18 09:00');
    expect(fixture.nativeElement.textContent).toContain('複審醫師不可與目前初審醫師相同。');
    expect(component.primaryActionLabel).toBe('提交複審指派');
  });

  it('shows blocked banner and hides submit zone when backend marks the case blocked', () => {
    casesService.getAssignmentContext.and.returnValue(of(buildAssignmentContext({
      status: 'CLOSED',
      pageMode: 'READONLY_BLOCKED',
      blocked: true,
      blockedReason: 'CASE_ALREADY_CLOSED',
      allowedActions: []
    })));

    fixture.detectChanges();

    expect(component.mode).toBe('READONLY_BLOCKED');
    expect(fixture.nativeElement.querySelector('app-status-or-blocked-banner')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="assignment-submit-zone"]')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('此案件已結案');
  });

  it('submits reviewer assignment and refetches assignment truth after success', () => {
    casesService.getAssignmentContext.and.returnValues(
      of(buildAssignmentContext()),
      of(buildAssignmentContext({
        status: 'PENDING_INITIAL_REVIEW',
        pageMode: 'REASSIGN_INITIAL',
        allowedActions: ['REASSIGN_REVIEWER'],
        currentReviewer: {
          userId: 'reviewer-1',
          displayName: 'Dr. Reviewer One',
          displayLabel: 'reviewer-1 | Dr. Reviewer One',
          assignedAt: '2026-04-18T01:00:00Z'
        }
      }))
    );

    fixture.detectChanges();
    component.selectReviewerCandidate(buildReviewerCandidates()[0]); // D-179 第 4 點：使用者自己選
    component.onPrimaryAction();
    fixture.detectChanges();

    expect(casesService.assignReviewer).toHaveBeenCalledWith('CASE-011', {
      reviewerId: 'reviewer-1',
      dueAt: '2026-04-20T12:00:00+08:00'
    });
    expect(casesService.getAssignmentContext).toHaveBeenCalledTimes(2);
    expect(component.commandFeedbackMessage).toBe('初審指派已送出。');
    expect(component.mode).toBe('REASSIGN_INITIAL');
  });

  it('shows minimal command error feedback when assignment command fails', () => {
    casesService.assignReviewer.and.returnValue(throwError(() => new Error('assign failed')));

    fixture.detectChanges();
    component.selectReviewerCandidate(buildReviewerCandidates()[0]); // D-179 第 4 點：使用者自己選
    component.onPrimaryAction();
    fixture.detectChanges();

    expect(component.commandFeedbackMessage).toBe('案件分派執行失敗，請確認指派資訊後再試。');
    expect(component.commandFeedbackTone).toBe('blocked');
  });

  it('navigates back to case detail', () => {
    fixture.detectChanges();

    component.onBackToCaseDetail();

    expect(router.navigate).toHaveBeenCalledWith(['/cases', 'CASE-011']);
  });

  describe('不可分派的原因都有中文訊息（D-118 第 7 點）', () => {
    const GENERIC = '此案件目前不可進行分派或改派。';

    function renderBlocked(blockedReason: AssignmentBlockedReason): string {
      casesService.getAssignmentContext.and.returnValue(of(buildAssignmentContext({
        status: 'PENDING_INITIAL_REVIEW',
        pageMode: 'READONLY_BLOCKED',
        blocked: true,
        blockedReason,
        allowedActions: []
      })));
      fixture.detectChanges();
      return component.bannerMessage;
    }

    it('says the reviewer assignment is missing for REVIEWER_ASSIGNMENT_MISSING', () => {
      expect(renderBlocked('REVIEWER_ASSIGNMENT_MISSING')).toContain('初審指派資料不完整，請聯絡系統管理員');
      expect(fixture.nativeElement.textContent).toContain('初審指派資料不完整，請聯絡系統管理員');
    });

    ASSIGNMENT_BLOCKED_REASON_VALUES.forEach(reason => {
      it(`has its own banner message for ${reason}`, () => {
        const message = renderBlocked(reason);

        expect(message).not.toBe(GENERIC);
        expect(message).not.toMatch(/[A-Z]{3,}/);
      });
    });

    ASSIGNMENT_CANDIDATE_BLOCKED_REASON_VALUES.forEach(reason => {
      it(`has a candidate message for ${reason} instead of the raw code`, () => {
        const message = component.formatCandidateBlockedReason(reason);

        expect(message.length).toBeGreaterThan(0);
        expect(message).not.toMatch(/[A-Z]{3,}/);
      });
    });

    it('gives every candidate reason a different message', () => {
      const messages = ASSIGNMENT_CANDIDATE_BLOCKED_REASON_VALUES.map(r => component.formatCandidateBlockedReason(r));

      expect(new Set(messages).size).toBe(ASSIGNMENT_CANDIDATE_BLOCKED_REASON_VALUES.length);
    });

    it('renders the message of a candidate who has read the initial review', () => {
      casesService.getAssignmentContext.and.returnValue(of(buildAssignmentContext({
        status: 'PENDING_REREVIEW',
        pageMode: 'MIXED_ASSIGNMENT',
        allowedActions: ['ASSIGN_REREVIEWER']
      })));
      casesService.getAssignmentCandidates.and.callFake((_: string, role: 'REVIEWER' | 'REREVIEWER') => of(
        role === 'REVIEWER' ? buildReviewerCandidates() : [{
          userId: 'reader-1',
          displayName: 'Dr. Reader',
          displayLabel: 'reader-1 | Dr. Reader',
          role: 'REREVIEWER' as const,
          active: true,
          selectable: false,
          blockedReason: 'REREVIEWER_HAS_READ_INITIAL' as const
        }]
      ));

      fixture.detectChanges();

      expect(fixture.nativeElement.textContent).toContain('此候選人已讀過此案件的初審內容，不能擔任複審醫師。');
      expect(fixture.nativeElement.textContent).not.toContain('REREVIEWER_HAS_READ_INITIAL');
    });

    it('does not show a raw code when the backend sends a value outside the contract', () => {
      const message = component.formatCandidateBlockedReason('SOMETHING_NEW' as never);

      expect(message).toBe('此候選人目前不能指派。');
    });

    it('shows nothing for a candidate without a blocked reason', () => {
      expect(component.formatCandidateBlockedReason(null)).toBe('');
      expect(component.formatCandidateBlockedReason(undefined)).toBe('');
    });
  });

  describe('分派資料載入失敗時的畫面（UI-011；實測的 X-06）', () => {
    function renderLoadError(status: number): void {
      casesService.getAssignmentContext.and.returnValue(throwError(() => ({ status })));
      fixture.detectChanges();
    }

    function text(): string {
      return fixture.nativeElement.textContent as string;
    }

    function expectOnlyNoticeAndWayBack(): void {
      expect(text()).not.toContain('已取消');
      expect(text()).not.toContain('指派已封鎖');
      expect(fixture.nativeElement.querySelector('[data-testid="assignment-mode-banner"]')).toBeNull();
      expect(fixture.nativeElement.querySelector('.reviewer-assignment-section')).toBeNull();
      expect(fixture.nativeElement.querySelector('.rereviewer-assignment-section')).toBeNull();
      expect(fixture.nativeElement.querySelector('[data-testid="assignment-submit-zone"]')).toBeNull();
      expect(fixture.nativeElement.querySelector('[data-testid="assignment-navigation-zone"]')).not.toBeNull();
      expect(casesService.getAssignmentCandidates).not.toHaveBeenCalled();
    }

    it('says the actor has no permission on 403', () => {
      renderLoadError(403);

      expect(text()).toContain('無權限分派此案件');
      expectOnlyNoticeAndWayBack();
    });

    it('says the case does not exist on 404', () => {
      renderLoadError(404);

      expect(text()).toContain('案件不存在');
      expectOnlyNoticeAndWayBack();
    });

    it('says loading failed on any other error', () => {
      renderLoadError(500);

      expect(text()).toContain('案件分派資料載入失敗');
      expect(text()).not.toContain('無權限');
      expectOnlyNoticeAndWayBack();
    });

    it('does not put a made-up value into the backend blockedReason (D-118 第 6 點)', () => {
      renderLoadError(500);

      expect(component.context.blockedReason).toBeNull();
      expect(component.loadError).toBe('FAILED');
    });
  });
});
