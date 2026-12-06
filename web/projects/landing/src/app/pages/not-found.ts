import { ChangeDetectionStrategy, Component, RESPONSE_INIT, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Seo } from '../core/seo';

/** Tapılmayan səhifə: SSR-də HTTP 404 qaytarır. */
@Component({
  selector: 'qn-not-found',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <h1 i18n>Bu səhifə tapılmadı</h1>
      <p i18n>Ünvanı yoxlayın və ya ana səhifəyə qayıdın.</p>
      <a routerLink="/" i18n>Ana səhifə</a>
    </section>
  `,
  styleUrl: '../page.css',
})
export class NotFound {
  constructor() {
    const response = inject(RESPONSE_INIT, { optional: true });
    if (response) response.status = 404;
    inject(Seo).set({ title: 'Səhifə tapılmadı', description: 'Bu səhifə tapılmadı.', path: '/404', noindex: true });
  }
}
