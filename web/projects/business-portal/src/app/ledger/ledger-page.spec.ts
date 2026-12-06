import { buttonNamed, renderWithBusiness } from '../business/render';
import { LedgerPage } from './ledger-page';

const LEDGER = '/api/v1/business/b1/ledger';
const PAYOUTS = '/api/v1/business/b1/payouts';
const entry = (id: string, type: string, amountQepik: number) => ({ id, type, amountQepik, refType: 'GiftRedemption', refId: 'r1', createdAt: '2026-12-05T10:00:00Z' });

describe('LedgerPage', () => {
  it('balansı, yazıları (mənfi işarə ilə) və ödənişləri göstərir, səhifələyir', async () => {
    const { http, root, stable } = await renderWithBusiness(LedgerPage);
    const ledger = await vi.waitFor(() => http.expectOne((r) => r.url === LEDGER));
    expect(ledger.request.params.get('page')).toBe('1');
    expect(ledger.request.params.get('pageSize')).toBe('20');
    ledger.flush({ balanceQepik: 9300, items: [entry('e1', 'RedemptionCredit', 10000), entry('e2', 'Commission', -700)], total: 25 });
    http.expectOne((r) => r.url === PAYOUTS).flush({ items: [{ id: 'p1', businessId: 'b1', amountQepik: 5000, bankReference: 'TRX-1', createdAt: '2026-12-01T08:00:00Z' }], total: 1 });
    await stable();

    expect(root.querySelector('qn-stat')?.textContent).toContain('93,00 ₼');
    const rows = [...root.querySelectorAll('section:first-of-type tbody tr')].map((r) => r.textContent);
    expect(rows[0]).toContain('Təhvil gəliri');
    expect(rows[1]).toContain('Komissiya');
    expect(rows[1]).toContain('−7,00 ₼');
    expect(root.textContent).toContain('TRX-1');
    expect(root.textContent).toContain('Səhifə 1 / 2');

    buttonNamed(root, 'Növbəti').click();
    const next = http.expectOne((r) => r.url === LEDGER);
    expect(next.request.params.get('page')).toBe('2');
  });

  it('boş və xəta vəziyyətləri; xətada yenidən cəhd', async () => {
    const { http, root, stable } = await renderWithBusiness(LedgerPage);
    (await vi.waitFor(() => http.expectOne((r) => r.url === LEDGER))).flush({ code: 'forbidden' }, { status: 403, statusText: 'Forbidden' });
    http.expectOne((r) => r.url === PAYOUTS).flush({ items: [], total: 0 });
    await stable();
    expect(root.textContent).toContain('Bu əməliyyata icazəniz yoxdur.');
    expect(root.textContent).toContain('Hələ ödəniş olmayıb.');
    buttonNamed(root, 'Yenidən cəhd et').click();
    http.expectOne((r) => r.url === LEDGER).flush({ balanceQepik: 0, items: [], total: 0 });
    await stable();
    expect(root.textContent).toContain('Hələ yazı yoxdur.');
  });
});
