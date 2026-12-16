import { Component, EventEmitter, Input, Output } from '@angular/core';

/**
 * 清單下方的換頁列（D-183 第 1 點，LISTPAGE-01）：「共 n 筆」「上一頁」「第 x / y 頁」「下一頁」。
 * 只有一頁時只顯示「共 n 筆」；零筆時整列不顯示。頁碼從 0 起算（與後端相同），畫面上從 1 起算。
 * 網址怎麼改由用它的頁面決定；查詢中、查詢失敗時頁面不畫這個元件。
 */
@Component({
  selector: 'app-list-pager',
  template: `
    <nav class="list-pager" *ngIf="totalElements > 0" data-testid="list-pager" aria-label="分頁">
      <span class="list-pager__total" data-testid="list-pager-total">共 {{ totalElements }} 筆</span>
      <ng-container *ngIf="totalPages > 1">
        <button type="button" class="list-pager__button" data-testid="list-pager-prev"
                [disabled]="page <= 0" (click)="pageChange.emit(page - 1)">上一頁</button>
        <span class="list-pager__position" data-testid="list-pager-position">第 {{ page + 1 }} / {{ totalPages }} 頁</span>
        <button type="button" class="list-pager__button" data-testid="list-pager-next"
                [disabled]="page >= totalPages - 1" (click)="pageChange.emit(page + 1)">下一頁</button>
      </ng-container>
    </nav>
  `,
  styles: [`
    .list-pager { display: flex; align-items: center; justify-content: flex-end; gap: 12px; padding: 12px 0; font-size: 14px; }
    .list-pager__total { margin-right: auto; color: var(--qi-text-secondary, #555); }
    .list-pager__button { height: 32px; padding: 0 12px; border: 1px solid var(--qi-border-subtle, #ccc); border-radius: 6px; background: var(--qi-surface-base, #fff); cursor: pointer; }
    .list-pager__button:disabled { cursor: not-allowed; opacity: 0.5; }
  `]
})
export class ListPagerComponent {
  @Input() page = 0;
  @Input() totalPages = 0;
  @Input() totalElements = 0;
  @Output() pageChange = new EventEmitter<number>();
}
