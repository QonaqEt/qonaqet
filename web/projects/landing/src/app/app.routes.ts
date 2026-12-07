import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./home/home').then((m) => m.Home) },
  { path: 'g/:token', loadComponent: () => import('./gift/gift-page').then((m) => m.GiftPage) },
  { path: 'reytinq', loadComponent: () => import('./leaderboard/leaderboard-page').then((m) => m.LeaderboardPage) },
  { path: 'kampaniya/:slug', loadComponent: () => import('./campaign/campaign-page').then((m) => m.CampaignPage) },
  { path: 'developers', loadComponent: () => import('./developers/developers-page').then((m) => m.DevelopersPage) },
  { path: 'mexfilik', loadComponent: () => import('./legal/privacy-page').then((m) => m.PrivacyPage) },
  { path: 'istifade-sertleri', loadComponent: () => import('./legal/terms-page').then((m) => m.TermsPage) },
  { path: '**', loadComponent: () => import('./pages/not-found').then((m) => m.NotFound) },
];
