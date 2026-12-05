import { Component } from '@angular/core';
import { RouterModule } from '@angular/router';

/**
 * 路由守衛擋下時顯示的頁面。頁面規格要求硬進沒有權限的頁面時顯示 forbidden，
 * 不停在空白頁（UI-007 §9.4、UI-009 §8.4、UI-017「無權限」）。
 */
@Component({
  selector: 'app-forbidden-page',
  standalone: true,
  imports: [RouterModule],
  template: `
    <main class="forbidden-page" data-testid="forbidden-page" role="alert">
      <h1>沒有權限開啟這個頁面</h1>
      <p>目前的身分不能使用這個頁面。請切換身分，或回到入口。</p>
      <a routerLink="/demo" data-testid="forbidden-back">回到入口</a>
    </main>
  `,
  styles: [`
    .forbidden-page { padding: 24px; }
    .forbidden-page h1 { font-size: 20px; margin: 0 0 8px; }
    .forbidden-page p { margin: 0 0 16px; }
  `]
})
export class ForbiddenPageComponent {}
