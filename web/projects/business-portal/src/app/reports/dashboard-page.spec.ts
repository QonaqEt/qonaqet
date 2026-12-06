import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideApiBaseUrl } from '@qonaqet/api-client';
import { addDays, bakuDate, monthStart, weekStart } from '@qonaqet/util';
import { business } from '../business/testing';
import { DashboardPage, dashboardRange } from './dashboard-page';
import { report } from './testing';

describe('dashboardRange', () => {
  it('ən erkən başlanğıc: 30 gün, həftə və ay', () => {
    expect(dashboardRange('2026-12-06')).toEqual({ from: '2026-11-07', to: '2026-12-06' });
    expect(dashboardRange('2026-12-31')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
  });
});

describe('DashboardPage', () => {
  it('bu gün / həftə / ay göstəricilərini və balansı göstərir', async () => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideApiBaseUrl('')] });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(DashboardPage);
    http.expectOne('/api/v1/business/mine').flush({ businesses: [business('b1', 'Çayxana')], applications: [] });

    const today = bakuDate(new Date());
    const range = dashboardRange(today);
    const req = await vi.waitFor(() => http.expectOne((r) => r.url === '/api/v1/business/b1/report'));
    expect(req.request.params.get('from')).toBe(range.from);
    expect(req.request.params.get('to')).toBe(range.to);

    // Bu gün 2 təhvil; həftənin/ayın başqa günündə 1 (əgər bu gün həftənin/ayın ilk günü deyilsə).
    const earlier = [addDays(today, -1)].filter((d) => d >= weekStart(today) && d >= monthStart(today));
    req.flush(
      report(range.from, range.to, {
        [today]: { redemptionCount: 2, redeemedQepik: 1500, commissionQepik: 105, giftsSoldCount: 1 },
        ...Object.fromEntries(earlier.map((d) => [d, { redemptionCount: 1, redeemedQepik: 500 }])),
      }),
    );
    await vi.waitFor(async () => {
      await fixture.whenStable();
      if (!(fixture.nativeElement as HTMLElement).querySelector('qn-stat')) throw new Error('hələ yüklənmir');
    });

    const root = fixture.nativeElement as HTMLElement;
    const sections = [...root.querySelectorAll('section.period')];
    expect(sections.map((s) => s.querySelector('h2')?.textContent)).toEqual(['Bu gün', 'Bu həftə', 'Bu ay', 'Balans']);
    expect(sections[0].textContent).toContain('15,00 ₼');
    expect(sections[0].textContent).toContain('1,05 ₼');
    expect(sections[1].querySelector('qn-stat .value')?.textContent).toBe(String(2 + earlier.length));
    expect(sections[3].textContent).toContain('18,60 ₼');
    expect(root.querySelector('qn-chart')?.getAttribute('aria-label')).toContain('Son 30 gündə');
  });
});
