import type { Routes } from '@angular/router';

export const PLUS_ROUTES: Routes = [{ path: '', loadComponent: () => import('./plus-page').then((m) => m.PlusPage) }];
