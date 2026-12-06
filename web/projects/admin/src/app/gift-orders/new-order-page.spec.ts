import { Router } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { buttonNamed, render, typeInto } from '../testing/render';
import { corporateOrder } from '../testing/fixtures';
import { NewOrderPage } from './new-order-page';

const business = {
  id: 'b1', name: 'Nar Kafe', slug: 'nar-kafe', type: 'Cafe', address: 'Nizami 1', latitude: 40.4, longitude: 49.8, phone: '+994',
  workingHours: [], acceptsPool: true, acceptsNetworkVouchers: true, voucherMinQepik: 500, voucherMaxQepik: 5000, distanceMeters: null,
};

async function open() {
  const ctx = await render(NewOrderPage);
  ctx.http.expectOne('/api/v1/corporate/me').flush({ id: 'co1', name: 'Kapital', voen: '1234567890', brandColor: null, contactEmail: 'hr@kapital.az' });
  ctx.http.expectOne((r) => r.url === '/api/v1/businesses').flush({ items: [business], total: 1 });
  await ctx.stable();
  return ctx;
}

describe('NewOrderPage', () => {
  it('şəbəkə vauçeri: doğrulama, önizləmə və yaradıldıqdan sonra sifariş səhifəsinə keçid', async () => {
    const { http, root, stable } = await open();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    buttonNamed(root, 'Davam et: alıcılar').click();
    await stable();
    expect(root.querySelector('#order-amount-error')?.textContent).toContain('2,00');

    typeInto(root, 'order-amount', '25');
    typeInto(root, 'order-message', 'Yeni iliniz mübarək!');
    await stable();
    expect(root.querySelector('.preview')?.textContent).toContain('Kapital sizə hədiyyə göndərdi');
    expect(root.querySelector('.preview')?.textContent).toContain('25,00');
    buttonNamed(root, 'Davam et: alıcılar').click();
    await stable();
    const req = http.expectOne({ method: 'POST', url: '/api/v1/corporate/orders' });
    expect(req.request.body).toEqual({
      kind: 'Voucher', scope: 'Network', businessId: null, items: null, amountQepik: 2500, message: 'Yeni iliniz mübarək!',
      deliverAt: null, expiryAction: 'DonateToPool',
    });
    req.flush(corporateOrder({ id: 'o9', status: 'Draft', recipientCount: 0 }).order);
    await stable();
    expect(navigate).toHaveBeenCalledWith(['/gift-orders', 'o9']);
  });

  it('məhsul hədiyyəsi: biznes seçilir, yalnız hədiyyə edilə bilən aktiv məhsullar görünür', async () => {
    const { http, root, stable } = await open();
    root.querySelector<HTMLInputElement>('input[name="kind"][value="Items"]')!.dispatchEvent(new Event('change'));
    await stable();
    typeInto(root, 'order-business', 'b1');
    http.expectOne('/api/v1/businesses/b1').flush({
      business,
      catalog: [
        { id: 'i1', businessId: 'b1', title: 'Latte', priceQepik: 450, isActive: true, isGiftable: true },
        { id: 'i2', businessId: 'b1', title: 'Gizli', priceQepik: 100, isActive: true, isGiftable: false },
      ],
    });
    await stable();
    expect(root.textContent).toContain('Latte');
    expect(root.textContent).not.toContain('Gizli');
    typeInto(root, 'qty-i1', '2');
    await stable();
    expect(root.querySelector('.preview')?.textContent).toContain('9,00');
  });
});
