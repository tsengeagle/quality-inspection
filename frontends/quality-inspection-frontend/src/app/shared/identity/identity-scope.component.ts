import { ChangeDetectorRef, Component, OnDestroy, OnInit, Type } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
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
 *
 * 網址上有 page 時（清單頁的頁碼，D-183 第 5 點，LISTPAGE-05）：先丟掉舊的頁面、把 page 從網址拿掉，
 * 再建立新的頁面，新的身分從第一頁看起。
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
  /** 最新的身分；等網址改完才建立頁面時，用的是這個值。 */
  private currentKey: string | null = null;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly actorContextService: ActorContextService,
    private readonly changeDetector: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.page = (this.route.snapshot.data?.['page'] as Type<unknown> | undefined) ?? null;
    this.subscription = this.actorContextService.context$.subscribe(context => {
      const key = actorIdentityKey(context);
      if (this.currentKey === key) {
        return;
      }
      const first = this.currentKey === null;
      this.currentKey = key;
      if (first || this.route.snapshot.queryParams?.['page'] == null) {
        this.identityKeys = [key];
        return;
      }
      this.identityKeys = [];
      // 馬上把舊的頁面丟掉：不等下一輪畫面更新，舊的頁面才不會收到接下來的網址變化再查一次
      this.changeDetector.detectChanges();
      Promise.resolve(this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { page: null },
        queryParamsHandling: 'merge',
        replaceUrl: true
      })).then(() => {
        this.identityKeys = this.currentKey === null ? [] : [this.currentKey];
      });
    });
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
  }

  byKey(_: number, key: string): string {
    return key;
  }
}
