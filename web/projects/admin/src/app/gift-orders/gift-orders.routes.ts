import type { Routes } from '@angular/router';

export const GIFT_ORDERS_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./gift-orders-page').then((m) => m.GiftOrdersPage) },
  { path: 'new', loadComponent: () => import('./new-order-page').then((m) => m.NewOrderPage) },
  { path: ':id', loadComponent: () => import('./order-page').then((m) => m.OrderPage) },
];
