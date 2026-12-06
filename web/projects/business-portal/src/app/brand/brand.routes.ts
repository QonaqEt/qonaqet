import type { Routes } from '@angular/router';

export const BRAND_ROUTES: Routes = [{ path: '', loadComponent: () => import('./brand-page').then((m) => m.BrandPage) }];
