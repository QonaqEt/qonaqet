import type { CorporateOrderStatus, GiftExpiryAction } from '@qonaqet/api-client';

export const ORDER_STATUS: Record<CorporateOrderStatus, string> = {
  Draft: 'Qaralama',
  AwaitingPayment: 'Ödəniş gözlənilir',
  Paid: 'Ödənilib',
  Sending: 'Göndərilir',
  Completed: 'Tamamlanıb',
  Cancelled: 'Ləğv edilib',
};

export const EXPIRY_ACTION: Record<GiftExpiryAction, string> = {
  DonateToPool: 'İstifadə olunmasa, ehtiyacı olanlara bağışla (hovuz)',
  RefundToPayer: 'İstifadə olunmasa, qalığı karta qaytar',
};
