import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { Seo } from '../core/seo';

/** Kampaniya səhifəsi `/kampaniya/:slug` (SSR). */
@Component({
  selector: 'qn-campaign-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <h1 i18n>Kampaniya</h1>
    </section>
  `,
  styleUrls: ['../page.css'],
})
export class CampaignPage {
  readonly slug = input.required<string>();
  private readonly seo = inject(Seo);

  constructor() {
    this.seo.set({ title: 'Kampaniya', description: 'QONAQET yardımlaşma kampaniyası', path: '/kampaniya' });
  }
}
