import type { Routes } from '@angular/router';

export const GIFTS_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./gifts-page').then((m) => m.GiftsPage) },
  { path: ':id', title: 'Hədiyyə — QONAQET Admin', loadComponent: () => import('./gift-page').then((m) => m.GiftPage) },
];
