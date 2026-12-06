import { Injectable, inject, signal } from '@angular/core';
import {
  AdminLeaderboardApi,
  type LeaderboardRecompute,
  type RecomputeLeaderboardCommand,
  type ScorePointsDto,
  type UpdateScorePointsCommand,
} from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../errors';

/** Reytinq moderasiyası: xal dəyərləri (`Leaderboard:Points`) və bir lövhənin Postgres-dən yenidən hesablanması. */
@Injectable()
export class LeaderboardStore {
  private readonly api = inject(AdminLeaderboardApi);

  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly points = signal<ScorePointsDto | null>(null);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly pointsError = signal<string | null>(null);
  readonly recomputeError = signal<string | null>(null);
  readonly recomputed = signal<LeaderboardRecompute | null>(null);
  readonly saving = signal(false);
  readonly recomputing = signal(false);

  async load(): Promise<void> {
    this.state.set('loading');
    this.error.set(null);
    try {
      this.points.set(await firstValueFrom(this.api.getPoints()));
      this.state.set('ready');
    } catch (error) {
      this.error.set(errorMessage(error));
      this.state.set('error');
    }
  }

  async savePoints(body: UpdateScorePointsCommand): Promise<boolean> {
    this.saving.set(true);
    this.pointsError.set(null);
    this.notice.set(null);
    try {
      this.points.set(await firstValueFrom(this.api.updatePoints(body)));
      this.notice.set('Xal dəyərləri saxlanıldı. Yeni təhvillərə tətbiq olunur.');
      return true;
    } catch (error) {
      this.pointsError.set(errorMessage(error));
      return false;
    } finally {
      this.saving.set(false);
    }
  }

  async recompute(body: RecomputeLeaderboardCommand): Promise<void> {
    this.recomputing.set(true);
    this.recomputeError.set(null);
    this.recomputed.set(null);
    try {
      this.recomputed.set(await firstValueFrom(this.api.recompute(body)));
    } catch (error) {
      this.recomputeError.set(errorMessage(error));
    } finally {
      this.recomputing.set(false);
    }
  }
}
