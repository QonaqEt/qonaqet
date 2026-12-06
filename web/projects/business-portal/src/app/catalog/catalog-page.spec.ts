import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideApiBaseUrl, type CatalogItemDto } from '@qonaqet/api-client';
import { business } from '../business/testing';
import { CatalogPage } from './catalog-page';

const BASE = '/api/v1/business/b1/catalog';
const item = (over: Partial<CatalogItemDto> = {}): CatalogItemDto => ({
  id: 'i1',
  businessId: 'b1',
  title: 'Çay',
  priceQepik: 300,
  group: 'İsti içkilər',
  isActive: true,
  isGiftable: true,
  ...over,
});

async function render(items: CatalogItemDto[]) {
  localStorage.clear();
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideApiBaseUrl('')] });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(CatalogPage);
  http.expectOne('/api/v1/business/mine').flush({ businesses: [business('b1', 'Çayxana')], applications: [] });
  (await vi.waitFor(() => http.expectOne(BASE))).flush(items);
  const root = fixture.nativeElement as HTMLElement;
  const stable = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  };
  await stable();
  return { http, root, stable };
}

const button = (root: ParentNode, name: string) =>
  [...root.querySelectorAll('button')].find((b) => b.textContent?.trim() === name) as HTMLButtonElement;
const type = (root: HTMLElement, id: string, value: string, blur = false) => {
  const input = root.querySelector<HTMLInputElement>(`#${id}`)!;
  input.value = value;
  input.dispatchEvent(new Event('input'));
  if (blur) input.dispatchEvent(new Event('blur'));
};

describe('CatalogPage', () => {
  it('qruplara bölür, qrupsuzları "Digər"-də sonda göstərir', async () => {
    const { root } = await render([item(), item({ id: 'i2', title: 'Paxlava', group: 'Şirniyyat', priceQepik: 500 }), item({ id: 'i3', title: 'Su', group: null })]);
    expect([...root.querySelectorAll('section h2')].map((h) => h.textContent)).toEqual(['İsti içkilər', 'Şirniyyat', 'Digər']);
    expect(root.textContent).toContain('3,00 ₼');
  });

  it('yeni məhsul: blur-da və göndəriləndə yoxlayır, AZN-i qəpiklə göndərir', async () => {
    const { http, root, stable } = await render([]);
    expect(root.textContent).toContain('Kataloq boşdur.');
    button(root, 'Məhsul əlavə et').click();
    await stable();
    expect(document.activeElement?.id).toBe('item-title');

    type(root, 'item-price', 'abc', true);
    await stable();
    expect(root.querySelector('#item-price-error')?.textContent).toBe('Qiyməti AZN ilə yazın, məsələn 3,50.');
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await stable();
    expect(root.querySelector('#item-title-error')?.textContent).toBe('Adı yazın.');
    http.expectNone({ method: 'POST', url: BASE });

    type(root, 'item-title', ' Kofe ');
    type(root, 'item-price', '3,5');
    type(root, 'item-group', 'İsti içkilər');
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    const req = http.expectOne({ method: 'POST', url: BASE });
    expect(req.request.body).toEqual({
      title: 'Kofe',
      group: 'İsti içkilər',
      priceQepik: 350,
      description: null,
      imageFileId: null,
      isGiftable: true,
      isActive: true,
    });
    req.flush(item({ id: 'i9', title: 'Kofe', priceQepik: 350 }));
    await stable();
    expect(root.querySelector('form')).toBeNull();
    expect(root.querySelector('.notice')?.textContent).toBe('Əlavə olundu: Kofe');
  });

  it('şəkil: yanlış tipi yerində rədd edir, düzgününü CatalogImage kimi yükləyir', async () => {
    const { http, root, stable } = await render([item()]);
    button(root, 'Redaktə').click();
    await stable();
    const input = root.querySelector<HTMLInputElement>('#item-image')!;

    Object.defineProperty(input, 'files', { configurable: true, value: [new File(['x'], 'a.gif', { type: 'image/gif' })] });
    input.dispatchEvent(new Event('change'));
    await stable();
    expect(root.querySelector('#item-image-error')?.textContent).toBe('Yalnız JPG və ya PNG şəkil yükləmək olar.');

    Object.defineProperty(input, 'files', { configurable: true, value: [new File(['x'], 'a.png', { type: 'image/png' })] });
    input.dispatchEvent(new Event('change'));
    const upload = http.expectOne({ method: 'POST', url: '/api/v1/files' });
    expect((upload.request.body as FormData).get('purpose')).toBe('CatalogImage');
    upload.flush({ fileId: 'f1', purpose: 'CatalogImage', contentType: 'image/png', sizeBytes: 1 });
    await stable();
    expect(root.querySelector('form img')?.getAttribute('src')).toBe('/api/v1/files/f1');

    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    const put = http.expectOne({ method: 'PUT', url: `${BASE}/i1` });
    expect(put.request.body.imageFileId).toBe('f1');
    expect(put.request.body.priceQepik).toBe(300);
  });

  it('silmə təsdiq istəyir və soft delete çağırır', async () => {
    const { http, root, stable } = await render([item()]);
    button(root, 'Sil').click();
    await stable();
    const dialog = document.querySelector('[role="alertdialog"]')!;
    expect(dialog.textContent).toContain('admin bərpa edə bilər');
    button(dialog, 'Sil').click();
    await stable();
    http.expectOne({ method: 'DELETE', url: `${BASE}/i1` }).flush(null, { status: 204, statusText: 'No Content' });
    await stable();
    expect(root.querySelector('.notice')?.textContent).toBe('Silindi: Çay');
    expect(root.querySelector('tbody')).toBeNull();
  });
});
