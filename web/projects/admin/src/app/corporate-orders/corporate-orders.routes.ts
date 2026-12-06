import type { Routes } from '@angular/router';

export const CORPORATE_ORDERS_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./corporate-orders-page').then((m) => m.CorporateOrdersPage) },
];
