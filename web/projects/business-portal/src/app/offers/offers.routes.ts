import type { Routes } from '@angular/router';

export const OFFERS_ROUTES: Routes = [{ path: '', loadComponent: () => import('./offers-page').then((m) => m.OffersPage) }];
