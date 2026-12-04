import { Component, Input } from '@angular/core';
import { Router } from '@angular/router';

/** 一列上輪到登入者做的事（D-109 第 7 點）。 */
export interface CaseRowWorkAction {
  label: '開始初審' | '繼續初審' | '開始複審' | '繼續複審';
  page: 'initial-review' | 'rereview';
}

/**
 * 這一列是不是輪到登入者，輪到的話按鈕寫什麼（UI-009 §4.2.2，D-109 第 7 點）。
 *
 * 列表沒有回「初審是否已固定」，所以「初審完成」只在 listedAsAwaitingActor 是 true 時才算輪到初審醫師：
 * 那一份列表是後端用 awaitingMyAction 篩過的（RC-LST-07），列出來的就是還沒固定的。
 */
export function resolveCaseRowWorkAction(
  row: { status: string; reviewerId?: string | null; rereviewerId?: string | null },
  actorUserId: string | null | undefined,
  listedAsAwaitingActor: boolean
): CaseRowWorkAction | null {
  if (!actorUserId) {
    return null;
  }
  if (row.reviewerId === actorUserId) {
    if (row.status === 'PENDING_INITIAL_REVIEW') {
      return { label: '開始初審', page: 'initial-review' };
    }
    if (row.status === 'INITIAL_REVIEW_IN_PROGRESS'
      || (row.status === 'INITIAL_REVIEW_COMPLETED' && listedAsAwaitingActor)) {
      return { label: '繼續初審', page: 'initial-review' };
    }
  }
  if (row.rereviewerId === actorUserId) {
    if (row.status === 'PENDING_REREVIEW') {
      return { label: '開始複審', page: 'rereview' };
    }
    if (row.status === 'REREVIEW_IN_PROGRESS') {
      return { label: '繼續複審', page: 'rereview' };
    }
  }
  return null;
}

/** C07 — CaseRowActionSet (UI-009)
 *  「查看」永遠顯示。動作按鈕只在輪到登入者時顯示，字寫出按下去做什麼（D-109 第 7 點）；
 *  「指派」只給管理者（D-109 第 8 點）。metadata-only 時業務按鈕完全不渲染。 */
@Component({
  selector: 'app-case-row-action-set',
  template: `
    <div class="row-actions">
      <!-- [查看] — 永遠顯示 -->
      <button class="action-btn" data-testid="case-row-view" (click)="navigateTo(['cases', caseId])">查看</button>

      <!-- Business commands — metadata-only 時 hidden（完全不渲染）  -->
      <ng-container *ngIf="showBusinessCommands">
        <button
          *ngIf="workAction as action"
          class="action-btn primary"
          data-testid="case-row-work-action"
          (click)="navigateTo(['cases', caseId, action.page])">
          {{ action.label }}
        </button>
        <button
          *ngIf="showAssign"
          class="action-btn"
          data-testid="case-row-assign"
          (click)="navigateTo(['cases', caseId, 'assign'])">
          指派
        </button>
      </ng-container>
    </div>
  `,
  styles: [`
    .row-actions { display: flex; gap: 6px; }
    .action-btn { padding: 2px 10px; border: 1px solid #1565c0; border-radius: 4px; cursor: pointer; background: #fff; color: #1565c0; font-size: 13px; }
    .action-btn.primary { background: #1565c0; color: #fff; }
  `]
})
export class CaseRowActionSetComponent {
  @Input() caseId = '';
  @Input() status = '';
  @Input() reviewerId: string | null | undefined;
  @Input() rereviewerId: string | null | undefined;
  /** 登入者的 id；沒有時不顯示動作按鈕 */
  @Input() actorUserId: string | null | undefined;
  /** 這份列表是不是後端用 awaitingMyAction 篩出來的 */
  @Input() listedAsAwaitingActor = false;
  /** 登入者是不是管理者 */
  @Input() canAssign = false;
  /** metadata-only 時 false → business commands hidden */
  @Input() showBusinessCommands = true;

  get workAction(): CaseRowWorkAction | null {
    return resolveCaseRowWorkAction(this, this.actorUserId, this.listedAsAwaitingActor);
  }

  get showAssign(): boolean {
    return this.canAssign && ['SELECTED_PENDING_ASSIGNMENT', 'PENDING_INITIAL_REVIEW'].includes(this.status);
  }

  constructor(private router: Router) {}

  navigateTo(segments: string[]): void {
    this.router.navigate(['/', ...segments]);
  }
}
