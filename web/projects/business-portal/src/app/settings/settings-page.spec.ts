import type { BusinessDto } from '@qonaqet/api-client';
import { renderWithBusiness, typeInto } from '../business/render';
import { SettingsPage } from './settings-page';

const URL = '/api/v1/business/b1';
const dto = (over: Partial<BusinessDto> = {}): BusinessDto => ({
  id: 'b1',
  name: 'Çayxana',
  slug: 'cayxana',
  type: 'Cafe',
  address: 'Bakı',
  latitude: 40.4,
  longitude: 49.8,
  phone: '+994',
  email: 'b@mail.az',
  workingHours: [],
  acceptsPool: false,
  acceptsNetworkVouchers: true,
  voucherMinQepik: 500,
  voucherMaxQepik: 10000,
  status: 'Active',
  ownerUserId: 'u1',
  createdAt: '2026-11-01T08:00:00Z',
  isDeleted: false,
  isSandbox: false,
  ...over,
});

async function render() {
  const ctx = await renderWithBusiness(SettingsPage);
  (await vi.waitFor(() => ctx.http.expectOne(URL))).flush(dto());
  await ctx.stable();
  return ctx;
}

const submit = (root: HTMLElement) => root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));

describe('SettingsPage', () => {
  it('cari dəyərləri AZN ilə göstərir', async () => {
    const { root } = await render();
    const boxes = root.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
    expect([...boxes].map((b) => b.checked)).toEqual([false, true]);
    expect(root.querySelector<HTMLInputElement>('#voucher-min')!.value).toBe('5,00');
    expect(root.querySelector<HTMLInputElement>('#voucher-max')!.value).toBe('100,00');
  });

  it('hədləri və min ≤ max-ı yoxlayır; düzgün formanı qəpiklə göndərir', async () => {
    const { http, root, stable } = await render();
    typeInto(root, 'voucher-min', '0,5', true);
    await stable();
    expect(root.querySelector('#voucher-min-error')?.textContent).toContain('1 ilə 1000 AZN');

    typeInto(root, 'voucher-min', '200');
    submit(root);
    await stable();
    expect(root.querySelector('#voucher-min-error')?.textContent).toBe('Minimum maksimumdan böyük ola bilməz.');
    http.expectNone({ method: 'PATCH', url: `${URL}/settings` });

    typeInto(root, 'voucher-min', '10');
    const pool = root.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    pool.checked = true;
    pool.dispatchEvent(new Event('change'));
    submit(root);
    const req = http.expectOne({ method: 'PATCH', url: `${URL}/settings` });
    expect(req.request.body).toEqual({ acceptsPool: true, acceptsNetworkVouchers: true, voucherMinQepik: 1000, voucherMaxQepik: 10000 });
    req.flush(dto({ acceptsPool: true, voucherMinQepik: 1000 }));
    await stable();
    expect(root.querySelector('.notice')?.textContent).toBe('Parametrlər yadda saxlandı.');
    expect(root.querySelector<HTMLInputElement>('#voucher-min')!.value).toBe('10,00');
  });

  it('server xətasını göstərir', async () => {
    const { http, root, stable } = await render();
    submit(root);
    http.expectOne({ method: 'PATCH', url: `${URL}/settings` }).flush({ code: 'voucher_range_invalid' }, { status: 400, statusText: 'Bad Request' });
    await stable();
    expect(root.querySelector('[role="alert"]')?.textContent).toBe('Minimum məbləğ maksimumdan böyük ola bilməz.');
  });
});
