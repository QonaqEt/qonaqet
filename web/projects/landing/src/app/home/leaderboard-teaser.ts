import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { type LeaderboardItemDto } from '@qonaqet/api-client';
import { HomeStore, type Loadable } from './home.store';

/** Bir lövhənin podiumu (ilk 3) və 4–5-ci yerlər. */
@Component({
  selector: 'qn-podium',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h3>{{ title() }}</h3>
    @switch (board().state) {
      @case ('loading') {
        <div class="placeholder" aria-busy="true"></div>
      }
      @case ('error') {
        <p class="muted" i18n>Reytinqi indi göstərə bilmədik.</p>
      }
      @default {
        @if (items().length === 0) {
          <p class="muted" i18n>Bu ay hələ heç kim yoxdur — ilk sən ol!</p>
        } @else {
          <ol class="podium" [attr.aria-label]="title()">
            @for (item of podium(); track item.rank) {
              <li [class]="'place place-' + item.rank">
                <span class="name">{{ item.displayName }}</span>
                <span class="points"><span>{{ item.points }}</span> <span i18n>xal</span></span>
                <span class="step" aria-hidden="true">{{ item.rank }}</span>
              </li>
            }
          </ol>
          @if (rest().length > 0) {
            <ol class="rest" start="4">
              @for (item of rest(); track item.rank) {
                <li><span class="rank">{{ item.rank }}.</span> <span class="name">{{ item.displayName }}</span> <span class="points">{{ item.points }} <span i18n>xal</span></span></li>
              }
            </ol>
          }
        }
      }
    }
  `,
  styleUrl: './leaderboard-teaser.css',
})
export class Podium {
  readonly title = input.required<string>();
  readonly board = input.required<Loadable<LeaderboardItemDto[]>>();
  protected readonly items = computed(() => {
    const board = this.board();
    return board.state === 'content' ? board.value : [];
  });
  /** Ekran oxuyucusu üçün sıra 1, 2, 3 qalır (CSS `order` ilə vizual podium). */
  protected readonly podium = computed(() => this.items().slice(0, 3));
  protected readonly rest = computed(() => this.items().slice(3, 5));
}

/** Ana səhifədə reytinq teaser-i: bu ayın ilk 5 insanı və biznesi, podium animasiyası ilə. */
@Component({
  selector: 'qn-leaderboard-teaser',
  imports: [Podium, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="teaser" id="reytinq" aria-labelledby="teaser-title">
      <h2 id="teaser-title" i18n>Bu ayın ən qonaqpərvərləri</h2>
      <p class="lead" i18n>Xal yalnız hədiyyə və ya ısmarlama həqiqətən istifadə olunanda verilir. Ən çox insanı qonaq edən zirvədədir.</p>
      <div class="boards">
        <qn-podium title="İnsanlar" i18n-title [board]="store.topPeople()" />
        <qn-podium title="Bizneslər" i18n-title [board]="store.topBusinesses()" />
      </div>
      <a class="more" routerLink="/reytinq" i18n>Tam reytinqə bax</a>
    </section>
  `,
  styleUrl: './leaderboard-teaser.css',
})
export class LeaderboardTeaser {
  protected readonly store = inject(HomeStore);
}
