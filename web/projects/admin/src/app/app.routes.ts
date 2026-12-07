import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { AuthService, guestGuard, roleGuard } from '@qonaqet/auth';
import { PORTAL_ROLES, SECTIONS } from './navigation';

/** Bölmələrin öz route-ları; route-u olmayan bölmə skelet kimi göstərilir (SectionPage). */
const SECTION_ROUTES: Partial<Record<string, () => Promise<Routes>>> = {
  categories: () => import('./categories/categories.routes').then((m) => m.CATEGORIES_ROUTES),
  verifications: () => import('./verifications/verifications.routes').then((m) => m.VERIFICATIONS_ROUTES),
  businesses: () => import('./businesses/businesses.routes').then((m) => m.BUSINESSES_ROUTES),
  users: () => import('./users/users.routes').then((m) => m.USERS_ROUTES),
  gifts: () => import('./gifts/gifts.routes').then((m) => m.GIFTS_ROUTES),
  'corporate-orders': () => import('./corporate-orders/corporate-orders.routes').then((m) => m.CORPORATE_ORDERS_ROUTES),
  campaigns: () => import('./campaigns/campaigns.routes').then((m) => m.CAMPAIGNS_ROUTES),
  pools: () => import('./pools/pools.routes').then((m) => m.POOLS_ROUTES),
  corporates: () => import('./corporates/corporates.routes').then((m) => m.CORPORATES_ROUTES),
  payments: () => import('./payments/payments.routes').then((m) => m.PAYMENTS_ROUTES),
  payouts: () => import('./payouts/payouts.routes').then((m) => m.PAYOUTS_ROUTES),
  partners: () => import('./partners/partners.routes').then((m) => m.PARTNERS_ROUTES),
  plus: () => import('./plus/plus.routes').then((m) => m.PLUS_ROUTES),
  reports: () => import('./reports/reports.routes').then((m) => m.REPORTS_ROUTES),
  leaderboard: () => import('./leaderboard/leaderboard.routes').then((m) => m.LEADERBOARD_ROUTES),
  audit: () => import('./audit/audit.routes').then((m) => m.AUDIT_ROUTES),
  jobs: () => import('./jobs/jobs.routes').then((m) => m.JOBS_ROUTES),
  monitoring: () => import('./monitoring/monitoring.routes').then((m) => m.MONITORING_ROUTES),
  dashboard: () => import('./dashboard/dashboard.routes').then((m) => m.DASHBOARD_ROUTES),
  'gift-orders': () => import('./gift-orders/gift-orders.routes').then((m) => m.GIFT_ORDERS_ROUTES),
  csr: () => import('./csr/csr.routes').then((m) => m.CSR_ROUTES),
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
    title: 'Daxil ol — QONAQET Admin',
    loadComponent: () => import('@qonaqet/auth').then((m) => m.OtpLogin),
  },
  {
    path: 'forbidden',
    title: 'İcazə yoxdur — QONAQET Admin',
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
          title: `${section.title} — QONAQET Admin`,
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
