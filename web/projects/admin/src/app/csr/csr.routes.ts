import type { Routes } from '@angular/router';

export const CSR_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./csr-page').then((m) => m.CsrPage) },
  { path: ':id', loadComponent: () => import('./campaign-report-page').then((m) => m.CampaignReportPage) },
];
