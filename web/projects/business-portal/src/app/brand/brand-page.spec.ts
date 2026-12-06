import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideApiBaseUrl, type CouponDto } from '@qonaqet/api-client';
import { typeInto } from '../business/render';
import { BrandPage } from './brand-page';

const BASE = '/api/v1/brand/coupons';
const coupon = (over: Partial<CouponDto> = {}): CouponDto => ({
  id: 'k1',
  brandId: 'br1',
  title: 'Kino −20%',
  eligibleCategoryIds: [],
  codeType: 'Unique',
  perUserLimit: 1,
  validFrom: '2026-01-01T00:00:00Z',
  validUntil: '2099-01-01T00:00:00Z',
  isActive: true,
  codes: { total: 100, assigned: 40, used: 10 },
  ...over,
});

async function render(coupons: CouponDto[]) {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideApiBaseUrl('')] });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(BrandPage);
  const root = fixture.nativeElement as HTMLElement;
  const stable = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  };
  http.expectOne(BASE).flush(coupons);
  await stable();
  return { http, root, stable };
}

const submit = (root: HTMLElement) => root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));

describe('BrandPage', () => {
  it('kupon statistikasını göstərir, kod sahəsi fokusdadır', async () => {
    const { root } = await render([coupon(), coupon({ id: 'k2', title: 'Ortaq', codeType: 'Shared', codes: null, isActive: false })]);
    const rows = [...root.querySelectorAll('tbody tr')].map((r) => r.textContent);
    expect(rows[0]).toContain('Unikal kodlar');
    expect(rows[0]).toContain('100');
    expect(rows[0]).toContain('Aktiv');
    expect(rows[1]).toContain('Ortaq kod');
    expect(rows[1]).toContain('Aktiv deyil');
    expect(document.activeElement?.id).toBe('coupon-code');
  });

  it('kodu yoxlayır: uğurda nəticə və istifadə sayı artır, xətada səbəb', async () => {
    const { http, root, stable } = await render([coupon()]);
    submit(root);
    await stable();
    expect(root.querySelector('#coupon-code-error')?.textContent).toContain('kodunu yazın');
    http.expectNone({ method: 'POST', url: `${BASE}/validate` });

    typeInto(root, 'coupon-code', ' kino-abc ');
    submit(root);
    const req = http.expectOne({ method: 'POST', url: `${BASE}/validate` });
    expect(req.request.body).toEqual({ code: 'KINO-ABC' });
    req.flush({ couponId: 'k1', title: 'Kino −20%', codeType: 'Unique', code: 'KINO-ABC', validatedAt: '2026-12-06T10:00:00Z' });
    await stable();
    expect(root.querySelector('.result.ok')?.textContent).toContain('Kod etibarlıdır');
    expect(root.querySelector('tbody tr')?.textContent).toContain('11');
    expect(root.querySelector<HTMLInputElement>('#coupon-code')!.value).toBe('');

    typeInto(root, 'coupon-code', 'KINO-ABC');
    submit(root);
    http.expectOne({ method: 'POST', url: `${BASE}/validate` }).flush({ code: 'already_redeemed' }, { status: 409, statusText: 'Conflict' });
    await stable();
    expect(root.querySelector('.result.bad')?.textContent).toContain('Bu kod artıq istifadə olunub.');
  });
});
