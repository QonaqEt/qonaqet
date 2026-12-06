import { formatQepik } from '@qonaqet/util';
import { CorporateReportFiles } from '../shared/corporate-report-files';
import { corporateOrder } from '../testing/fixtures';
import { buttonNamed, render } from '../testing/render';
import { OrderPage } from './order-page';

const order = (over: Parameters<typeof corporateOrder>[0] = {}) => corporateOrder({ paymentMethod: null, ...over }).order;

async function open(over: Parameters<typeof corporateOrder>[0]) {
  const ctx = await render(OrderPage, { id: 'o1' });
  ctx.http.expectOne('/api/v1/corporate/orders/o1').flush(order(over));
  await ctx.stable();
  return ctx;
}

function chooseFile(root: HTMLElement, content: string) {
  const input = root.querySelector<HTMLInputElement>('#recipients-file')!;
  const file = new File([content], 'alicilar.csv', { type: 'text/csv' });
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  input.dispatchEvent(new Event('change'));
}

describe('OrderPage', () => {
  it('CSV: səhvlər sətir-sətir göstərilir; düzgün fayldan sonra ödəniş addımı', async () => {
    const { http, root, stable } = await open({ status: 'Draft', recipientCount: 0, totalQepik: 0 });
    expect(root.querySelector('[aria-current="step"]')?.textContent).toContain('Alıcılar');
    expect(root.querySelector('#payment-title')).toBeNull();

    chooseFile(root, 'name,email\nLeyla,yanlis');
    const bad = http.expectOne({ method: 'POST', url: '/api/v1/corporate/orders/o1/recipients' });
    expect(bad.request.body instanceof FormData).toBe(true);
    bad.flush({ accepted: false, recipientCount: 0, totalQepik: 0, errors: [{ line: 2, code: 'email_invalid', message: 'Email düzgün deyil.' }] });
    await stable();
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('1 səhv');
    expect(root.querySelector('tbody')?.textContent).toContain('Email düzgün deyil.');

    chooseFile(root, 'name,email\nLeyla,leyla@example.az');
    http.expectOne('/api/v1/corporate/orders/o1/recipients').flush({ accepted: true, recipientCount: 1, totalQepik: 2000, errors: [] });
    await stable();
    http.expectOne('/api/v1/corporate/orders/o1').flush(order({ status: 'Draft', recipientCount: 1, totalQepik: 2000 }));
    await stable();
    expect(root.querySelector('[aria-current="step"]')?.textContent).toContain('Ödəniş');
    expect(root.textContent).toContain('Qəbul edildi: 1 alıcı');
  });

  it('kartla ödəniş: təsdiq, Idempotency-Key, təkrarda eyni açar, sonra ödəniş linki', async () => {
    const { http, root, stable } = await open({ status: 'Draft', expiryAction: 'RefundToPayer' });
    expect(root.querySelector<HTMLInputElement>('input[value="BankTransfer"]')?.disabled).toBe(true);
    const pay = () => buttonNamed(root, `Ödənişə keç: ${formatQepik(200000)}`).click();
    pay();
    await stable();
    buttonNamed(document.querySelector('[role="alertdialog"]')!, `${formatQepik(200000)} ödə`).click();
    await stable();
    const first = http.expectOne({ method: 'POST', url: '/api/v1/corporate/orders/o1/pay' });
    expect(first.request.body).toEqual({ method: 'Card' });
    const key = first.request.headers.get('Idempotency-Key');
    first.flush(null, { status: 0, statusText: 'Unknown Error' });
    await stable();
    expect(root.querySelector('.error')?.textContent).toContain('Serverə qoşulmaq olmadı');

    pay();
    await stable();
    buttonNamed(document.querySelector('[role="alertdialog"]')!, `${formatQepik(200000)} ödə`).click();
    await stable();
    const retry = http.expectOne('/api/v1/corporate/orders/o1/pay');
    expect(retry.request.headers.get('Idempotency-Key')).toBe(key);
    retry.flush({ orderId: 'o1', method: 'Card', amountQepik: 200000, paymentId: 'p1', paymentUrl: 'https://pay.example/o1' });
    await stable();
    http.expectOne('/api/v1/corporate/orders/o1').flush(order({ status: 'AwaitingPayment', paymentMethod: 'Card', paymentId: 'p1', expiryAction: 'RefundToPayer' }));
    await stable();
    const link = [...root.querySelectorAll('a')].find((a) => a.textContent?.includes('Ödəniş səhifəsini aç'));
    expect(link?.getAttribute('href')).toBe('https://pay.example/o1');
  });

  it('bank köçürməsi gözlənilir: təyinat və məbləğ; ləğv təsdiqlə', async () => {
    const { http, root, stable } = await open({ id: 'o1', status: 'AwaitingPayment', paymentMethod: 'BankTransfer' });
    expect(root.textContent).toContain('QONAQET-O1');
    buttonNamed(root, 'Sifarişi ləğv et').click();
    await stable();
    buttonNamed(document.querySelector('[role="alertdialog"]')!, 'Sifarişi ləğv et').click();
    await stable();
    http.expectOne({ method: 'POST', url: '/api/v1/corporate/orders/o1/cancel' }).flush(order({ status: 'Cancelled' }));
    await stable();
    expect(root.textContent).toContain('Bu sifariş ləğv edilib.');
  });

  it('tərəqqi və hesabat: alıcı üzrə yalnız email + bəli/xeyr; PDF hazır olana qədər gözlənilir', async () => {
    CorporateReportFiles.pollMs = 0;
    const ctx = await render(OrderPage, { id: 'o1' });
    ctx.http.expectOne('/api/v1/corporate/orders/o1').flush(order({ status: 'Sending', sentCount: 40, paymentMethod: 'Card' }));
    await ctx.stable();
    ctx.http.expectOne('/api/v1/corporate/orders/o1/report').flush({
      orderId: 'o1', status: 'Sending', recipientCount: 100, giftsCreated: 40, delivered: 30, opened: 20, redeemed: 5,
      totalQepik: 200000, redeemedValueQepik: 10000, unusedValueQepik: 190000,
      recipients: [{ email: 'leyla@example.az', redeemed: true }, { email: 'rauf@example.az', redeemed: false }],
    });
    await ctx.stable();
    const { http, root, stable } = ctx;
    expect(root.querySelector('progress')?.getAttribute('value')).toBe('40');
    expect(root.textContent).toContain('40 / 100 (40%)');
    const rows = [...root.querySelectorAll('tbody tr')].map((r) => r.textContent!.replace(/\s+/g, ' ').trim());
    expect(rows).toEqual(['leyla@example.azBəli', 'rauf@example.azXeyr']);

    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    buttonNamed(root, 'PDF endir').click();
    await stable();
    http.expectOne({ method: 'POST', url: '/api/v1/corporate/orders/o1/report.pdf' })
      .flush({ id: 'r1', subject: 'GiftOrder', subjectId: 'o1', status: 'Pending', createdAt: '2026-12-06T10:00:00Z' });
    await stable();
    await stable();
    http.expectOne('/api/v1/corporate/reports/r1').flush({ id: 'r1', subject: 'GiftOrder', subjectId: 'o1', status: 'Ready', createdAt: '2026-12-06T10:00:00Z' });
    await stable();
    http.expectOne('/api/v1/corporate/reports/r1/file').flush(new Blob(['%PDF']));
    await stable();
    expect(click).toHaveBeenCalled();
    expect(root.textContent).not.toContain('PDF hazırlanır');
    click.mockRestore();
    CorporateReportFiles.pollMs = 2000;
  });
});
