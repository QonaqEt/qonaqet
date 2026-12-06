import type { Routes } from '@angular/router';

export const DASHBOARD_ROUTES: Routes = [{ path: '', loadComponent: () => import('./dashboard-page').then((m) => m.DashboardPage) }];
export const SALES_ROUTES: Routes = [{ path: '', loadComponent: () => import('./sales-page').then((m) => m.SalesPage) }];
