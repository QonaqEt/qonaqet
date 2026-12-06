import type { PaymentPurpose, PaymentStatus, RefundStatus } from '@qonaqet/api-client';

export const PAYMENT_STATUS: Record<PaymentStatus, string> = {
  Pending: 'Gözlənilir',
  Paid: 'Ödənilib',
  Failed: 'Uğursuz',
  Expired: 'Vaxtı keçib',
  Refunded: 'Refund olunub',
  PartiallyRefunded: 'Qismən refund',
};

export const PAYMENT_PURPOSE: Record<PaymentPurpose, string> = {
  Gift: 'Hədiyyə',
  CorporateGiftOrder: 'Korporativ sifariş',
  Remote: 'Uzaqdan ısmarlama',
  Pool: 'Hovuz ianəsi',
  Campaign: 'Kampaniya ianəsi',
  PartnerTopUp: 'Partnyor balansı',
};

export const REFUND_STATUS: Record<RefundStatus, string> = { Requested: 'Göndərilib', Succeeded: 'Uğurlu', Failed: 'Uğursuz' };
