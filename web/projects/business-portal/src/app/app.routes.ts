import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./home/home').then((m) => m.Home), title: 'QONAQET Biznes' },
  { path: '**', redirectTo: '' },
];
