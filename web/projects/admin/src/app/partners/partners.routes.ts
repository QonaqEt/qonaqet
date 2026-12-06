import type { Routes } from '@angular/router';

export const PARTNERS_ROUTES: Routes = [{ path: '', loadComponent: () => import('./partners-page').then((m) => m.PartnersPage) }];
