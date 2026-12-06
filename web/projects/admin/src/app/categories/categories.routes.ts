import type { Routes } from '@angular/router';

export const CATEGORIES_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./categories-page').then((m) => m.CategoriesPage) },
  { path: 'new', title: 'Yeni kateqoriya — QONAQET Admin', loadComponent: () => import('./category-edit-page').then((m) => m.CategoryEditPage) },
  { path: ':id', title: 'Kateqoriya — QONAQET Admin', loadComponent: () => import('./category-edit-page').then((m) => m.CategoryEditPage) },
];
