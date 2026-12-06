import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Seo } from '../core/seo';

/** `/developers`: Partner API icmalı (prerender). */
@Component({
  selector: 'qn-developers-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <h1 i18n>Developers</h1>
      <p class="lead" i18n>POS, restoran, çatdırılma və bank sistemləri QONAQET-ə bir gündə qoşulur.</p>
    </section>
  `,
  styleUrls: ['../page.css'],
})
export class DevelopersPage {
  constructor() {
    inject(Seo).set({
      title: 'Developers',
      description: 'QONAQET Partner API: kodların yoxlanması və təhvili, kataloq sinxronu, hədiyyə buraxılışı və webhook-lar.',
      path: '/developers',
    });
  }
}
