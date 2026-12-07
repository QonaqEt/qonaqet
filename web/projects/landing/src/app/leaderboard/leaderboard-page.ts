import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Seo } from '../core/seo';

/** Public reytinq `/reytinq`: İnsanlar · Bizneslər · Şirkətlər. */
@Component({
  selector: 'qn-leaderboard-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <h1 i18n>Reytinq</h1>
      <p class="lead" i18n>Ən çox insanı qonaq edənlər. Yalnız istifadə olunmuş hədiyyə və ısmarlamalar sayılır.</p>
    </section>
  `,
  styleUrls: ['../page.css'],
})
export class LeaderboardPage {
  constructor() {
    inject(Seo).set({
      title: 'Reytinq',
      description: 'QONAQET reytinqi: ən çox insanı qonaq edən insanlar, bizneslər və şirkətlər.',
      path: '/reytinq',
    });
  }
}
