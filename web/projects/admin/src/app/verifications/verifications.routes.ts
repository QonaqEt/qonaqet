import type { Routes } from '@angular/router';

export const VERIFICATIONS_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./verifications-page').then((m) => m.VerificationsPage) },
  { path: ':id', title: 'Təsdiq sorğusu — QONAQET Admin', loadComponent: () => import('./verification-page').then((m) => m.VerificationPage) },
];
