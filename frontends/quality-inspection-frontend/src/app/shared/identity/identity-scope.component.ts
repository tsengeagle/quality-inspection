import { Component, OnDestroy, OnInit, Type } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';

import { actorIdentityKey } from '@core/actor-context/actor-identity';
import { ActorContextService } from '@core/actor-context/actor-context.service';

/**
 * 包在頁面外面的一層（D-182，IDENTITY-02）：頁面開著時身分改變，把裡面的頁面整個丟掉、重新建立一個。
 * 新的頁面從頭讀資料，所以上一個身分讀到的內容、還沒有存的輸入都不會留在畫面上；
 * 新的身分讀不讀得到由後端決定（讀不到時頁面顯示自己的讀取失敗訊息，D-181）。
 *
 * 用法：路由的 component 寫這個元件，真正的頁面放在 data.page。
 * 頁面元件自己不用知道身分會變；丟掉的頁面還在路上的回應沒有地方顯示。
 */
@Component({
  selector: 'app-identity-scope',
  template: `
    <ng-container *ngFor="let key of identityKeys; trackBy: byKey">
      <ng-container *ngComponentOutlet="page"></ng-container>
    </ng-container>
  `
})
export class IdentityScopeComponent implements OnInit, OnDestroy {
  page: Type<unknown> | null = null;
  /** 只有一個元素；值換了，*ngFor 就把舊的頁面丟掉、建立新的。 */
  identityKeys: string[] = [];

  private subscription?: Subscription;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly actorContextService: ActorContextService
  ) {}

  ngOnInit(): void {
    this.page = (this.route.snapshot.data?.['page'] as Type<unknown> | undefined) ?? null;
    this.subscription = this.actorContextService.context$.subscribe(context => {
      const key = actorIdentityKey(context);
      if (this.identityKeys[0] !== key) {
        this.identityKeys = [key];
      }
    });
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
  }

  byKey(_: number, key: string): string {
    return key;
  }
}
