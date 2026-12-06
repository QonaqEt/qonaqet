import type { CatalogItemDto, CreateOrderRequest, GiftExpiryAction, GiftKind, GiftScope, PublicBusinessDto } from '@qonaqet/api-client';
import { addDays, formatQepik, parseAznToQepik } from '@qonaqet/util';

/** Şəbəkə vauçeri 2–200 AZN; məhsul hədiyyəsində 1–10 vahid; mesaj ≤ 500; çatdırılma ≤ 90 gün (backend GiftRules ilə eyni). */
export const NETWORK_MIN_QEPIK = 200;
export const NETWORK_MAX_QEPIK = 20_000;
export const MAX_ITEM_UNITS = 10;
export const MESSAGE_MAX = 500;
export const MAX_SCHEDULE_DAYS = 90;

export interface OrderTemplate {
  kind: GiftKind;
  scope: GiftScope;
  businessId: string;
  amount: string;
  quantities: Record<string, number>;
  message: string;
  deliverLater: boolean;
  deliverDate: string;
  deliverTime: string;
  expiryAction: GiftExpiryAction;
}

export type TemplateErrors = Partial<Record<'businessId' | 'amount' | 'items' | 'message' | 'deliverDate' | 'deliverTime', string>>;

export function emptyTemplate(today: string): OrderTemplate {
  return {
    kind: 'Voucher', scope: 'Network', businessId: '', amount: '', quantities: {}, message: '',
    deliverLater: false, deliverDate: addDays(today, 1), deliverTime: '09:00', expiryAction: 'DonateToPool',
  };
}

/** Bir hədiyyənin qiyməti (serverdəki kimi; son hesablama serverdədir). */
export function unitPriceQepik(t: OrderTemplate, catalog: readonly CatalogItemDto[]): number | null {
  if (t.kind === 'Voucher') return parseAznToQepik(t.amount);
  const sum = catalog.reduce((total, item) => total + item.priceQepik * (t.quantities[item.id] ?? 0), 0);
  return sum > 0 ? sum : null;
}

export function validateTemplate(t: OrderTemplate, business: PublicBusinessDto | null, catalog: readonly CatalogItemDto[], today: string): TemplateErrors {
  const e: TemplateErrors = {};
  if (t.scope === 'Business' && !business) e.businessId = 'Biznesi seçin.';
  if (t.kind === 'Voucher') {
    const amount = parseAznToQepik(t.amount);
    const [min, max] = t.scope === 'Network' ? [NETWORK_MIN_QEPIK, NETWORK_MAX_QEPIK] : [business?.voucherMinQepik ?? 0, business?.voucherMaxQepik ?? 0];
    if (amount === null || amount < min || amount > max) e.amount = `Məbləğ ${formatQepik(min)} ilə ${formatQepik(max)} arasında olmalıdır.`;
  } else {
    const units = catalog.reduce((total, item) => total + (t.quantities[item.id] ?? 0), 0);
    if (units < 1 || units > MAX_ITEM_UNITS) e.items = `Cəmi 1–${MAX_ITEM_UNITS} məhsul seçin.`;
  }
  if (t.message.length > MESSAGE_MAX) e.message = `Mesaj ən çox ${MESSAGE_MAX} simvol ola bilər.`;
  if (t.deliverLater) {
    if (!t.deliverDate || t.deliverDate < today || t.deliverDate > addDays(today, MAX_SCHEDULE_DAYS)) {
      e.deliverDate = `Bu gündən ${MAX_SCHEDULE_DAYS} günə qədər bir tarix seçin.`;
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(t.deliverTime)) e.deliverTime = 'Saatı seçin.';
  }
  return e;
}

export function toCreateRequest(t: OrderTemplate, catalog: readonly CatalogItemDto[]): CreateOrderRequest {
  return {
    kind: t.kind,
    scope: t.scope,
    businessId: t.scope === 'Business' ? t.businessId : null,
    items: t.kind === 'Items'
      ? catalog.filter((item) => (t.quantities[item.id] ?? 0) > 0).map((item) => ({ catalogItemId: item.id, qty: t.quantities[item.id] }))
      : null,
    amountQepik: t.kind === 'Voucher' ? parseAznToQepik(t.amount) : null,
    message: t.message.trim() || null,
    deliverAt: t.deliverLater ? new Date(`${t.deliverDate}T${t.deliverTime}:00+04:00`).toISOString() : null,
    expiryAction: t.expiryAction,
  };
}

/** Bank köçürməsinin təyinatı (backend `BankReference` ilə eyni: `QONAQET-` + id-nin ilk 12 hex simvolu). */
export function bankTransferReference(orderId: string): string {
  return `QONAQET-${orderId.replace(/-/g, '').slice(0, 12).toUpperCase()}`;
}
