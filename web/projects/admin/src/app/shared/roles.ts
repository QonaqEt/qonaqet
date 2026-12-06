import type { Role } from '@qonaqet/api-client';

export const ROLE_LABELS: Record<Role, string> = {
  User: 'İstifadəçi',
  BusinessStaff: 'Biznes işçisi',
  BusinessOwner: 'Biznes sahibi',
  CorporateUser: 'Korporativ',
  BrandUser: 'Brend',
  Admin: 'Admin',
};
