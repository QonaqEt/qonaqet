import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideApiBaseUrl } from '@qonaqet/api-client';
import { business } from '../business/testing';
import { BusinessContext } from '../business/business-context';
import { REVERSE_WINDOW_MS, RedeemStore } from './redeem.store';
import { claimPreview, day, itemsGiftPreview, redemptionItem } from './testing';

const BASE = '/api/v1/business/b1';

async function setup() {
  localStorage.clear();
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), provideApiBaseUrl(''), RedeemStore],
  });
  const http = TestBed.inject(HttpTestingController);
  const loading = TestBed.inject(BusinessContext).load();
  http.expectOne('/api/v1/business/mine').flush({ businesses: [business('b1', 'Çayxana')], applications: [] });
  await loading;
  return { store: TestBed.inject(RedeemStore), http };
}

describe('RedeemStore', () => {
  it('kod → önizləmə → seçimlə təhvil → qəbz, sonra bugünkü siyahı yenilənir', async () => {
    const { store, http } = await setup();

    const checking = store.check('  ab12cd ');
    const preview = http.expectOne(`${BASE}/redeem/preview`);
    expect(preview.request.body).toEqual({ code: 'ab12cd' });
    expect(store.phase()).toBe('checking');
    preview.flush(itemsGiftPreview());
    await checking;
    expect(store.phase()).toBe('preview');

    const redeeming = store.redeem({ lines: [{ catalogItemId: 'i-tea', qty: 1 }] });
    const redeem = http.expectOne(`${BASE}/redeem`);
    expect(redeem.request.body).toEqual({ code: 'ab12cd', lines: [{ catalogItemId: 'i-tea', qty: 1 }], amountQepik: null });
    redeem.flush({ ...itemsGiftPreview(), redemptionId: 'r-9', gift: { ...itemsGiftPreview().gift!, redeemedNowQepik: 300 } });
    await redeeming;

    expect(store.phase()).toBe('done');
    expect(store.receipt()?.redemptionId).toBe('r-9');
    expect(store.preview()).toBeNull();
    http.expectOne(`${BASE}/redemptions`).flush(day([redemptionItem({ id: 'r-9' })]));
    http.verify();
  });

  it('tanınmayan kod Azərbaycanca xəta verir və kod mərhələsində qalır', async () => {
    const { store, http } = await setup();
    const checking = store.check('XXXX');
    http.expectOne(`${BASE}/redeem/preview`).flush({ code: 'code_not_found' }, { status: 404, statusText: 'Not Found' });
    await checking;
    expect(store.phase()).toBe('enter');
    expect(store.error()).toBe('Kod tapılmadı. Kodu yoxlayıb yenidən yazın.');
  });

  it('təhvil xətasında önizləmə qalır (məs. hədiyyə dəyişib)', async () => {
    const { store, http } = await setup();
    const checking = store.check('C1');
    http.expectOne(`${BASE}/redeem/preview`).flush(claimPreview());
    await checking;
    const redeeming = store.redeem();
    http.expectOne(`${BASE}/redeem`).flush({ code: 'already_redeemed' }, { status: 409, statusText: 'Conflict' });
    await redeeming;
    expect(store.phase()).toBe('preview');
    expect(store.error()).toBe('Bu kod artıq istifadə olunub.');
  });

  it('geri alma yalnız öz, geri alınmamış və 15 dəqiqədən təzə təhvildə', async () => {
    const { store, http } = await setup();
    const now = Date.now();
    const fresh = redemptionItem({ id: 'r-1', at: new Date(now - 60_000).toISOString() });
    const old = redemptionItem({ id: 'r-2', at: new Date(now - REVERSE_WINDOW_MS - 1).toISOString() });
    const others = redemptionItem({ id: 'r-3', byMe: false });
    const reversed = redemptionItem({ id: 'r-4' });
    const reversal = redemptionItem({ id: 'r-5', isReversal: true, valueQepik: -600, reversesId: 'r-4' });

    const loading = store.loadRecent();
    http.expectOne(`${BASE}/redemptions`).flush(day([fresh, old, others, reversed, reversal]));
    await loading;

    expect([fresh, old, others, reversed, reversal].map((i) => store.canReverse(i, now))).toEqual([true, false, false, false, false]);
  });

  it('geri alır, bildiriş göstərir və siyahını yeniləyir; müddət bitibsə xəta mətni', async () => {
    const { store, http } = await setup();
    const item = redemptionItem({ id: 'r-1' });

    const ok = store.reverse(item);
    http.expectOne({ method: 'POST', url: `${BASE}/redemptions/r-1/reverse` }).flush({ redemptionId: 'r-1', reversalId: 'r-6', redemption: claimPreview() });
    await vi.waitFor(() => http.expectOne(`${BASE}/redemptions`).flush(day([])));
    await expect(ok).resolves.toBe(true);
    expect(store.notice()).toBe('Geri alındı: 2 × Çay');

    const late = store.reverse(item);
    http.expectOne(`${BASE}/redemptions/r-1/reverse`).flush({ code: 'reverse_window_passed' }, { status: 409, statusText: 'Conflict' });
    await vi.waitFor(() => http.expectOne(`${BASE}/redemptions`).flush(day([])));
    await expect(late).resolves.toBe(false);
    expect(store.notice()).toBe('Geri alma müddəti (15 dəqiqə) bitib.');
    expect(store.reversing()).toBeNull();
  });
});
