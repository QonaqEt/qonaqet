import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { AuthService, guestGuard, roleGuard } from '@qonaqet/auth';
import { PORTAL_ROLES, SECTIONS } from './navigation';

/** Bölmələrin öz route-ları; route-u olmayan bölmə skelet kimi göstərilir (SectionPage). */
const SECTION_ROUTES: Partial<Record<string, () => Promise<Routes>>> = {
  redeem: () => import('./redeem/redeem.routes').then((m) => m.REDEEM_ROUTES),
  dashboard: () => import('./reports/reports.routes').then((m) => m.DASHBOARD_ROUTES),
  sales: () => import('./reports/reports.routes').then((m) => m.SALES_ROUTES),
  catalog: () => import('./catalog/catalog.routes').then((m) => m.CATALOG_ROUTES),
  offers: () => import('./offers/offers.routes').then((m) => m.OFFERS_ROUTES),
  ledger: () => import('./ledger/ledger.routes').then((m) => m.LEDGER_ROUTES),
  staff: () => import('./staff/staff.routes').then((m) => m.STAFF_ROUTES),
  settings: () => import('./settings/settings.routes').then((m) => m.SETTINGS_ROUTES),
  integrations: () => import('./integrations/integrations.routes').then((m) => m.INTEGRATIONS_ROUTES),
  leaderboard: () => import('./leaderboard/leaderboard.routes').then((m) => m.LEADERBOARD_ROUTES),
  brand: () => import('./brand/brand.routes').then((m) => m.BRAND_ROUTES),
};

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
      ...SECTIONS.map((section) => {
        const children = SECTION_ROUTES[section.path];
        return {
          path: section.path,
          title: `${section.title} — QONAQET Biznes`,
          canActivate: [roleGuard(...section.roles)],
          data: { title: section.title, task: section.task },
          ...(children
            ? { loadChildren: children }
            : { loadComponent: () => import('./pages/section-page').then((m) => m.SectionPage) }),
        };
      }),
    ],
  },
  { path: '**', redirectTo: '' },
];
