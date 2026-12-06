import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideApiBaseUrl, type CategoryDto, type OfferDto } from '@qonaqet/api-client';
import { business } from '../business/testing';
import { OffersPage } from './offers-page';

const BASE = '/api/v1/business/b1';
const category = (id: string, name: string, sortOrder: number, privacyLevel: CategoryDto['privacyLevel'] = 'Public') =>
  ({ id, code: id, name, sortOrder, privacyLevel, isActive: true, isDeleted: false }) as unknown as CategoryDto;
const offer = (over: Partial<OfferDto>): OfferDto => ({
  id: 'o1',
  businessId: 'b1',
  type: 'Suspended',
  title: 'Çay',
  categoryId: 'c-all',
  categoryLabel: 'Hamı',
  donorDisplay: 'Anonymous',
  isActive: true,
  dailyQuota: 0,
  availableToday: 0,
  totalQuantity: 5,
  remaining: 3,
  createdAt: '2026-12-06T08:00:00Z',
  ...over,
});

async function render(role: 'Owner' | 'Staff', offers: OfferDto[] = []) {
  localStorage.clear();
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideApiBaseUrl('')] });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(OffersPage);
  http.expectOne('/api/v1/business/mine').flush({ businesses: [{ ...business('b1', 'Çayxana'), role }], applications: [] });
  (await vi.waitFor(() => http.expectOne(`${BASE}/offers`))).flush(offers);
  http.expectOne(`${BASE}/catalog`).flush([{ id: 'i1', businessId: 'b1', title: 'Çay', priceQepik: 300, isActive: true, isGiftable: true }]);
  http.expectOne('/api/v1/categories').flush([category('c-vet', 'Qazi ailələri', 2, 'Sensitive'), category('c-all', 'Hamı', 0), category('c-st', 'Tələbələr', 1)]);
  const root = fixture.nativeElement as HTMLElement;
  const stable = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  };
  await stable();
  return { http, root, stable };
}

const button = (root: ParentNode, name: string | RegExp) =>
  [...root.querySelectorAll('button')].find((b) => (typeof name === 'string' ? b.textContent?.trim() === name : name.test(b.textContent ?? ''))) as HTMLButtonElement;
const options = (root: HTMLElement, id: string) => [...root.querySelectorAll(`#${id} option`)].map((o) => o.textContent?.trim());

describe('OffersPage', () => {
  it('işçi askıya sürətli əlavə edir: məhsul, say ±, ilk kateqoriya default; həssas kateqoriya görünmür', async () => {
    const { http, root, stable } = await render('Staff');
    expect(options(root, 'suspended-category')).toEqual(['Hamı', 'Tələbələr']);
    expect(button(root, 'Gündəlik təklif yarat')).toBeUndefined();

    const select = root.querySelector<HTMLSelectElement>('#suspended-item')!;
    select.value = 'i1';
    select.dispatchEvent(new Event('change'));
    button(root, '+').click();
    button(root, '+').click();
    await stable();
    expect(root.querySelector<HTMLInputElement>('#suspended-qty')!.value).toBe('3');
    expect(button(root, /Askıya əlavə et: 3 × Çay/)).toBeTruthy();

    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    const req = http.expectOne({ method: 'POST', url: `${BASE}/offers/suspended` });
    expect(req.request.body).toEqual({ categoryId: 'c-all', title: 'Çay', catalogItemId: 'i1', quantity: 3, donorDisplay: 'Anonymous', donorName: null });
    req.flush(offer({ id: 'o9', totalQuantity: 3, remaining: 3 }));
    await stable();
    expect(root.querySelector('.notice')?.textContent).toBe('Askıya əlavə olundu: 3 × Çay');
    expect(root.querySelector<HTMLInputElement>('#suspended-qty')!.value).toBe('1');
    expect(root.querySelector('section[aria-labelledby="suspended-list-title"] tbody')?.textContent).toContain('3 / 3');
  });

  it('kataloqdan olmayan askıda adı tələb edir', async () => {
    const { http, root, stable } = await render('Staff');
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await stable();
    expect(root.textContent).toContain('Məhsulu seçin və ya adını yazın.');
    http.expectNone(`${BASE}/offers/suspended`);
  });

  it('sahib gündəlik təklif yaradır, dayandırır və silir; bütün kateqoriyaları görür', async () => {
    const daily = offer({ id: 'd1', type: 'BusinessDaily', title: 'Simit', dailyQuota: 10, availableToday: 4, totalQuantity: 0, remaining: 0 });
    const { http, root, stable } = await render('Owner', [daily]);
    expect(options(root, 'suspended-category')).toEqual(['Hamı', 'Tələbələr', 'Qazi ailələri']);
    expect(root.textContent).toContain('4 / 10');

    button(root, 'Gündəlik təklif yarat').click();
    await stable();
    const name = root.querySelector<HTMLInputElement>('#daily-name')!;
    name.value = 'Çörək';
    name.dispatchEvent(new Event('input'));
    const from = root.querySelector<HTMLInputElement>('#daily-from')!;
    from.value = '09:00';
    from.dispatchEvent(new Event('input'));
    const dailyForm = root.querySelector('form[aria-labelledby="daily-form-title"]')!;
    dailyForm.dispatchEvent(new Event('submit', { cancelable: true }));
    await stable();
    expect(root.textContent).toContain('başlanğıc və son saatı fərqli yazın');

    const to = root.querySelector<HTMLInputElement>('#daily-to')!;
    to.value = '12:00';
    to.dispatchEvent(new Event('input'));
    dailyForm.dispatchEvent(new Event('submit', { cancelable: true }));
    const create = http.expectOne({ method: 'POST', url: `${BASE}/offers` });
    expect(create.request.body).toMatchObject({ title: 'Çörək', categoryId: 'c-all', dailyQuota: 10, availableFrom: '09:00', availableTo: '12:00', donorDisplay: 'Named', donorName: null });
    create.flush(offer({ id: 'd2', type: 'BusinessDaily', title: 'Çörək', dailyQuota: 10, availableToday: 10 }));
    await stable();

    button(root, 'Dayandır').click();
    const put = http.expectOne({ method: 'PUT', url: `${BASE}/offers/d2` });
    expect(put.request.body.isActive).toBe(false);
    put.flush(offer({ id: 'd2', type: 'BusinessDaily', title: 'Çörək', isActive: false }));
    await stable();
    expect(root.textContent).toContain('Dayandırılıb');

    root.querySelector<HTMLButtonElement>('button[aria-label="Sil: Simit"]')!.click();
    await stable();
    button(document.querySelector('[role="alertdialog"]')!, 'Sil').click();
    await stable();
    http.expectOne({ method: 'DELETE', url: `${BASE}/offers/d1` }).flush(null, { status: 204, statusText: 'No Content' });
    await stable();
    expect(root.querySelector('.notice')?.textContent).toBe('Silindi: Simit');
  });
});
