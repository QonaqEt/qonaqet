import type { MyBusinessDto } from '@qonaqet/api-client';

/** Test məlumatı: hesaba bağlı biznes. */
export const business = (id: string, name: string, status: MyBusinessDto['status'] = 'Active'): MyBusinessDto => ({
  businessId: id,
  name,
  slug: name.toLowerCase(),
  type: 'Cafe',
  status,
  role: 'Staff',
});
