import type { Routes } from '@angular/router';

export const BUSINESSES_ROUTES: Routes = [{ path: '', loadComponent: () => import('./businesses-page').then((m) => m.BusinessesPage) }];
