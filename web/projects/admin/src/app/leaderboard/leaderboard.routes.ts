import type { Routes } from '@angular/router';

export const LEADERBOARD_ROUTES: Routes = [{ path: '', loadComponent: () => import('./leaderboard-page').then((m) => m.LeaderboardPage) }];
