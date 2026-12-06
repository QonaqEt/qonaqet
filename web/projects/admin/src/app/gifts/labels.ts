import type { GiftExpiryAction, GiftStatus, GiftTheme } from '@qonaqet/api-client';

export const GIFT_STATUS: Record<GiftStatus, string> = {
  AwaitingPayment: 'Ödəniş gözlənilir',
  Scheduled: 'Planlaşdırılıb',
  Delivered: 'Çatdırılıb',
  Opened: 'Baxılıb',
  PartiallyRedeemed: 'Qismən istifadə olunub',
  Redeemed: 'İstifadə olunub',
  Expired: 'Müddəti bitib',
  Refunded: 'Refund olunub',
  Cancelled: 'Ləğv olunub',
};

export const GIFT_THEME: Record<GiftTheme, string> = {
  Birthday: 'Ad günü',
  Love: 'Sevgi',
  Thanks: 'Təşəkkür',
  Family: 'Ailə',
  Congrats: 'Təbrik',
  JustBecause: 'Elə-belə',
  Corporate: 'Korporativ',
};

export const EXPIRY_ACTION: Record<GiftExpiryAction, string> = {
  RefundToPayer: 'Ödəyiciyə refund',
  DonateToPool: 'Hovuza bağış',
};

/** Aktiv (hələ istifadə oluna bilən) statuslar: nişan rəngi üçün. */
export const LIVE_STATUSES: GiftStatus[] = ['Scheduled', 'Delivered', 'Opened', 'PartiallyRedeemed'];
