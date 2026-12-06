import type { Routes } from '@angular/router';

export const JOBS_ROUTES: Routes = [{ path: '', loadComponent: () => import('./jobs-page').then((m) => m.JobsPage) }];
