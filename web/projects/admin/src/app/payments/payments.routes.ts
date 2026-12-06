import type { Routes } from '@angular/router';

export const PAYMENTS_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./payments-page').then((m) => m.PaymentsPage) },
  { path: ':id', loadComponent: () => import('./payment-page').then((m) => m.PaymentPage) },
];
