import type { CorporateOrderStatus, CorporatePaymentMethod, GiftKind, GiftScope } from '@qonaqet/api-client';

export const ORDER_STATUS: Record<CorporateOrderStatus, string> = {
  Draft: 'Qaralama',
  AwaitingPayment: 'Ödəniş gözlənilir',
  Paid: 'Ödənilib',
  Sending: 'Göndərilir',
  Completed: 'Tamamlanıb',
  Cancelled: 'Ləğv edilib',
};

export const PAYMENT_METHOD: Record<CorporatePaymentMethod, string> = {
  Card: 'Kart',
  BankTransfer: 'Bank köçürməsi',
};

export function giftLabel(kind: GiftKind, scope: GiftScope): string {
  if (scope === 'Network') return 'Şəbəkə vauçeri';
  return kind === 'Items' ? 'Məhsullar' : 'Vauçer';
}
