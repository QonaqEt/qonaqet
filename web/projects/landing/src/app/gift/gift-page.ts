import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { Seo } from '../core/seo';

/** Public hədiyyə səhifəsi `/g/:token` (login tələb etmir, SSR). Link daşıyıcı açardır: axtarışa düşmür. */
@Component({
  selector: 'qn-gift-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <h1 i18n>Sizə hədiyyə var</h1>
    </section>
  `,
  styleUrls: ['../page.css'],
})
export class GiftPage {
  readonly token = input.required<string>();

  constructor() {
    inject(Seo).set({ title: 'Sizə hədiyyə var', description: 'QONAQET hədiyyəsi', path: '/g', noindex: true });
  }
}
