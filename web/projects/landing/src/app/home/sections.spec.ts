import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_BASE_URL, type CategoryDto } from '@qonaqet/api-client';
import { HomeStore } from './home.store';
import { HowItWorks, STEPS } from './how-it-works';
import { SocialSection, progressFraction } from './social-section';
import { USE_CASES, UseCases } from './use-cases';

const category = (id: string, name: string, privacyLevel: 'Public' | 'Sensitive', sortOrder: number, isActive = true) =>
  ({ id, code: id, name, description: `${name} izahı`, color: 'mint', sortOrder, isActive, isOpen: false, privacyLevel, isDeleted: false }) as unknown as CategoryDto;

describe('home sections', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [HomeStore, provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: '' }],
    }),
  );

  it('necə işləyir: 3 addım', () => {
    const fixture = TestBed.createComponent(HowItWorks);
    fixture.detectChanges();
    const titles = [...(fixture.nativeElement as HTMLElement).querySelectorAll('.steps h3')].map((h) => h.textContent);
    expect(titles).toEqual(STEPS.map((s) => s.title));
  });

  it('istifadə kartları: 5 ssenari, klaviatura ilə fokuslanır', () => {
    const fixture = TestBed.createComponent(UseCases);
    fixture.detectChanges();
    const cards = (fixture.nativeElement as HTMLElement).querySelectorAll('.case');
    expect(cards.length).toBe(5);
    expect(USE_CASES.map((c) => c.title)).toEqual(['Dostuna kofe', 'Sevdiyinə sürpriz', 'Ailənə yemək', 'Tələbəyə ısmarla', 'Şirkət hədiyyələri']);
    expect(cards[0].getAttribute('tabindex')).toBe('0');
  });

  it('yardımlaşma: kampaniyalar tərəqqi ilə, kateqoriyalar API-dən (aktivlər, sıra ilə), həssas qeyd', () => {
    const http = TestBed.inject(HttpTestingController);
    TestBed.inject(HomeStore).load();
    const fixture = TestBed.createComponent(SocialSection);
    fixture.detectChanges();
    http.expectOne('/api/v1/public/stats').flush({ treatsToday: 0, peopleTreated: 0, partnerBusinesses: 0 });
    http.expectOne('/api/v1/campaigns/active').flush([
      { id: 'c1', title: 'Novruz', slug: 'novruz', description: '', categoryId: 'k', endsAt: '2027-03-20T20:00:00Z', goalQepik: 1000, raisedQepik: 500, progressPercent: 50 },
    ]);
    http.expectOne('/api/v1/categories').flush([
      category('b', 'Tələbələr', 'Public', 2),
      category('a', 'Hamı', 'Public', 1),
      category('c', 'Qazi ailələri', 'Sensitive', 3),
      category('d', 'Söndürülmüş', 'Public', 4, false),
    ]);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('50');
    expect(el.querySelector('.campaign')?.getAttribute('href')).toBe('/kampaniya/novruz');
    expect([...el.querySelectorAll('.category strong')].map((s) => s.textContent)).toEqual(['Hamı', 'Tələbələr', 'Qazi ailələri']);
    expect(el.textContent).toContain('sadəcə "Qonaq"dır');
  });

  it('tərəqqi 0–1 arasında kəsilir', () => {
    expect(progressFraction(65)).toBe(0.65);
    expect(progressFraction(140)).toBe(1);
    expect(progressFraction(-5)).toBe(0);
  });
});
