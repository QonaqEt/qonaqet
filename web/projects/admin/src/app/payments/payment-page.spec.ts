import { formatQepik } from '@qonaqet/util';
import { payment } from '../testing/fixtures';
import { buttonNamed, render, typeInto } from '../testing/render';
import { PaymentPage } from './payment-page';

async function open() {
  const ctx = await render(PaymentPage, { id: 'pay1' });
  ctx.http.expectOne('/api/v1/admin/payments/pay1').flush(payment({ refundedQepik: 500, status: 'PartiallyRefunded' }));
  await ctx.stable();
  return ctx;
}

describe('PaymentPage', () => {
  it('qismən refund: həddən çox məbləğ rədd edilir, təsdiqdən sonra Idempotency-Key ilə göndərilir, xətada açar saxlanılır', async () => {
    const { http, root, stable } = await open();
    typeInto(root, 'refund-amount', '20');
    typeInto(root, 'refund-reason', 'Müştəri şikayəti');
    await stable();
    buttonNamed(root, 'Refund et').click();
    await stable();
    expect(root.querySelector('#refund-amount-error')?.textContent).toContain(formatQepik(1500));

    typeInto(root, 'refund-amount', '5');
    await stable();
    buttonNamed(root, 'Refund et').click();
    await stable();
    buttonNamed(document.querySelector('[role="alertdialog"]')!, `${formatQepik(500)} refund et`).click();
    await stable();
    const first = http.expectOne({ method: 'POST', url: '/api/v1/admin/payments/pay1/refunds' });
    expect(first.request.body).toEqual({ amountQepik: 500, reason: 'Müştəri şikayəti' });
    const key = first.request.headers.get('Idempotency-Key');
    expect(key).toBeTruthy();
    first.flush({ code: 'payment_gateway_unavailable' }, { status: 502, statusText: 'Bad Gateway' });
    await stable();
    expect(root.querySelector('form .error')?.textContent).toContain('Ödəniş sistemi');

    buttonNamed(root, 'Refund et').click();
    await stable();
    buttonNamed(document.querySelector('[role="alertdialog"]')!, `${formatQepik(500)} refund et`).click();
    await stable();
    const retry = http.expectOne({ method: 'POST', url: '/api/v1/admin/payments/pay1/refunds' });
    expect(retry.request.headers.get('Idempotency-Key')).toBe(key);
    retry.flush({ refundId: 'rf1' });
    await stable();
    http.expectOne('/api/v1/admin/payments/pay1').flush(payment({ refundedQepik: 1000, status: 'PartiallyRefunded' }));
    await stable();
    expect(root.querySelector('.notice')?.textContent).toBe('Refund göndərildi.');
  });

  it('ödənilməmiş ödənişdə refund forması yoxdur', async () => {
    const { http, root, stable } = await render(PaymentPage, { id: 'pay1' });
    http.expectOne('/api/v1/admin/payments/pay1').flush(payment({ status: 'Pending', paidAt: null }));
    await stable();
    expect(root.querySelector('#refund-amount')).toBeNull();
  });
});
