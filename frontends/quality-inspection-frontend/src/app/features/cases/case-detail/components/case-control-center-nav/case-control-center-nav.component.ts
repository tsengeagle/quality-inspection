import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CaseDetailMode } from '../../case-detail-page.component';

/** C08 — CaseControlCenterNav (UI-010)
 *  依 mode 決定可顯示的 navigation actions。 */
@Component({
  selector: 'app-case-control-center-nav',
  template: `
    <nav class="control-center-nav">
      <!-- 初審作業（本案目前的初審醫師、未終止） -->
      <button *ngIf="showInitialReview" type="button" class="nav-btn" (click)="navigate.emit('initial-review')">初審作業</button>

      <!-- 複審作業（本案目前的複審醫師、未終止） -->
      <button
        *ngIf="showRereview"
        type="button"
        class="nav-btn"
        (click)="navigate.emit('rereview')">
        複審作業
      </button>

      <!-- 指派（FULL_CONTROL_CENTER 才顯示） -->
      <button
        *ngIf="showAssign"
        type="button"
        class="nav-btn"
        (click)="navigate.emit('assign')">
        案件指派
      </button>

      <!-- 歷程查看 -->
      <button type="button" class="nav-btn" (click)="navigate.emit('revisions')">Revision 歷程</button>
    </nav>
  `,
  styles: [`
    .control-center-nav { display: flex; gap: 8px; padding: 12px 16px; border-bottom: 1px solid #e0e0e0; }
    .nav-btn { padding: 6px 16px; border: 1px solid #1565c0; border-radius: 4px; cursor: pointer; background: #fff; color: #1565c0; }
  `]
})
export class CaseControlCenterNavComponent {
  @Input() caseId = '';
  @Input() mode: CaseDetailMode = 'READONLY_TERMINAL';
  @Input() actorRole = '';
  /** 是不是本案目前的醫師（案件詳情的 owner，RC-DTV-07）。 */
  @Input() isOwner = false;
  @Output() navigate = new EventEmitter<string>();

  /** 作業入口只給本案目前的醫師、案件未終止時（D-178 第 2 點）；管理者進不了作業頁（ROUTE-05）。 */
  get showInitialReview(): boolean {
    return this.mode === 'ROLE_LIMITED' && this.isOwner && this.actorRole === 'REVIEWER';
  }

  get showRereview(): boolean {
    return this.mode === 'ROLE_LIMITED' && this.isOwner && this.actorRole === 'REREVIEWER';
  }

  get showAssign(): boolean {
    return this.mode === 'FULL_CONTROL_CENTER';
  }
}
