import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_BASE_URL } from '@qonaqet/api-client';
import { LeaderboardPage } from './leaderboard-page';
import { periodFor, subjectFor } from './leaderboard.store';

describe('LeaderboardPage', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: '' }],
    }),
  );

  it('URL slug-ları API dəyərlərinə çevrilir, naməlum → İnsanlar / Bu ay', () => {
    expect(subjectFor('biznesler').type).toBe('Business');
    expect(subjectFor('x').type).toBe('User');
    expect(periodFor('umumi').type).toBe('AllTime');
    expect(periodFor(undefined).type).toBe('Month');
  });

  it('seçilmiş lövhəni yükləyir, cədvəl və boş vəziyyət', () => {
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(LeaderboardPage);
    fixture.componentRef.setInput('kim', 'sirketler');
    fixture.componentRef.setInput('dovr', 'hefte');
    fixture.detectChanges();
    const req = http.expectOne((r) => r.url === '/api/v1/public/leaderboard/top');
    expect(req.request.params.get('subjectType')).toBe('Corporate');
    expect(req.request.params.get('periodType')).toBe('Week');
    expect(req.request.params.get('limit')).toBe('100');
    req.flush({ subjectType: 'Corporate', periodType: 'Week', periodKey: '2026-W49', items: [] });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Bu dövrdə hələ heç kim yoxdur');
    expect(el.querySelector('a[aria-current="page"]')?.textContent).toBe('Şirkətlər');

    fixture.componentRef.setInput('kim', 'insanlar');
    fixture.detectChanges();
    http.expectOne((r) => r.url === '/api/v1/public/leaderboard/top').flush({
      subjectType: 'User', periodType: 'Week', periodKey: '2026-W49', items: [{ rank: 1, displayName: 'Aysel M.', points: 12, slug: null }],
    });
    fixture.detectChanges();
    expect([...el.querySelectorAll('tbody td')].map((td) => td.textContent)).toEqual(['1', 'Aysel M.', '12']);
    http.verify();
  });

  it('xəta vəziyyəti yenidən yoxla düyməsi ilə', () => {
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(LeaderboardPage);
    fixture.detectChanges();
    http.expectOne((r) => r.url === '/api/v1/public/leaderboard/top').flush({}, { status: 500, statusText: 'x' });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Reytinqi yükləmək olmadı');
    (el.querySelector('.retry') as HTMLButtonElement).click();
    http.expectOne((r) => r.url === '/api/v1/public/leaderboard/top');
  });
});
