import type { RedemptionSource } from '@qonaqet/api-client';

/** Təhvil mənbələrinin adları (təhvil ekranı və hesabatlar). */
export const SOURCE_LABELS: Record<RedemptionSource, string> = {
  Gift: 'Hədiyyə',
  NetworkVoucher: 'Şəbəkə vauçeri',
  Pool: 'Hovuz',
  Remote: 'Uzaqdan ısmarlama',
  BusinessDaily: 'Günlük təklif',
  Suspended: 'Askıda',
};
