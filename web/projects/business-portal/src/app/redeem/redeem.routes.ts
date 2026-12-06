import type { Routes } from '@angular/router';

export const REDEEM_ROUTES: Routes = [{ path: '', loadComponent: () => import('./redeem-page').then((m) => m.RedeemPage) }];
