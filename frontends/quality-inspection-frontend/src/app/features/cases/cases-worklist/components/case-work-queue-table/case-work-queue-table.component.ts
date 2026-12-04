import { Component, Input } from '@angular/core';
import { Router } from '@angular/router';
import { formatTaipeiDateTime } from '@shared/time/taipei-time';
import { CaseSummaryItem } from '../../../services/cases.service';
import { caseStatusLabel } from '../../../models/case-status';

/** C06 — CaseWorkQueueTable (UI-009)
 *  顯示案件列表；metadata-only 時只顯示 shared base whitelist 欄位，隱藏 business commands。 */
@Component({
  selector: 'app-case-work-queue-table',
  template: `
    <div class="table-container">
      <!-- 空狀態 -->
      <div *ngIf="cases.length === 0" class="empty-state">
        目前沒有案件。
      </div>

      <!-- 資料列 -->
      <table *ngIf="cases.length > 0" class="case-table">
        <thead>
          <tr>
            <th>案件編號</th>
            <th *ngIf="!metadataOnly">來源案件</th>
            <th>狀態</th>
            <th *ngIf="!metadataOnly">病歷類型</th>
            <th>截止日</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let c of cases">
            <td>{{ c.caseId }}</td>
            <td *ngIf="!metadataOnly">{{ c.sourceCaseKey }}</td>
            <td data-testid="case-row-status">{{ statusLabel(c.status) }}</td>
            <td *ngIf="!metadataOnly">{{ c.medicalRecordType }}</td>
            <td>{{ displayDate(c.dueAt) }}</td>
            <td>
              <app-case-row-action-set
                [caseId]="c.caseId"
                [status]="c.status"
                [reviewerId]="c.reviewerId"
                [rereviewerId]="c.rereviewerId"
                [actorUserId]="actorUserId"
                [listedAsAwaitingActor]="listedAsAwaitingActor"
                [canAssign]="canAssign"
                [showBusinessCommands]="showBusinessCommands">
              </app-case-row-action-set>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  `,
  styles: [`
    .table-container { padding: 16px; }
    .empty-state { color: #666; padding: 32px; text-align: center; }
    .case-table { width: 100%; border-collapse: collapse; }
    .case-table th, .case-table td { border-bottom: 1px solid #e0e0e0; padding: 8px 12px; text-align: left; }
    .case-table th { background: #f5f5f5; font-weight: 600; }
  `]
})
export class CaseWorkQueueTableComponent {
  @Input() cases: CaseSummaryItem[] = [];
  /** metadata-only 時設為 false → business commands hidden */
  @Input() showBusinessCommands = true;
  /** metadata 模式的回應沒有來源案件、病歷類型（D-100，UI-009 §4.4），表格不顯示這兩欄 */
  @Input() metadataOnly = false;
  /** 登入者的 id，用來判斷每一列是不是輪到他（D-109 第 7 點） */
  @Input() actorUserId: string | null | undefined;
  /** 這份列表是不是後端用 awaitingMyAction 篩出來的 */
  @Input() listedAsAwaitingActor = false;
  /** 登入者是不是管理者（「指派」只給管理者，D-109 第 8 點） */
  @Input() canAssign = false;

  statusLabel(status: string): string {
    return caseStatusLabel(status);
  }

  displayDate(value?: string | null): string {
    return formatTaipeiDateTime(value);
  }
}
