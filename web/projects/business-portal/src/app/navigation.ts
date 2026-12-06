import type { Role } from '@qonaqet/auth';

/** Portal bölmələri: yol, ad və kimə görünür. Son məzmun UI qaydalarından sonra (E17-T04…T09). */
export interface PortalSection {
  path: string;
  title: string;
  roles: Role[];
  task: string;
}

const OWNER: Role[] = ['BusinessOwner'];
const COUNTER: Role[] = ['BusinessOwner', 'BusinessStaff'];

export const SECTIONS: readonly PortalSection[] = [
  { path: 'redeem', title: 'Kod yoxla / Təhvil ver', roles: COUNTER, task: 'E17-T04' },
  { path: 'dashboard', title: 'Panel', roles: COUNTER, task: 'E17-T05' },
  { path: 'sales', title: 'Satışlar və təhvillər', roles: OWNER, task: 'E17-T05' },
  { path: 'catalog', title: 'Kataloq', roles: OWNER, task: 'E17-T06' },
  { path: 'offers', title: 'Təkliflər və askıda', roles: COUNTER, task: 'E17-T06' },
  { path: 'ledger', title: 'Balans və ödənişlər', roles: OWNER, task: 'E17-T07' },
  { path: 'staff', title: 'İşçilər', roles: OWNER, task: 'E17-T07' },
  { path: 'settings', title: 'Parametrlər', roles: OWNER, task: 'E17-T07' },
  { path: 'integrations', title: 'İnteqrasiyalar', roles: OWNER, task: 'E17-T08' },
  { path: 'leaderboard', title: 'Reytinq', roles: OWNER, task: 'E17-T09' },
  { path: 'brand', title: 'Brend kuponları', roles: ['BrandUser'], task: 'E17-T09' },
];

/** Portala giriş hüququ verən rollar. */
export const PORTAL_ROLES: Role[] = ['BusinessOwner', 'BusinessStaff', 'BrandUser'];
