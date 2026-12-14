import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { RawShellContextState } from '@core/actor-context/actor-context.model';
import { ActorContextService } from '@core/actor-context/actor-context.service';
import { SharedModule } from '@shared/shared.module';
import { UI_RULES } from '../../../../../contract/ui-rules.generated';
import { SamplingBatchSummaryItem } from '../../../services/sampling.service';
import { BatchRowActionsComponent } from './batch-row-actions.component';

/**
 * 頁面行為的範例（D-169）：specs-ui/batch-list/rules.yaml 的每一列，
 * 用真的登入脈絡服務、真的權限指令與真的角色權限表畫出元件後比對。
 * 規則改了就改 specs-ui/ 再執行 node tools/ui-rules/generate.js；這裡不手寫期望值。
 *
 * 畫的是元件，不是整頁：按鈕按下去之後導到哪裡、重跑的確認視窗不在這裡。
 */
function rawState(roles: string): RawShellContextState {
  if (roles === 'none') {
    return { userInfo: null, userRoles: [], currentRole: null };
  }
  return {
    userInfo: { userId: 'U-1', userName: 'User One', hospitalId: 'H-1' },
    userRoles: roles.split('+'),
    currentRole: null
  };
}

function batch(status: string): SamplingBatchSummaryItem {
  return {
    batchId: 'BATCH-1',
    batchName: 'BATCH-1',
    status,
    createdAt: '2026-12-14T10:00:00+08:00',
    // D-169 第 4 點：元件只看 status。這裡固定給 false，元件要是還讀它，FAILED 那幾列會變紅
    canRetry: false
  } as SamplingBatchSummaryItem;
}

describe('UI-007 每一列的按鈕（specs-ui/batch-list）', () => {
  const spec = UI_RULES['batch-list'];

  it('has examples to run', () => {
    expect(spec.rows.length).toBeGreaterThan(0);
  });

  spec.rows.forEach((row, index) => {
    it(`第 ${index + 1} 列：${row.roles}、${row.status} → 查看案件=${row.view_cases}、重跑=${row.retry}`, async () => {
      const actor = new ActorContextService({ rawState$: of(rawState(row.roles)), initialize: () => undefined });
      actor.initialize();
      await TestBed.configureTestingModule({
        declarations: [BatchRowActionsComponent],
        imports: [SharedModule],
        providers: [{ provide: ActorContextService, useValue: actor }]
      }).compileComponents();

      const fixture = TestBed.createComponent(BatchRowActionsComponent);
      fixture.componentInstance.batch = batch(row.status);
      fixture.detectChanges();
      const el = (id: string): HTMLButtonElement | null => fixture.nativeElement.querySelector(`[data-testid="${id}"]`);

      // UI007-ROW-01：「查看詳情」永遠顯示、永遠停用
      expect(row.detail).withContext('規格的 detail 欄').toBe('disabled');
      expect(el('batch-row-detail')).withContext('查看詳情').not.toBeNull();
      expect(el('batch-row-detail')?.disabled).withContext('查看詳情停用').toBeTrue();
      expect(el('batch-row-view-cases') !== null).withContext('查看案件').toBe(row.view_cases);
      expect(el('batch-row-retry') !== null).withContext('重跑').toBe(row.retry);
    });
  });
});
