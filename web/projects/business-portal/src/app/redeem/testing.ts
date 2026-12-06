import type { BusinessRedemptionItemDto, RedemptionPreviewDto } from '@qonaqet/api-client';

/** Test məlumatı: önizləmə və təhvil sətirləri (şəxsi məlumat yoxdur). */
export const claimPreview = (over: Partial<RedemptionPreviewDto> = {}): RedemptionPreviewDto => ({
  kind: 'Claim',
  id: 'c-1',
  title: 'Çay',
  status: 'Reserved',
  amountQepik: null,
  label: 'Qonaq',
  expiresAt: '2026-12-06T12:00:00Z',
  canRedeem: true,
  redeemedAt: null,
  gift: null,
  redemptionId: null,
  ...over,
});

export const itemsGiftPreview = (): RedemptionPreviewDto =>
  claimPreview({
    kind: 'Gift',
    id: 'g-1',
    title: 'Hədiyyə',
    status: 'Opened',
    label: 'Hədiyyə',
    gift: {
      kind: 'Items',
      scope: 'Business',
      remainingQepik: 1100,
      items: [
        { catalogItemId: 'i-tea', title: 'Çay', unitPriceQepik: 300, remainingQty: 2 },
        { catalogItemId: 'i-cake', title: 'Paxlava', unitPriceQepik: 500, remainingQty: 1 },
      ],
    },
  });

export const voucherPreview = (): RedemptionPreviewDto =>
  claimPreview({
    kind: 'Gift',
    id: 'g-2',
    title: 'Vauçer',
    status: 'Opened',
    label: 'Hədiyyə',
    gift: { kind: 'Voucher', scope: 'Network', remainingQepik: 5000, items: [] },
  });

export const redemptionItem = (over: Partial<BusinessRedemptionItemDto> = {}): BusinessRedemptionItemDto => ({
  id: 'r-1',
  source: 'Gift',
  title: '2 × Çay',
  valueQepik: 600,
  isReversal: false,
  byMe: true,
  at: new Date().toISOString(),
  reversesId: null,
  ...over,
});

export const day = (items: BusinessRedemptionItemDto[]) => ({
  date: '2026-12-06',
  count: items.filter((i) => !i.isReversal).length - items.filter((i) => i.isReversal).length,
  valueQepik: items.reduce((s, i) => s + i.valueQepik, 0),
  totals: [],
  items,
  truncated: false,
});
