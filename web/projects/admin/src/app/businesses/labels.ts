import type { BusinessStatus, BusinessType } from '@qonaqet/api-client';

export const BUSINESS_STATUS: Record<BusinessStatus, string> = { Pending: 'Müraciət', Active: 'Aktiv', Suspended: 'Dayandırılıb' };

export const BUSINESS_TYPE: Record<BusinessType, string> = {
  Cafe: 'Kafe',
  Restaurant: 'Restoran',
  Bakery: 'Çörək sexi',
  Confectionery: 'Şirniyyat',
  Market: 'Market',
  Pharmacy: 'Aptek',
  Bookstore: 'Kitab mağazası',
  Florist: 'Gül mağazası',
  Barber: 'Bərbər',
  Other: 'Digər',
};
