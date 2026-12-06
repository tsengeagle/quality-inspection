import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { UI_RULES } from '../../../../../contract/ui-rules.generated';
import { CaseRowActionSetComponent } from './case-row-action-set.component';

/**
 * 頁面行為的範例（D-141）：specs-ui/case-list/rules.yaml 的每一列，畫出元件後比對。
 * 規則改了就改 specs-ui/ 再執行 node tools/ui-rules/generate.js；這裡不手寫期望值。
 */
describe('UI-009 每一列的按鈕（specs-ui/case-list）', () => {
  const spec = UI_RULES['case-list'];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [CaseRowActionSetComponent],
      providers: [{ provide: Router, useValue: jasmine.createSpyObj<Router>('Router', ['navigate']) }]
    }).compileComponents();
  });

  it('has examples to run', () => {
    expect(spec.rows.length).toBeGreaterThan(0);
  });

  spec.rows.forEach((row, index) => {
    const name = `第 ${index + 1} 列：${row.me}、${row.status}、awaiting=${row.awaiting}、manager=${row.manager}、metadata=${row.metadata}`;
    it(name, () => {
      const fixture = TestBed.createComponent(CaseRowActionSetComponent);
      Object.assign(fixture.componentInstance, {
        caseId: 'C1',
        status: row.status,
        reviewerId: row.me === 'reviewer' ? 'me' : 'someone',
        rereviewerId: row.me === 'rereviewer' ? 'me' : 'another',
        actorUserId: 'me',
        awaitingMyAction: row.awaiting,
        canAssign: row.manager,
        showBusinessCommands: !row.metadata
      });
      fixture.detectChanges();
      const el = (id: string): HTMLElement | null => fixture.nativeElement.querySelector(`[data-testid="${id}"]`);

      // UI009-ROW-01：「查看」永遠顯示
      expect(el('case-row-view')).withContext('查看').not.toBeNull();
      const action = el('case-row-work-action');
      if (row.action === null) {
        expect(action).withContext('沒有動作按鈕').toBeNull();
      } else {
        expect(action?.textContent?.trim()).withContext('動作按鈕的字').toBe(row.action);
        expect(fixture.componentInstance.workAction?.page).withContext('動作按鈕去的頁').toBe(row.page);
      }
      expect(el('case-row-assign') !== null).withContext('指派').toBe(row.assign);
    });
  });
});
