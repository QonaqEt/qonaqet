import { formatQepik } from '@qonaqet/util';
import { buttonNamed, render, typeInto } from '../testing/render';
import { pool } from '../testing/fixtures';
import { PoolsPage, validate } from './pools-page';

async function open() {
  const ctx = await render(PoolsPage);
  ctx.http.expectOne('/api/v1/admin/pools').flush([
    pool(),
    pool({ id: 'p2', campaignId: 'k1', campaignTitle: 'Novruz', campaignStatus: 'Ended', ledgerQepik: 7000, differenceQepik: 1000 }),
  ]);
  ctx.http.expectOne('/api/v1/admin/ledger/reconciliation').flush({
    ranAt: '2026-12-06T00:00:00Z', accountsChecked: 2,
    mismatches: [{ accountType: 'Pool', accountId: 'p2', operationalBalanceQepik: 8000, ledgerBalanceQepik: 7000, differenceQepik: 1000 }],
  });
  ctx.http.expectOne('/api/v1/admin/corporates').flush([{ id: 'co1', name: 'Kapital', voen: '1234567890', contactEmail: 'hr@kapital.az' }]);
  await ctx.stable();
  return ctx;
}

describe('PoolsPage', () => {
  it('balans, ledger fərqi və uzlaşdırma hesabatı görünür; bitmiş kampaniyaya depozit yoxdur', async () => {
    const { root } = await open();
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('1 hovuzda');
    const rows = root.querySelectorAll('tbody tr');
    expect(rows[1].textContent).toContain('Kampaniya: Novruz');
    expect(rows[1].textContent).toContain(formatQepik(1000));
    expect(rows[1].querySelector('button')).toBeNull();
    expect(root.textContent).toContain('2 hesab yoxlanıb');
  });

  it('əl ilə depozit: doğrulama, təsdiq, Idempotency-Key və təkrar cəhddə eyni açar', async () => {
    const { http, root, stable } = await open();
    buttonNamed(root, 'Depozit').click();
    await stable();
    buttonNamed(root, 'Depoziti yaz').click();
    await stable();
    expect(root.querySelector('#deposit-amount-error')?.textContent).toContain('AZN');
    expect(root.querySelector('#deposit-reference-error')?.textContent).toContain('referans');

    typeInto(root, 'deposit-amount', '1500,50');
    typeInto(root, 'deposit-reference', 'KAPITAL-7');
    typeInto(root, 'deposit-corporate', 'co1');
    root.querySelector<HTMLInputElement>('input[value="Named"]')!.dispatchEvent(new Event('change'));
    await stable();
    typeInto(root, 'deposit-name', 'Kapital');
    await stable();
    buttonNamed(root, 'Depoziti yaz').click();
    await stable();
    buttonNamed(document.querySelector('[role="alertdialog"]')!, `${formatQepik(150050)} depozit yaz`).click();
    await stable();
    const first = http.expectOne({ method: 'POST', url: '/api/v1/admin/pools/p1/deposits' });
    expect(first.request.body).toEqual({ amountQepik: 150050, bankReference: 'KAPITAL-7', corporateId: 'co1', donorDisplay: 'Named', donorName: 'Kapital' });
    const key = first.request.headers.get('Idempotency-Key');
    expect(key).toBeTruthy();
    first.flush(null, { status: 0, statusText: 'Unknown Error' });
    await stable();
    expect(root.querySelector('form .error')?.textContent).toContain('Serverə qoşulmaq olmadı');

    buttonNamed(root, 'Depoziti yaz').click();
    await stable();
    buttonNamed(document.querySelector('[role="alertdialog"]')!, `${formatQepik(150050)} depozit yaz`).click();
    await stable();
    const retry = http.expectOne({ method: 'POST', url: '/api/v1/admin/pools/p1/deposits' });
    expect(retry.request.headers.get('Idempotency-Key')).toBe(key);
    retry.flush({ donationId: 'd1', poolId: 'p1', amountQepik: 150050, bankReference: 'KAPITAL-7', createdAt: '2026-12-06T10:00:00Z' });
    await stable();
    http.expectOne('/api/v1/admin/pools').flush([pool({ balanceQepik: 160050, availableQepik: 158050, ledgerQepik: 8000, differenceQepik: 150050 })]);
    await stable();
    expect(root.querySelector('.notice')?.textContent).toBe('Depozit yazıldı: Tələbələr (əsas hovuz)');
    expect(root.querySelector('form')).toBeNull();
  });

  it('validate: məbləğ həddi və adlı göstərim', () => {
    expect(validate({ amount: '1000001', bankReference: 'R', corporateId: '', donorDisplay: 'Anonymous', donorName: '' }).amount).toContain('1 000 000');
    expect(validate({ amount: '10', bankReference: 'R', corporateId: '', donorDisplay: 'Named', donorName: ' ' }).donorName).toBeTruthy();
    expect(validate({ amount: '10', bankReference: 'R', corporateId: '', donorDisplay: 'Anonymous', donorName: '' })).toEqual({});
  });
});
