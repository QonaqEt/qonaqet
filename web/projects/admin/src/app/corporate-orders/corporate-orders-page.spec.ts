import { answerPrompt, buttonNamed, render, typeInto } from '../testing/render';
import { corporateOrder } from '../testing/fixtures';
import { CorporateOrdersPage } from './corporate-orders-page';

const BASE = '/api/v1/admin/corporate-orders';

describe('CorporateOrdersPage', () => {
  it('bank köçürməsini gözləyənləri göstərir və referansla təsdiqləyir', async () => {
    const { http, root, stable } = await render(CorporateOrdersPage);
    http.expectOne(`${BASE}?status=AwaitingPayment&page=1&pageSize=50`).flush({ items: [corporateOrder()], total: 1 });
    await stable();
    const row = root.querySelector('tbody tr')!.textContent!;
    expect(row).toContain('Kapital');
    expect(row).toContain('Şəbəkə vauçeri');
    expect(row).toContain('Bank köçürməsi');

    buttonNamed(root, 'Köçürməni təsdiqlə').click();
    await answerPrompt(stable, ' KAPITAL-42 ', 'Ödənişi təsdiqlə');
    const req = http.expectOne({ method: 'POST', url: `${BASE}/o1/confirm-bank-transfer` });
    expect(req.request.body).toEqual({ bankReference: 'KAPITAL-42' });
    req.flush({ ...corporateOrder().order, status: 'Paid', bankReference: 'KAPITAL-42', paidAt: '2026-12-06T10:00:00Z' });
    await stable();
    expect(root.querySelector('.notice')?.textContent).toContain('Ödəniş təsdiqləndi: Kapital');
    expect(buttonNamed(root, 'Köçürməni təsdiqlə')).toBeUndefined();
    expect(root.querySelector('tbody tr')!.textContent).toContain('Ref: KAPITAL-42');
  });

  it('kartla ödənişdə təsdiq düyməsi yoxdur; təkrar təsdiq xətası göstərilir', async () => {
    const { http, root, stable } = await render(CorporateOrdersPage);
    http.expectOne(`${BASE}?status=AwaitingPayment&page=1&pageSize=50`).flush({ items: [corporateOrder({ paymentMethod: 'Card' })], total: 1 });
    await stable();
    expect(buttonNamed(root, 'Köçürməni təsdiqlə')).toBeUndefined();

    typeInto(root, 'order-status', '');
    http.expectOne(`${BASE}?page=1&pageSize=50`).flush({ items: [corporateOrder()], total: 1 });
    await stable();
    buttonNamed(root, 'Köçürməni təsdiqlə').click();
    await answerPrompt(stable, 'R-1', 'Ödənişi təsdiqlə');
    http.expectOne({ method: 'POST', url: `${BASE}/o1/confirm-bank-transfer` })
      .flush({ code: 'corporate_order_not_awaiting_bank_transfer' }, { status: 409, statusText: 'Conflict' });
    await stable();
    expect(root.querySelector('.error')?.textContent).toContain('bank köçürməsi gözləmir');
  });
});
