import { Injectable, inject, signal } from '@angular/core';
import {
  CategoriesApi,
  PublicLeaderboardApi,
  PublicSiteApi,
  type ActiveCampaignDto,
  type CategoryDto,
  type LeaderboardItemDto,
  type PublicStatsDto,
} from '@qonaqet/api-client';

export type Loadable<T> = { state: 'loading' } | { state: 'error' } | { state: 'content'; value: T };

/**
 * Ana səhifənin məlumatı (anonim, keşli public endpoint-lər). SSR-də yüklənir və transfer cache ilə brauzerə ötürülür:
 * brauzer eyni sorğunu təkrar etmir.
 */
@Injectable()
export class HomeStore {
  private readonly site = inject(PublicSiteApi);
  private readonly categoriesApi = inject(CategoriesApi);
  private readonly leaderboard = inject(PublicLeaderboardApi);

  readonly stats = signal<Loadable<PublicStatsDto>>({ state: 'loading' });
  readonly campaigns = signal<Loadable<ActiveCampaignDto[]>>({ state: 'loading' });
  readonly categories = signal<Loadable<CategoryDto[]>>({ state: 'loading' });
  /** Bu ayın ilk 5 insanı və biznesi (reytinq teaser-i). */
  readonly topPeople = signal<Loadable<LeaderboardItemDto[]>>({ state: 'loading' });
  readonly topBusinesses = signal<Loadable<LeaderboardItemDto[]>>({ state: 'loading' });

  load(): void {
    this.site.stats().subscribe({
      next: (value) => this.stats.set({ state: 'content', value }),
      error: () => this.stats.set({ state: 'error' }),
    });
    this.site.activeCampaigns().subscribe({
      next: (value) => this.campaigns.set({ state: 'content', value: value.slice(0, 3) }),
      error: () => this.campaigns.set({ state: 'error' }),
    });
    this.categoriesApi.list().subscribe({
      next: (value) =>
        this.categories.set({
          state: 'content',
          value: value.filter((c) => c.isActive && !c.isDeleted).sort((a, b) => a.sortOrder - b.sortOrder),
        }),
      error: () => this.categories.set({ state: 'error' }),
    });
    for (const [subjectType, target] of [
      ['User', this.topPeople],
      ['Business', this.topBusinesses],
    ] as const) {
      this.leaderboard.top({ subjectType, periodType: 'Month', limit: 5 }).subscribe({
        next: (board) => target.set({ state: 'content', value: board.items }),
        error: () => target.set({ state: 'error' }),
      });
    }
  }
}
