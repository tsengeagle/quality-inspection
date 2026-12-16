import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { NEVER, Observable, of, throwError } from 'rxjs';

import { UI_RULES } from '../../../contract/ui-rules.generated';
import { CaseSummaryHeaderComponent } from '../components/case-summary-header/case-summary-header.component';
import { ModeIndicatorStripComponent } from '../components/mode-indicator-strip/mode-indicator-strip.component';
import { ProjectionNoticeBannerComponent } from '../components/projection-notice-banner/projection-notice-banner.component';
import { StatusOrBlockedBannerComponent } from '../components/status-or-blocked-banner/status-or-blocked-banner.component';
import { AssignmentCandidateViewModel, AssignmentContextViewModel, CasesService } from '../services/cases.service';
import { CaseAssignmentPageComponent } from './case-assignment-page.component';

/**
 * 頁面行為的範例（D-179）：specs-ui/case-assignment-page/rules.yaml 的每一列，畫出整頁後比對。
 * 頁面元件與四個子元件都是真的；只有 CasesService、Router 是假的。
 * 規則改了就改 specs-ui/ 再執行 node tools/ui-rules/generate.js；這裡不手寫期望值。
 *
 * 後端在什麼狀態給哪一種模式與動作、哪些候選人可選，按下提交送出什麼，提示的文字不在這裡。
 */
const CASE_ID = 'C-1';

// 規格裡動作的簡稱 → 契約的 allowedActions
const ACTION: Record<string, string> = {
  assign_r: 'ASSIGN_REVIEWER', reassign_r: 'REASSIGN_REVIEWER', assign_rr: 'ASSIGN_REREVIEWER', reassign_rr: 'REASSIGN_REREVIEWER'
};
const LOAD_ERROR_STATUS: Record<string, number> = { forbidden: 403, not_found: 404, failed: 500 };
const REREVIEW_STATUSES = ['PENDING_REREVIEW', 'REREVIEW_IN_PROGRESS'];

type Row = (typeof UI_RULES)['case-assignment-page']['rows'][number];

function candidate(role: 'REVIEWER' | 'REREVIEWER', userId: string, selectable: boolean): AssignmentCandidateViewModel {
  return {
    userId, displayName: userId, displayLabel: `醫師 ${userId}`, role, active: selectable, selectable,
    blockedReason: selectable ? null : 'CANDIDATE_INACTIVE'
  };
}

function candidatesOf(kind: string | null, role: 'REVIEWER' | 'REREVIEWER'): Observable<AssignmentCandidateViewModel[]> {
  switch (kind) {
    case 'ok':
      // 第一個不可選，確認頁面不會把它當成可選的
      return of([candidate(role, 'u-x', false), candidate(role, 'u-1', true), candidate(role, 'u-2', true)]);
    case 'none_selectable':
      return of([candidate(role, 'u-x', false)]);
    case 'empty':
      return of([]);
    case 'failed':
      return throwError(() => ({ status: 500 }));
    case 'pending':
      return NEVER;
    default:
      throw new Error(`規格裡有不認得的 candidates：${kind}`);
  }
}

function contextOf(row: Row): Observable<AssignmentContextViewModel> {
  if (row.load === 'pending') {
    return NEVER;
  }
  if (row.load !== 'ok') {
    const status = LOAD_ERROR_STATUS[row.load];
    if (!status) {
      throw new Error(`規格裡有不認得的 load：${row.load}`);
    }
    return throwError(() => ({ status }));
  }
  const status = row.case_status ?? '';
  const rereviewStage = REREVIEW_STATUSES.includes(status);
  const prefilled = row.due === 'prefilled';
  return of({
    caseId: CASE_ID, projectId: 'P-1', projectName: '專案甲', batchId: 'B-1', hospitalId: 'H-1',
    sourceCaseKey: 'K-1', medicalRecordType: 'OUTPATIENT',
    status, pageMode: row.page_mode, blocked: row.blocked === true, blockedReason: null,
    allowedActions: (row.actions === null ? [] : row.actions.split('+')).map(name => {
      if (!ACTION[name]) {
        throw new Error(`規格裡有不認得的動作：${name}`);
      }
      return ACTION[name];
    }),
    reviewerDueAt: prefilled && !rereviewStage ? '2026-05-01T08:00:00Z' : undefined,
    rereviewerDueAt: prefilled && rereviewStage ? '2026-06-01T08:00:00Z' : undefined,
    effectiveDueAt: prefilled ? (rereviewStage ? '2026-06-01T08:00:00Z' : '2026-05-01T08:00:00Z') : undefined
  } as unknown as AssignmentContextViewModel);
}

async function settle(fixture: ComponentFixture<CaseAssignmentPageComponent>): Promise<void> {
  for (let i = 0; i < 3; i++) {
    fixture.detectChanges();
    await fixture.whenStable();
  }
  fixture.detectChanges();
}

async function render(row: Row): Promise<{ fixture: ComponentFixture<CaseAssignmentPageComponent>; router: jasmine.SpyObj<Router> }> {
  const casesService = jasmine.createSpyObj<CasesService>('CasesService', [
    'getAssignmentContext', 'getAssignmentCandidates', 'assignReviewer', 'reassignReviewer', 'assignRereviewer', 'reassignRereviewer'
  ]);
  casesService.getAssignmentContext.and.returnValue(contextOf(row));
  casesService.getAssignmentCandidates.and.callFake((_caseId: string, role: 'REVIEWER' | 'REREVIEWER') => candidatesOf(row.candidates, role));
  const router = jasmine.createSpyObj<Router>('Router', ['navigate']);

  TestBed.configureTestingModule({
    imports: [FormsModule],
    declarations: [
      CaseAssignmentPageComponent, CaseSummaryHeaderComponent, StatusOrBlockedBannerComponent,
      ModeIndicatorStripComponent, ProjectionNoticeBannerComponent
    ],
    providers: [
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ caseId: CASE_ID }) } } },
      { provide: Router, useValue: router },
      { provide: CasesService, useValue: casesService }
    ]
  });
  const fixture = TestBed.createComponent(CaseAssignmentPageComponent);
  await settle(fixture);
  return { fixture, router };
}

describe('案件分派頁的規則（specs-ui/case-assignment-page）', () => {
  const spec = UI_RULES['case-assignment-page'];

  it('規格有範例', () => {
    expect(spec.rows.length).toBeGreaterThan(0);
  });

  spec.rows.forEach((row, index) => {
    const label = `第 ${index + 1} 列：${row.load}／${row.case_status}／${row.page_mode}／blocked=${row.blocked}／${row.actions}／候選人=${row.candidates}／pick=${row.pick}／due=${row.due}`;

    it(label, async () => {
      const { fixture, router } = await render(row);
      const el: HTMLElement = fixture.nativeElement;
      const has = (selector: string): boolean => el.querySelector(selector) !== null;

      // 使用者的操作：填截止日、點候選人
      if (row.due === 'typed') {
        const dueInput = el.querySelector<HTMLInputElement>('input[type="datetime-local"]');
        if (dueInput) {
          dueInput.value = '2026-07-01T10:00';
          dueInput.dispatchEvent(new Event('input'));
        }
      }
      const radios = (): HTMLInputElement[] => Array.from(el.querySelectorAll<HTMLInputElement>('input[type="radio"]'));
      if (row.pick === 'first') {
        const first = radios().find(radio => !radio.disabled);
        expect(first).withContext('有可選的候選人可以點').toBeDefined();
        first?.click();
      } else if (row.pick === 'unselectable') {
        const blocked = radios().find(radio => radio.disabled);
        expect(blocked).withContext('有不可選的候選人').toBeDefined();
        blocked?.click();
      } else if (row.pick !== 'none' && row.pick !== null) {
        throw new Error(`規格裡有不認得的 pick：${String((row as { pick: unknown }).pick)}`);
      }
      await settle(fixture);

      // UI011-PAGE-02、07、08
      expect(has('app-status-or-blocked-banner')).withContext('提示').toBe(row.banner);

      // UI011-PAGE-03
      expect(has('.reviewer-assignment-section .candidate-list')).withContext('初審的候選人清單').toBe(row.reviewer_inputs);
      expect(has('.reviewer-assignment-section input[type="datetime-local"]')).withContext('初審的截止日').toBe(row.reviewer_inputs);
      expect(has('.rereviewer-assignment-section .candidate-list')).withContext('複審的候選人清單').toBe(row.rereviewer_inputs);
      expect(has('.rereviewer-assignment-section input[type="datetime-local"]')).withContext('複審的截止日').toBe(row.rereviewer_inputs);

      // UI011-PAGE-05：被選中的只有使用者點的那一個；不可選的點了也不會選中
      expect(radios().filter(radio => radio.checked).length).withContext('被選中的候選人數').toBe(row.pick === 'first' ? 1 : 0);
      radios().filter(radio => radio.checked).forEach(radio => expect(radio.disabled).withContext('選中的是可選的候選人').toBe(false));

      // UI011-PAGE-04、09
      const buttons = Array.from(el.querySelectorAll('button'));
      const submit = el.querySelector<HTMLButtonElement>('[data-testid="assignment-submit-zone"] button:not(.secondary-nav-button)');
      const codes = buttons.map(button => {
        if (button === submit) {
          return 'submit';
        }
        if (button.textContent?.trim() === '返回案件詳情') {
          return 'back';
        }
        return button.closest('.assignment-search-row') ? 'search' : `不認得的按鈕「${button.textContent?.trim()}」`;
      });
      expect(codes.join('+')).withContext('頁面上的按鈕').toBe(row.buttons);
      expect(submit === null ? null : !submit.disabled).withContext('提交按鈕能不能按').toBe(row.submit_enabled);
      expect(el.querySelectorAll('a').length).withContext('連結').toBe(0);

      // UI011-PAGE-06
      expect(has('.candidate-list__empty')).withContext('「沒有候選人」的提示').toBe(row.empty_hint);
      // UI011-PAGE-10
      expect(has('.candidate-list__error')).withContext('「候選人載入失敗」').toBe(row.candidates_error);

      // UI011-PAGE-07、08：分派脈絡沒有讀到時沒有模式列、摘要與指派區
      if (row.load !== 'ok') {
        expect(has('app-mode-indicator-strip')).withContext('模式列').toBe(false);
        expect(has('[data-testid="assignment-mode-banner"]')).withContext('摘要').toBe(false);
        expect(has('.assignment-section')).withContext('指派區').toBe(false);
        // 頁首不顯示案件狀態（D-179 第 2 點、D-118 第 6 點）
        expect(el.querySelector('.case-summary-header__status')?.textContent?.trim() ?? '').withContext('頁首的案件狀態').toBe('');
      }
      if (row.load === 'pending') {
        expect(el.querySelector('.case-summary-header__stage')?.textContent?.trim() ?? '').withContext('頁首的階段').toBe('');
      }

      // UI011-PAGE-09
      const back = buttons[codes.indexOf('back')];
      expect(back).withContext('有「返回案件詳情」').toBeDefined();
      router.navigate.calls.reset();
      back?.click();
      expect(router.navigate.calls.allArgs()).withContext('「返回案件詳情」導到的路由').toEqual([[['/cases', CASE_ID]]]);
    });
  });
});
