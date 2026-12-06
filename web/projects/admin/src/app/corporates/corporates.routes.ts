import type { Routes } from '@angular/router';

export const CORPORATES_ROUTES: Routes = [{ path: '', loadComponent: () => import('./corporates-page').then((m) => m.CorporatesPage) }];
