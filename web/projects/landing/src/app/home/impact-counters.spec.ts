import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '@qonaqet/api-client';
import { HomeStore } from './home.store';
import { ImpactCounters, easeOut, formatCount } from './impact-counters';

describe('impact counters', () => {
  it('rəqəmləri min qrupları ilə yazır', () => {
    expect(formatCount(0)).toBe('0');
    expect(formatCount(15342)).toBe('15 342');
    expect(formatCount(1234567.4)).toBe('1 234 567');
  });

  it('ease-out 0-dan 1-ə monoton artır və kənarlarda kəsilir', () => {
    expect(easeOut(-1)).toBe(0);
    expect(easeOut(0.5)).toBeGreaterThan(0.5);
    expect(easeOut(2)).toBe(1);
  });

  it('public/stats-dan yüklənir; xətada yer tutucu qalır', () => {
    TestBed.configureTestingModule({
      providers: [HomeStore, provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: '' }],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(ImpactCounters);
    TestBed.inject(HomeStore).load();
    fixture.detectChanges();
    const values = () => [...(fixture.nativeElement as HTMLElement).querySelectorAll('.value')].map((v) => v.textContent);
    expect(values()).toEqual(['—', '—', '—']);
    http.expectOne('/api/v1/public/stats').flush({ treatsToday: 12, peopleTreated: 3400, partnerBusinesses: 9 });
    http.expectOne('/api/v1/campaigns/active').flush([]);
    http.expectOne('/api/v1/categories').flush([]);
    for (const req of http.match((r) => r.url === '/api/v1/public/leaderboard/top')) req.flush({ items: [] });
    fixture.detectChanges();
    expect(values()).toEqual(['12', '3 400', '9']);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('partnyor biznes');
    http.verify();
  });
});
