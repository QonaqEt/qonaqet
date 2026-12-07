import type { Role } from '@qonaqet/auth';

/** Portal bölmələri: yol, ad, qrup və kimə görünür. Məzmun E18-T02…T06-da gəlir. */
export interface PortalSection {
  path: string;
  title: string;
  group: string;
  roles: Role[];
  task: string;
}

const ADMIN: Role[] = ['Admin'];
const CORPORATE: Role[] = ['CorporateUser'];

export const SECTIONS: readonly PortalSection[] = [
  { path: 'dashboard', title: 'Panel', group: 'Ümumi', roles: ADMIN, task: 'E18-T05' },
  { path: 'categories', title: 'Kateqoriyalar', group: 'Sosial', roles: ADMIN, task: 'E18-T02' },
  { path: 'verifications', title: 'Təsdiqlər', group: 'Sosial', roles: ADMIN, task: 'E18-T02' },
  { path: 'campaigns', title: 'Kampaniyalar', group: 'Sosial', roles: ADMIN, task: 'E18-T04' },
  { path: 'pools', title: 'Hovuzlar', group: 'Sosial', roles: ADMIN, task: 'E18-T04' },
  { path: 'businesses', title: 'Bizneslər', group: 'İştirakçılar', roles: ADMIN, task: 'E18-T03' },
  { path: 'users', title: 'İstifadəçilər', group: 'İştirakçılar', roles: ADMIN, task: 'E18-T03' },
  { path: 'corporates', title: 'Şirkətlər', group: 'İştirakçılar', roles: ADMIN, task: 'E18-T04' },
  { path: 'partners', title: 'Partnyorlar', group: 'İştirakçılar', roles: ADMIN, task: 'E18-T05' },
  { path: 'gifts', title: 'Hədiyyələr', group: 'Pul', roles: ADMIN, task: 'E18-T03' },
  { path: 'corporate-orders', title: 'Korporativ sifarişlər', group: 'Pul', roles: ADMIN, task: 'E18-T04' },
  { path: 'payments', title: 'Ödənişlər və refund-lar', group: 'Pul', roles: ADMIN, task: 'E18-T05' },
  { path: 'payouts', title: 'Payout-lar', group: 'Pul', roles: ADMIN, task: 'E18-T05' },
  { path: 'plus', title: 'QONAQET Plus', group: 'Digər', roles: ADMIN, task: 'E18-T05' },
  { path: 'reports', title: 'Şikayətlər', group: 'Digər', roles: ADMIN, task: 'E18-T05' },
  { path: 'leaderboard', title: 'Reytinq moderasiyası', group: 'Digər', roles: ADMIN, task: 'E18-T05' },
  { path: 'audit', title: 'Audit log', group: 'Digər', roles: ADMIN, task: 'E18-T05' },
  { path: 'jobs', title: 'Fon işləri', group: 'Digər', roles: ADMIN, task: 'E18-T05' },
  { path: 'monitoring', title: 'Monitorinq', group: 'Digər', roles: ADMIN, task: 'E20-T05' },
  { path: 'gift-orders', title: 'Hədiyyə sifarişləri', group: 'Şirkət', roles: CORPORATE, task: 'E18-T06' },
  { path: 'csr', title: 'CSR kampaniyaları', group: 'Şirkət', roles: CORPORATE, task: 'E18-T06' },
];

/** Portala giriş hüququ verən rollar. */
export const PORTAL_ROLES: Role[] = ['Admin', 'CorporateUser'];

/** Naviqasiya üçün bölmələr qruplara bölünür (sıra saxlanılır). */
export function groupSections(sections: readonly PortalSection[]): { group: string; sections: PortalSection[] }[] {
  const groups: { group: string; sections: PortalSection[] }[] = [];
  for (const section of sections) {
    const last = groups.at(-1);
    if (last?.group === section.group) last.sections.push(section);
    else groups.push({ group: section.group, sections: [section] });
  }
  return groups;
}
