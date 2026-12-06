import type { RedemptionSource } from '@qonaqet/api-client';

export const SOURCE_LABELS: Record<RedemptionSource, string> = {
  Gift: 'Hədiyyə',
  NetworkVoucher: 'Şəbəkə vauçeri',
  Pool: 'Hovuz',
  Remote: 'Uzaqdan ısmarlama',
  BusinessDaily: 'Günlük təklif',
  Suspended: 'Askıda',
};

/** Claim və hədiyyə statusları (önizləmədə mətn kimi gəlir). */
const STATUS_LABELS: Record<string, string> = {
  Reserved: 'Təhvil gözləyir',
  Redeemed: 'Təhvil verilib',
  Expired: 'Vaxtı bitib',
  Cancelled: 'Ləğv olunub',
  Delivered: 'Aktiv',
  Opened: 'Aktiv',
  PartiallyRedeemed: 'Qismən istifadə olunub',
  Scheduled: 'Hələ çatdırılmayıb',
  Refunded: 'Geri qaytarılıb',
  AwaitingPayment: 'Ödəniş gözlənilir',
};

export function statusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status;
}
