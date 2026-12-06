import type { CouponCodeType, CouponDto, CreateCouponRequest, UpdateCouponRequest } from '@qonaqet/api-client';
import { addDays, bakuDate } from '@qonaqet/util';

export interface CouponDraft {
  title: string;
  description: string;
  codeType: CouponCodeType;
  sharedCode: string;
  perUserLimit: string;
  validFrom: string;
  validUntil: string;
  categoryIds: string[];
  isActive: boolean;
}

export type CouponErrors = Partial<Record<keyof CouponDraft, string>>;

export function emptyCoupon(today: string): CouponDraft {
  return {
    title: '', description: '', codeType: 'Unique', sharedCode: '', perUserLimit: '1',
    validFrom: today, validUntil: addDays(today, 30), categoryIds: [], isActive: true,
  };
}

export function toCouponDraft(c: CouponDto): CouponDraft {
  return {
    title: c.title,
    description: c.description ?? '',
    codeType: c.codeType,
    sharedCode: c.sharedCode ?? '',
    perUserLimit: String(c.perUserLimit),
    validFrom: bakuDate(new Date(c.validFrom)),
    validUntil: bakuDate(new Date(new Date(c.validUntil).getTime() - 1)),
    categoryIds: [...c.eligibleCategoryIds],
    isActive: c.isActive,
  };
}

export function validateCoupon(d: CouponDraft): CouponErrors {
  const e: CouponErrors = {};
  if (!d.title.trim()) e.title = 'Başlığı yazın.';
  if (d.codeType === 'Shared' && !d.sharedCode.trim()) e.sharedCode = 'Ortaq kodu yazın.';
  const limit = Number(d.perUserLimit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) e.perUserLimit = '1–100 arası tam ədəd.';
  if (!d.validFrom) e.validFrom = 'Başlama gününü seçin.';
  if (!d.validUntil) e.validUntil = 'Son günü seçin.';
  else if (d.validFrom && d.validUntil < d.validFrom) e.validUntil = 'Son gün başlamadan əvvəl ola bilməz.';
  return e;
}

const start = (date: string) => new Date(`${date}T00:00:00+04:00`).toISOString();

export function toUpdateRequest(d: CouponDraft): UpdateCouponRequest {
  return {
    sharedCode: d.codeType === 'Shared' ? d.sharedCode.trim() : null,
    title: d.title.trim(),
    description: d.description.trim() || null,
    eligibleCategoryIds: d.categoryIds,
    perUserLimit: Number(d.perUserLimit),
    validFrom: start(d.validFrom),
    validUntil: start(addDays(d.validUntil, 1)),
    isActive: d.isActive,
  };
}

export function toCreateRequest(brandId: string, d: CouponDraft): CreateCouponRequest {
  return { brandId, codeType: d.codeType, ...toUpdateRequest(d) };
}

/** Kodlar: hər sətirdə və ya vergüllə bir kod; boşluqlar atılır, təkrarlar birləşir. */
export function parseCodes(text: string): string[] {
  return [...new Set(text.split(/[\n,;]+/).map((c) => c.trim()).filter(Boolean))];
}
