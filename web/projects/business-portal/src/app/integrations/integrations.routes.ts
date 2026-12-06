import type { Routes } from '@angular/router';

export const INTEGRATIONS_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./integrations-page').then((m) => m.IntegrationsPage) },
  { path: ':clientId', loadComponent: () => import('./client-detail-page').then((m) => m.ClientDetailPage) },
];
