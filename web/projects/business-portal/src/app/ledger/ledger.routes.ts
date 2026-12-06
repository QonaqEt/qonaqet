import type { Routes } from '@angular/router';

export const LEDGER_ROUTES: Routes = [{ path: '', loadComponent: () => import('./ledger-page').then((m) => m.LedgerPage) }];
