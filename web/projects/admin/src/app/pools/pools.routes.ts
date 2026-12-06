import type { Routes } from '@angular/router';

export const POOLS_ROUTES: Routes = [{ path: '', loadComponent: () => import('./pools-page').then((m) => m.PoolsPage) }];
