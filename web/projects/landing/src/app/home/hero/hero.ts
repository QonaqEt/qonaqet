import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, afterNextRender, inject, signal } from '@angular/core';
import { APP_LINKS, storeFor } from '../../core/app-links';
import { KindnessChain } from './kindness-chain';

/** Hero: başlıq, qısa izah, CTA-lar (Hədiyyə göndər + tətbiq yükləmə) və xeyirxahlıq zənciri səhnəsi. */
@Component({
  selector: 'qn-hero',
  imports: [KindnessChain],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hero.html',
  styleUrl: './hero.css',
})
export class Hero {
  protected readonly links = APP_LINKS;
  /** SSR-də `#tetbiq` (yükləmə linkləri); brauzerdə telefonun mağazası. */
  protected readonly giftHref = signal('#tetbiq');

  constructor() {
    const document = inject(DOCUMENT);
    afterNextRender(() => {
      const store = storeFor(document.defaultView?.navigator.userAgent ?? '');
      if (store) this.giftHref.set(store);
    });
  }
}
