import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { AuthService, guestGuard, roleGuard } from '@qonaqet/auth';
import { PORTAL_ROLES, SECTIONS } from './navigation';

/** Girişdən sonra rola uyğun ilk bölmə (guard kimi: istifadəçi yükləndikdən sonra işləyir). */
const firstAllowedSection = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.loadUser();
  const first = SECTIONS.find((s) => auth.hasAnyRole(s.roles));
  return router.createUrlTree([first ? `/${first.path}` : '/forbidden']);
};

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    title: 'Daxil ol — QONAQET Biznes',
    loadComponent: () => import('@qonaqet/auth').then((m) => m.OtpLogin),
  },
  {
    path: 'forbidden',
    title: 'İcazə yoxdur — QONAQET Biznes',
    loadComponent: () => import('./pages/forbidden').then((m) => m.Forbidden),
  },
  {
    path: '',
    canActivate: [roleGuard(...PORTAL_ROLES)],
    loadComponent: () => import('./shell/shell').then((m) => m.Shell),
    children: [
      { path: '', pathMatch: 'full', canActivate: [firstAllowedSection], children: [] },
      ...SECTIONS.map((section) => ({
        path: section.path,
        title: `${section.title} — QONAQET Biznes`,
        canActivate: [roleGuard(...section.roles)],
        data: { title: section.title, task: section.task },
        loadComponent: () => import('./pages/section-page').then((m) => m.SectionPage),
      })),
    ],
  },
  { path: '**', redirectTo: '' },
];
