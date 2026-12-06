import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideApiBaseUrl } from '@qonaqet/api-client';
import { authInterceptor, provideAuth, type Role } from '@qonaqet/auth';
import { STORAGE_KEY, me, tokens } from '@qonaqet/auth/testing';
import { routes } from './app.routes';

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
  return { harness, router: TestBed.inject(Router), root: harness.fixture.nativeElement as HTMLElement };
}

const navLinks = (root: HTMLElement) => [...root.querySelectorAll('nav a')].map((a) => a.textContent?.trim());

describe('business-portal routing', () => {
  it('sessiya yoxdursa login səhifəsi', async () => {
    const { router, root } = await start(null, '/catalog');
    expect(router.url).toBe('/login?returnUrl=%2Fcatalog');
    expect(root.querySelector('h1')?.textContent).toBe('Daxil ol');
  });

  it('işçi təhvil ekranına düşür və yalnız piştaxta bölmələrini görür', async () => {
    const { router, root } = await start(['BusinessStaff']);
    expect(router.url).toBe('/redeem');
    expect(navLinks(root)).toEqual(['Kod yoxla / Təhvil ver', 'Panel', 'Təkliflər və askıda']);
    expect(root.querySelector('main h1')?.textContent).toBe('Kod yoxla / Təhvil ver');
  });

  it('sahib bütün biznes bölmələrini görür, brend bölməsini yox', async () => {
    const { root } = await start(['BusinessOwner']);
    const links = navLinks(root);
    expect(links).toContain('İnteqrasiyalar');
    expect(links).toContain('İşçilər');
    expect(links).not.toContain('Brend kuponları');
  });

  it('işçi sahib bölməsinə daxil ola bilmir', async () => {
    const { router } = await start(['BusinessStaff'], '/settings');
    expect(router.url).toBe('/forbidden');
  });

  it('brend istifadəçisi brend bölməsinə düşür', async () => {
    const { router, root } = await start(['BrandUser']);
    expect(router.url).toBe('/brand');
    expect(navLinks(root)).toEqual(['Brend kuponları']);
  });

  it('adi istifadəçiyə portal bağlıdır', async () => {
    const { router, root } = await start(['User']);
    expect(router.url).toBe('/forbidden');
    expect(root.querySelector('h1')?.textContent).toBe('Giriş icazəsi yoxdur');
  });
});
