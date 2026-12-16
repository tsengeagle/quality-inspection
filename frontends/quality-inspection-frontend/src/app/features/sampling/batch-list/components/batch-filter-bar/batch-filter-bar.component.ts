import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-batch-filter-bar',
  template: `
    <div class="batch-filter-card batch-filter-bar">
      <p class="batch-filter-card__hint">依專案代碼查詢；資料範圍仍以角色授權為準。</p>
      <div class="batch-filter-fields">
        <label class="field-group">
          <span>專案代碼</span>
          <input
            type="text"
            [ngModel]="projectId"
            (ngModelChange)="projectId = $event"
            placeholder="輸入專案代碼"
            data-testid="batch-filter-project-id">
        </label>

        <div class="field-group" *ngIf="!metadataOnly">
          <span>資料範圍</span>
          <p class="scope-hint" data-testid="batch-filter-scope-hint">依目前登入者院區與授權範圍查詢</p>
        </div>
      </div>

      <div class="batch-filter-actions">
        <button type="button" class="filter-action primary" (click)="onApplyFilters()">查詢</button>
        <button type="button" class="filter-action secondary" (click)="onResetFilters()">重置</button>
      </div>
    </div>
  `,
  styles: [`
    .batch-filter-card {
      margin: 0;
      padding: 0;
      border: 0;
      background: transparent;
    }
    .batch-filter-card__hint {
      margin: 0 0 12px;
      font-size: 14px;
      line-height: 1.6;
      color: var(--qi-text-secondary);
    }
    .batch-filter-fields {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 12px;
    }
    .field-group {
      display: grid;
      gap: 6px;
      font-size: 13px;
      color: var(--qi-text-secondary);
    }
    .field-group input {
      height: 40px;
      border: 1px solid var(--qi-border-subtle);
      border-radius: 8px;
      padding: 0 10px;
      color: var(--qi-text-primary);
      background: var(--qi-surface-base);
    }
    .scope-hint {
      margin: 0;
      min-height: 40px;
      display: flex;
      align-items: center;
      padding: 0 10px;
      border-radius: 8px;
      background: var(--qi-surface-subtle);
      color: var(--qi-text-secondary);
    }
    .batch-filter-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 12px;
    }
    .filter-action {
      height: 38px;
      border-radius: 8px;
      padding: 0 12px;
      border: 1px solid var(--qi-border-subtle);
      cursor: pointer;
    }
    .filter-action.primary {
      background: var(--qi-accent);
      border-color: var(--qi-accent);
      color: var(--qi-surface-base);
    }
    .filter-action.secondary {
      background: var(--qi-surface-base);
      color: var(--qi-text-primary);
    }
  `]
})
export class BatchFilterBarComponent {
  @Input() metadataOnly = false;
  /** D-185（UI007-PAGE-11）：只有專案代碼；後端的批次清單沒有 batchId 參數（api-spec §9.5） */
  @Output() filterChange = new EventEmitter<{ projectId: string }>();

  /** D-186（UI007-PAGE-12）：顯示網址的 projectId；使用者可以改，按「查詢」送出的是輸入框裡的字 */
  @Input() projectId = '';

  onApplyFilters(): void {
    this.filterChange.emit({ projectId: this.projectId.trim() });
  }

  onResetFilters(): void {
    this.projectId = '';
    this.filterChange.emit({ projectId: '' });
  }
}
