import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideApiBaseUrl } from '@qonaqet/api-client';
import { BusinessContext } from './business-context';
import { business } from './testing';


function setup() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideApiBaseUrl('')] });
  return { context: TestBed.inject(BusinessContext), http: TestBed.inject(HttpTestingController) };
}

describe('BusinessContext', () => {
  beforeEach(() => localStorage.clear());

  it('yalnız aktiv biznesləri yükləyir, default birincini seçir və seçimi yadda saxlayır', async () => {
    const { context, http } = setup();
    const loading = context.load();
    http.expectOne('/api/v1/business/mine').flush({
      businesses: [business('b1', 'Çayxana'), business('b2', 'Kofe evi'), business('b3', 'Bağlı', 'Suspended')],
      applications: [],
    });
    await loading;

    expect(context.state()).toBe('ready');
    expect(context.businesses().map((b) => b.businessId)).toEqual(['b1', 'b2']);
    expect(context.businessId()).toBe('b1');

    context.select('b2');
    expect(context.selected()?.name).toBe('Kofe evi');
    expect(localStorage.getItem('qn.business-portal.business')).toBe('b2');

    context.select('b3');
    expect(context.businessId()).toBe('b2');
    await context.load();
    http.verify();
  });

  it('xətanı göstərir və yenidən yükləməyə imkan verir', async () => {
    const { context, http } = setup();
    const first = context.load();
    http.expectOne('/api/v1/business/mine').flush({ code: 'forbidden' }, { status: 403, statusText: 'Forbidden' });
    await first;
    expect(context.state()).toBe('error');
    expect(context.error()).toBe('Bu əməliyyata icazəniz yoxdur.');

    const again = context.load();
    http.expectOne('/api/v1/business/mine').flush({ businesses: [business('b1', 'Çayxana')], applications: [] });
    await again;
    expect(context.state()).toBe('ready');
  });
});
