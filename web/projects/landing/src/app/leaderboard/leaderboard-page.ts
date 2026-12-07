import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Seo } from '../core/seo';
import { LeaderboardStore, PERIODS, SUBJECTS, periodFor, subjectFor } from './leaderboard.store';

/**
 * Public reytinq `/reytinq?kim=insanlar|biznesler|sirketler&dovr=hefte|ay|umumi`: ilk 100, SSR.
 * Seçimlər link-dir (paylaşıla bilən URL, JS olmadan da işləyir). Yalnız ad və xal: nə verildiyi, kimə verildiyi görünmür.
 */
@Component({
  selector: 'qn-leaderboard-page',
  imports: [RouterLink],
  providers: [LeaderboardStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './leaderboard-page.html',
  styleUrls: ['../page.css', './leaderboard-page.css'],
})
export class LeaderboardPage {
  protected readonly store = inject(LeaderboardStore);
  readonly kim = input<string>();
  readonly dovr = input<string>();

  protected readonly subjects = SUBJECTS;
  protected readonly periods = PERIODS;
  protected readonly subject = computed(() => subjectFor(this.kim()));
  protected readonly period = computed(() => periodFor(this.dovr()));
  protected readonly items = computed(() => {
    const view = this.store.view();
    return view.state === 'content' ? view.board.items : [];
  });
  protected readonly errorMessage = computed(() => {
    const view = this.store.view();
    return view.state === 'error' ? view.message : '';
  });

  constructor() {
    inject(Seo).set({
      title: 'Reytinq',
      description: 'QONAQET reytinqi: ən çox insanı qonaq edən insanlar, bizneslər və şirkətlər.',
      path: '/reytinq',
    });
    effect(() => this.store.load(this.subject().type, this.period().type));
  }

  protected retry(): void {
    this.store.load(this.subject().type, this.period().type);
  }
}
