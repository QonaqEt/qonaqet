export { SOURCE_LABELS } from '../redemption-sources';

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
