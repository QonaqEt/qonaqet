import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideApiBaseUrl } from '@qonaqet/api-client';
import { business } from '../business/testing';
import { RedeemPage } from './redeem-page';
import { day, itemsGiftPreview, redemptionItem, voucherPreview } from './testing';

const BASE = '/api/v1/business/b1';

async function render(businesses = [business('b1', 'Çayxana')]) {
  localStorage.clear();
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideApiBaseUrl('')] });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(RedeemPage);
  http.expectOne('/api/v1/business/mine').flush({ businesses, applications: [] });
  const root = fixture.nativeElement as HTMLElement;
  const stable = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  };
  await stable();
  return { fixture, http, root, stable };
}

const button = (root: HTMLElement, name: string) =>
  [...root.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(name)) as HTMLButtonElement;

async function submitCode(root: HTMLElement, code: string, stable: () => Promise<void>) {
  const input = root.querySelector<HTMLInputElement>('#redeem-code')!;
  input.value = code;
  root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
  await stable();
}

describe('RedeemPage', () => {
  it('kod sahəsi görünür və fokusdadır; kamera dəstəklənmirsə əl ilə giriş təklif olunur', async () => {
    const { root, http, stable } = await render();
    http.expectOne(`${BASE}/redemptions`).flush(day([]));
    await stable();

    expect(root.querySelector('h1')?.textContent).toBe('Kod yoxla / Təhvil ver');
    expect(root.querySelector('label[for="redeem-code"]')?.textContent).toBe('Kod');
    expect(document.activeElement?.id).toBe('redeem-code');
    expect(root.textContent).toContain('Bu brauzer kamera ilə skan etməyi dəstəkləmir');
    expect(root.textContent).toContain('Bu gün hələ təhvil yoxdur.');
  });

  it('məhsul hədiyyəsi: miqdarı seçib təhvil verir və qəbzi göstərir', async () => {
    const { root, http, stable } = await render();
    http.expectOne(`${BASE}/redemptions`).flush(day([]));

    await submitCode(root, 'QN-7Q2K', stable);
    http.expectOne(`${BASE}/redeem/preview`).flush(itemsGiftPreview());
    await stable();

    const tea = root.querySelector<HTMLInputElement>('#qty-i-tea')!;
    expect(tea.value).toBe('2');
    expect(document.activeElement).toBe(tea);
    expect(root.textContent).toContain('Qalıb: 1');
    tea.value = '1';
    tea.dispatchEvent(new Event('input'));
    const cake = root.querySelector<HTMLInputElement>('#qty-i-cake')!;
    cake.value = '0';
    cake.dispatchEvent(new Event('input'));
    await stable();
    expect(button(root, 'Təhvil ver').textContent).toContain('3,00\u00a0₼');

    button(root, 'Təhvil ver').click();
    const redeem = http.expectOne(`${BASE}/redeem`);
    expect(redeem.request.body).toEqual({ code: 'QN-7Q2K', lines: [{ catalogItemId: 'i-tea', qty: 1 }], amountQepik: null });
    redeem.flush({ ...itemsGiftPreview(), redemptionId: 'r-9', redeemedAt: '2026-12-06T10:05:00Z', gift: { ...itemsGiftPreview().gift!, redeemedNowQepik: 300 } });
    await stable();
    http.expectOne(`${BASE}/redemptions`).flush(day([redemptionItem({ id: 'r-9' })]));
    await stable();

    const receipt = root.querySelector('.receipt')!;
    expect(receipt.classList).toContain('qn-print-area');
    expect(receipt.textContent).toContain('Təhvil verildi');
    expect(receipt.textContent).toContain('3,00\u00a0₼');
    expect(receipt.textContent).toContain('06.12.2026 14:05');
    expect(button(root, 'Çap et')).toBeTruthy();

    button(root, 'Yeni kod').click();
    await stable();
    expect(root.querySelector('.receipt')).toBeNull();
    expect(document.activeElement?.id).toBe('redeem-code');
  });

  it('vauçer: məbləği AZN ilə yazır, qalıqdan çox olanda xəta, düzgün məbləği qəpiklə göndərir', async () => {
    const { root, http, stable } = await render();
    http.expectOne(`${BASE}/redemptions`).flush(day([]));
    await submitCode(root, 'V1', stable);
    http.expectOne(`${BASE}/redeem/preview`).flush(voucherPreview());
    await stable();

    const amount = root.querySelector<HTMLInputElement>('#redeem-amount')!;
    amount.value = '60';
    amount.dispatchEvent(new Event('input'));
    button(root, 'Təhvil ver').click();
    await stable();
    expect(root.querySelector('#redeem-selection-error')?.textContent).toContain('qalıqdan (50,00\u00a0₼) çox ola bilməz');
    http.expectNone(`${BASE}/redeem`);

    amount.value = '12,5';
    amount.dispatchEvent(new Event('input'));
    button(root, 'Təhvil ver').click();
    expect(http.expectOne(`${BASE}/redeem`).request.body).toEqual({ code: 'V1', lines: null, amountQepik: 1250 });
  });

  it('işçi alıcı/göndərən məlumatını görmür; təhvil verilə bilməyən kodda səbəb göstərilir', async () => {
    const { root, http, stable } = await render();
    http.expectOne(`${BASE}/redemptions`).flush(day([]));
    await submitCode(root, 'OLD', stable);
    http.expectOne(`${BASE}/redeem/preview`).flush({ ...itemsGiftPreview(), canRedeem: false, status: 'Expired' });
    await stable();
    expect(root.textContent).toContain('Bu kod təhvil verilə bilməz: Vaxtı bitib.');
    expect(button(root, 'Təhvil ver')).toBeUndefined();
  });

  it('öz təzə təhvilini təsdiqlə geri alır', async () => {
    const { root, http, stable } = await render();
    http.expectOne(`${BASE}/redemptions`).flush(day([redemptionItem({ id: 'r-1' }), redemptionItem({ id: 'r-2', byMe: false })]));
    await stable();
    expect([...root.querySelectorAll('tbody button')].length).toBe(1);

    button(root, 'Geri al').click();
    await stable();
    const dialog = document.querySelector('[role="alertdialog"]')!;
    expect(dialog.textContent).toContain('Təhvili geri al?');
    [...dialog.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Geri al')!.click();
    await stable();

    http.expectOne({ method: 'POST', url: `${BASE}/redemptions/r-1/reverse` }).flush({ redemptionId: 'r-1', reversalId: 'r-6', redemption: itemsGiftPreview() });
    await stable();
    http.expectOne(`${BASE}/redemptions`).flush(
      day([redemptionItem({ id: 'r-6', isReversal: true, valueQepik: -600, reversesId: 'r-1' }), redemptionItem({ id: 'r-1' })]),
    );
    await stable();
    expect(root.querySelector('.notice')?.textContent).toBe('Geri alındı: 2 × Çay');
    expect(root.querySelectorAll('tbody button').length).toBe(0);
    expect(root.textContent).toContain('Geri alma: 2 × Çay');
  });

  it('aktiv biznes yoxdursa izah edir', async () => {
    const { root } = await render([]);
    expect(root.textContent).toContain('Hesabınıza bağlı aktiv biznes yoxdur.');
    expect(root.querySelector('#redeem-code')).toBeNull();
  });
});
