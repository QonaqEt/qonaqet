import type { Routes } from '@angular/router';

export const CAMPAIGNS_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./campaigns-page').then((m) => m.CampaignsPage) },
  { path: 'new', loadComponent: () => import('./campaign-edit-page').then((m) => m.CampaignEditPage) },
  { path: ':id', loadComponent: () => import('./campaign-edit-page').then((m) => m.CampaignEditPage) },
];
