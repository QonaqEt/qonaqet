import { emptyCoupon, parseCodes, toCouponDraft, toCreateRequest, validateCoupon } from './coupon-form';

describe('coupon form', () => {
  it('son gün daxil göstərilir, serverə ertəsi günün başlanğıcı (eksklüziv) gedir', () => {
    const draft = { ...emptyCoupon('2026-12-01'), title: 'Kofe -20%', validUntil: '2026-12-31' };
    const body = toCreateRequest('br1', draft);
    expect(body.validFrom).toBe('2026-11-30T20:00:00.000Z');
    expect(body.validUntil).toBe('2026-12-31T20:00:00.000Z');
    expect(body.sharedCode).toBeNull();
    const back = toCouponDraft({ id: 'c1', ...body } as never);
    expect(back.validUntil).toBe('2026-12-31');
  });

  it('doğrulama: ortaq kod, limit və tarix sırası', () => {
    const base = { ...emptyCoupon('2026-12-01'), title: 'X' };
    expect(validateCoupon(base)).toEqual({});
    expect(validateCoupon({ ...base, codeType: 'Shared' }).sharedCode).toBeTruthy();
    expect(validateCoupon({ ...base, perUserLimit: '101' }).perUserLimit).toBeTruthy();
    expect(validateCoupon({ ...base, validUntil: '2026-11-30' }).validUntil).toBeTruthy();
  });

  it('kodlar sətir/vergüllə ayrılır, təkrarlar birləşir', () => {
    expect(parseCodes(' A1 \nB2, A1;\n\nC3')).toEqual(['A1', 'B2', 'C3']);
  });
});
