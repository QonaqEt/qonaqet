import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideApiBaseUrl } from '@qonaqet/api-client';
import { authInterceptor, provideAuth, type Role } from '@qonaqet/auth';
import { STORAGE_KEY, me, tokens } from '@qonaqet/auth/testing';
import { routes } from './app.routes';
import { SECTIONS, groupSections } from './navigation';

async function start(roles: Role[] | null, url = '/') {
  localStorage.clear();
  if (roles) localStorage.setItem(STORAGE_KEY, JSON.stringify(tokens()));
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes, withComponentInputBinding()),
      provideHttpClient(withInterceptors([authInterceptor])),
      provideHttpClientTesting(),
      provideApiBaseUrl(''),
      provideAuth({ storageKey: STORAGE_KEY }),
    ],
  });
  const http = TestBed.inject(HttpTestingController);
  const harness = await RouterTestingHarness.create();
  const nav = harness.navigateByUrl(url);
  if (roles) (await vi.waitFor(() => http.expectOne('/api/v1/me'))).flush(me(roles));
  await nav;
  await harness.fixture.whenStable();
  return { harness, http, router: TestBed.inject(Router), root: harness.fixture.nativeElement as HTMLElement };
}

const navLinks = (root: HTMLElement) => [...root.querySelectorAll('nav a')].map((a) => a.textContent?.trim());

describe('admin routing', () => {
  it('sessiya yoxdursa login səhifəsi', async () => {
    const { router, root } = await start(null, '/users');
    expect(router.url).toBe('/login?returnUrl=%2Fusers');
    expect(root.querySelector('h1')?.textContent).toBe('Daxil ol');
  });

  it('admin idarəetmə bölmələrini görür, korporativ bölmələri yox', async () => {
    const { router, root } = await start(['Admin']);
    const first = SECTIONS.find((s) => s.roles.includes('Admin'))!;
    expect(router.url).toBe(`/${first.path}`);
    const links = navLinks(root);
    expect(links).toContain('Kateqoriyalar');
    expect(links).toContain('Fon işləri');
    expect(links).not.toContain('Hədiyyə sifarişləri');
    expect(root.querySelector('.bar strong')?.textContent).toBe('QONAQET Admin');
  });

  it('korporativ istifadəçi yalnız şirkət bölmələrini görür', async () => {
    const { router, root } = await start(['CorporateUser']);
    expect(router.url).toBe('/gift-orders');
    expect(navLinks(root)).toEqual(['Hədiyyə sifarişləri', 'CSR kampaniyaları']);
    expect(root.querySelector('.bar strong')?.textContent).toBe('QONAQET Korporativ');
  });

  it('korporativ istifadəçi admin bölməsinə daxil ola bilmir', async () => {
    const { router } = await start(['CorporateUser'], '/categories');
    expect(router.url).toBe('/forbidden');
  });

  it('adi istifadəçiyə və biznes sahibinə portal bağlıdır', async () => {
    const { router, root } = await start(['User', 'BusinessOwner']);
    expect(router.url).toBe('/forbidden');
    expect(root.querySelector('h1')?.textContent).toBe('Giriş icazəsi yoxdur');
  });

  it('bölmələr qruplara bölünür, sıra saxlanılır', () => {
    const groups = groupSections(SECTIONS.filter((s) => s.roles.includes('Admin')));
    expect(groups.map((g) => g.group)).toEqual(['Ümumi', 'Sosial', 'İştirakçılar', 'Pul', 'Digər']);
    expect(new Set(SECTIONS.map((s) => s.path)).size).toBe(SECTIONS.length);
  });
});
