import type { Routes } from '@angular/router';

export const PAYOUTS_ROUTES: Routes = [{ path: '', loadComponent: () => import('./payouts-page').then((m) => m.PayoutsPage) }];
