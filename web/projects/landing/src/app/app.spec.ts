import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { API_BASE_URL } from '@qonaqet/api-client';
import { routes } from './app.routes';

describe('landing routing', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: '' }] }));

  it('ana səhifə başlığı və title', async () => {
    const harness = await RouterTestingHarness.create('/');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Qonaq et, xoşbəxt et');
    expect(document.title).toBe('QONAQET');
  });

  it('developers və naməlum ünvan', async () => {
    const harness = await RouterTestingHarness.create('/developers');
    expect(document.title).toBe('Developers — QONAQET');
    await harness.navigateByUrl('/yoxdur');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Bu səhifə tapılmadı');
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, nofollow');
  });
});
