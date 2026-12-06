import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideApiBaseUrl } from '@qonaqet/api-client';
import { STORAGE_KEY, me, tokens } from '../testing';
import { authInterceptor } from './auth.interceptor';
import { provideAuth } from './config';
import { guestGuard, roleGuard } from './guards';

@Component({ template: '' })
class Blank {}

function setup(stored?: unknown) {
  localStorage.clear();
  if (stored) localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: 'login', component: Blank, canActivate: [guestGuard] },
        { path: 'forbidden', component: Blank },
        { path: 'catalog', component: Blank, canActivate: [roleGuard('BusinessOwner')] },
        { path: '', component: Blank },
      ]),
      provideHttpClient(withInterceptors([authInterceptor])),
      provideHttpClientTesting(),
      provideApiBaseUrl(''),
      provideAuth({ storageKey: STORAGE_KEY }),
    ],
  });
  return { router: TestBed.inject(Router), http: TestBed.inject(HttpTestingController) };
}

describe('roleGuard', () => {
  it('sessiya yoxdursa login-ə returnUrl ilə', async () => {
    const { router } = setup();
    await router.navigateByUrl('/catalog');
    expect(router.url).toBe('/login?returnUrl=%2Fcatalog');
  });

  it('rol uyğun deyilsə forbidden-ə', async () => {
    const { router, http } = setup(tokens());
    const nav = router.navigateByUrl('/catalog');
    (await vi.waitFor(() => http.expectOne('/api/v1/me'))).flush(me(['BusinessStaff']));
    await nav;
    expect(router.url).toBe('/forbidden');
  });

  it('rol uyğundursa keçir', async () => {
    const { router, http } = setup(tokens());
    const nav = router.navigateByUrl('/catalog');
    (await vi.waitFor(() => http.expectOne('/api/v1/me'))).flush(me(['BusinessOwner']));
    await nav;
    expect(router.url).toBe('/catalog');
  });

  it('daxil olmuş istifadəçi login-ə yox, ana səhifəyə', async () => {
    const { router } = setup(tokens());
    await router.navigateByUrl('/login');
    expect(router.url).toBe('/');
  });
});
