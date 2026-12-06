import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideApiBaseUrl } from '@qonaqet/api-client';
import { bakuDate, monthStart } from '@qonaqet/util';
import { business } from '../business/testing';
import { SalesPage } from './sales-page';
import { report } from './testing';

const URL_REPORT = '/api/v1/business/b1/report';

async function render() {
  localStorage.clear();
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideApiBaseUrl('')] });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(SalesPage);
  http.expectOne('/api/v1/business/mine').flush({ businesses: [business('b1', 'Çayxana')], applications: [] });
  const root = fixture.nativeElement as HTMLElement;
  const stable = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  };
  return { http, root, stable };
}

const submit = (root: HTMLElement, from: string, to: string) => {
  root.querySelector<HTMLInputElement>('#report-from')!.value = from;
  root.querySelector<HTMLInputElement>('#report-to')!.value = to;
  root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
};

describe('SalesPage', () => {
  it('default ayın əvvəlindən bu günə; mənbələr, günlər və cəmlər', async () => {
    const { http, root, stable } = await render();
    const today = bakuDate(new Date());
    const req = await vi.waitFor(() => http.expectOne((r) => r.url === URL_REPORT));
    expect([req.request.params.get('from'), req.request.params.get('to')]).toEqual([monthStart(today), today]);
    req.flush(report('2026-12-01', '2026-12-02', { '2026-12-02': { redemptionCount: 2, redeemedQepik: 2000, giftsSoldCount: 1, giftsSoldQepik: 5000, commissionQepik: 140 } }));
    await stable();

    const sourceRows = [...root.querySelectorAll('section[aria-labelledby="sources-title"] tbody tr')].map((r) =>
      [...r.children].map((c) => c.textContent?.trim()).join(' | '),
    );
    expect(sourceRows).toHaveLength(6);
    expect(sourceRows[0]).toBe('Hədiyyə | 1 | 20,00\u00a0₼');
    expect(sourceRows[4]).toBe('Günlük təklif | 1 | 0,00\u00a0₼');

    const dayRows = [...root.querySelectorAll('section[aria-labelledby="days-title"] tbody tr')];
    expect(dayRows[0].querySelector('th')?.textContent).toBe('02.12.2026');
    expect(root.textContent).toContain('1,40 ₼');
  });

  it('yanlış aralığı göndərmir; düzgün aralıqla yenidən yükləyir və CSV endirir', async () => {
    const { http, root, stable } = await render();
    (await vi.waitFor(() => http.expectOne((r) => r.url === URL_REPORT))).flush(report('2026-12-01', '2026-12-01'));
    await stable();

    submit(root, '2026-12-05', '2026-12-01');
    await stable();
    expect(root.querySelector('#report-range-error')?.textContent).toBe('Başlanğıc tarixi son tarixdən əvvəl olmalıdır.');
    submit(root, '2026-01-01', '2026-12-01');
    await stable();
    expect(root.querySelector('#report-range-error')?.textContent).toBe('Aralıq ən çox 92 gün ola bilər.');
    http.expectNone((r) => r.url === URL_REPORT);

    submit(root, '2026-11-01', '2026-11-30');
    const req = http.expectOne((r) => r.url === URL_REPORT);
    expect(req.request.params.get('from')).toBe('2026-11-01');
    req.flush(report('2026-11-01', '2026-11-30'));
    await stable();
    expect(root.textContent).toContain('Bu aralıqda satış və təhvil yoxdur.');

    const createObjectURL = vi.fn(() => 'blob:x');
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    [...root.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'CSV yüklə')!.click();
    const csv = http.expectOne((r) => r.url === '/api/v1/business/b1/export.csv');
    expect(csv.request.responseType).toBe('blob');
    expect(csv.request.params.get('to')).toBe('2026-11-30');
    csv.flush(new Blob(['Tarix']));
    await stable();
    expect(click).toHaveBeenCalled();
    expect(createObjectURL).toHaveBeenCalled();
  });
});
