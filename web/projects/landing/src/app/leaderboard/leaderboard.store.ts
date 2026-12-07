import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import {
  PublicLeaderboardApi,
  type LeaderboardPeriodType,
  type PublicLeaderboardDto,
  type ScoreSubjectType,
} from '@qonaqet/api-client';

export type BoardState = { state: 'loading' } | { state: 'error'; message: string } | { state: 'content'; board: PublicLeaderboardDto };

/** URL slug-ları (Azərbaycanca) → API dəyərləri. */
export const SUBJECTS: readonly { slug: string; type: ScoreSubjectType; label: string }[] = [
  { slug: 'insanlar', type: 'User', label: 'İnsanlar' },
  { slug: 'biznesler', type: 'Business', label: 'Bizneslər' },
  { slug: 'sirketler', type: 'Corporate', label: 'Şirkətlər' },
];

export const PERIODS: readonly { slug: string; type: LeaderboardPeriodType; label: string }[] = [
  { slug: 'hefte', type: 'Week', label: 'Bu həftə' },
  { slug: 'ay', type: 'Month', label: 'Bu ay' },
  { slug: 'umumi', type: 'AllTime', label: 'Bütün zamanlar' },
];

export function subjectFor(slug: string | null | undefined) {
  return SUBJECTS.find((s) => s.slug === slug) ?? SUBJECTS[0];
}

export function periodFor(slug: string | null | undefined) {
  return PERIODS.find((p) => p.slug === slug) ?? PERIODS[1];
}

/** `/reytinq` lövhəsi: anonim top 100 (`GET public/leaderboard/top`, 60 s keş). */
@Injectable()
export class LeaderboardStore {
  private readonly api = inject(PublicLeaderboardApi);
  readonly view = signal<BoardState>({ state: 'loading' });
  private request = 0;

  load(subjectType: ScoreSubjectType, periodType: LeaderboardPeriodType): void {
    const id = ++this.request;
    this.view.set({ state: 'loading' });
    this.api.top({ subjectType, periodType, limit: 100 }).subscribe({
      next: (board) => {
        if (id === this.request) this.view.set({ state: 'content', board });
      },
      error: (error: unknown) => {
        if (id !== this.request) return;
        const message =
          error instanceof HttpErrorResponse && error.status === 0 ? 'Serverə qoşulmaq olmadı.' : 'Reytinqi yükləmək olmadı. Yenidən cəhd edin.';
        this.view.set({ state: 'error', message });
      },
    });
  }
}
