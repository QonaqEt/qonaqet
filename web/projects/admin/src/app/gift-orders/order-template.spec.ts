import type { CatalogItemDto, PublicBusinessDto } from '@qonaqet/api-client';
import { bankTransferReference, emptyTemplate, toCreateRequest, unitPriceQepik, validateTemplate } from './order-template';

const business = { id: 'b1', name: 'Nar Kafe', voucherMinQepik: 500, voucherMaxQepik: 5000 } as PublicBusinessDto;
const catalog = [
  { id: 'i1', title: 'Latte', priceQepik: 450, isActive: true, isGiftable: true },
  { id: 'i2', title: 'Paxlava', priceQepik: 300, isActive: true, isGiftable: true },
] as CatalogItemDto[];

describe('order template', () => {
  it('şəbəkə vauçeri 2–200 AZN; biznes vauçeri biznesin aralığı', () => {
    const t = { ...emptyTemplate('2026-12-06'), amount: '1,50' };
    expect(validateTemplate(t, null, [], '2026-12-06').amount).toBeTruthy();
    expect(validateTemplate({ ...t, amount: '20' }, null, [], '2026-12-06')).toEqual({});
    const b = { ...t, scope: 'Business' as const, businessId: 'b1', amount: '60' };
    expect(validateTemplate(b, business, [], '2026-12-06').amount).toContain('50,00');
    expect(validateTemplate({ ...b, businessId: '' }, null, [], '2026-12-06').businessId).toBeTruthy();
  });

  it('məhsullar: cəmi 1–10 vahid, qiymət server kimi cəmlənir, sorğuda yalnız seçilənlər', () => {
    const t = { ...emptyTemplate('2026-12-06'), kind: 'Items' as const, scope: 'Business' as const, businessId: 'b1' };
    expect(validateTemplate(t, business, catalog, '2026-12-06').items).toBeTruthy();
    const picked = { ...t, quantities: { i1: 2, i2: 0 } };
    expect(validateTemplate(picked, business, catalog, '2026-12-06')).toEqual({});
    expect(validateTemplate({ ...t, quantities: { i1: 6, i2: 5 } }, business, catalog, '2026-12-06').items).toBeTruthy();
    expect(unitPriceQepik(picked, catalog)).toBe(900);
    expect(toCreateRequest(picked, catalog)).toEqual({
      kind: 'Items', scope: 'Business', businessId: 'b1', items: [{ catalogItemId: 'i1', qty: 2 }], amountQepik: null,
      message: null, deliverAt: null, expiryAction: 'DonateToPool',
    });
  });

  it('planlaşdırılmış çatdırılma Bakı vaxtı ilə, ən çox 90 gün', () => {
    const t = { ...emptyTemplate('2026-12-06'), amount: '10', deliverLater: true, deliverDate: '2026-12-31', deliverTime: '09:30' };
    expect(toCreateRequest(t, []).deliverAt).toBe('2026-12-31T05:30:00.000Z');
    expect(validateTemplate({ ...t, deliverDate: '2027-03-07' }, null, [], '2026-12-06').deliverDate).toBeTruthy();
    expect(validateTemplate({ ...t, deliverDate: '2026-12-05' }, null, [], '2026-12-06').deliverDate).toBeTruthy();
  });

  it('bank köçürməsinin təyinatı backend ilə eynidir', () => {
    expect(bankTransferReference('0f1e2d3c-4b5a-6978-8796-a5b4c3d2e1f0')).toBe('QONAQET-0F1E2D3C4B5A');
  });
});
