import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { provideApiBaseUrl } from '@qonaqet/api-client';
import { STORAGE_KEY, me, tokens } from '../testing';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';
import { provideAuth } from './config';

@Component({ template: '' })
class Blank {}

function setup(stored?: unknown) {
  localStorage.clear();
  if (stored) localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([{ path: 'login', component: Blank }]),
      provideHttpClient(withInterceptors([authInterceptor])),
      provideHttpClientTesting(),
      provideApiBaseUrl(''),
      provideAuth({ storageKey: STORAGE_KEY }),
    ],
  });
  return { auth: TestBed.inject(AuthService), http: TestBed.inject(HttpTestingController), router: TestBed.inject(Router) };
}

describe('AuthService', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('OTP təsdiqindən sonra token-ləri saxlayır və istifadəçini yükləyir', async () => {
    const { auth, http } = setup();
    const done = auth.verifyOtp(' leyla@example.az ', '123456');
    const verify = http.expectOne('/api/v1/auth/otp/verify');
    expect(verify.request.body).toEqual({ email: 'leyla@example.az', code: '123456' });
    verify.flush({ userId: 'u-1', isNewUser: false, profileCompleted: true, tokens: tokens() });
    await Promise.resolve();
    const meReq = http.expectOne('/api/v1/me');
    expect(meReq.request.headers.get('Authorization')).toBe('Bearer access-1');
    meReq.flush(me(['BusinessStaff']));
    await done;

    expect(auth.isAuthenticated()).toBe(true);
    expect(auth.hasAnyRole(['BusinessStaff'])).toBe(true);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).refreshToken).toBe('refresh-1');
  });

  it('eyni anda gələn refresh-lər tək sorğunu paylaşır', () => {
    const { auth, http } = setup(tokens());
    const a: string[] = [];
    auth.refresh().subscribe((t) => a.push(t.accessToken));
    auth.refresh().subscribe((t) => a.push(t.accessToken));
    const req = http.expectOne('/api/v1/auth/refresh');
    expect(req.request.body).toEqual({ refreshToken: 'refresh-1' });
    req.flush(tokens({ accessToken: 'access-2', refreshToken: 'refresh-2' }));
    expect(a).toEqual(['access-2', 'access-2']);
    expect(auth.accessToken).toBe('access-2');
  });

  it('refresh uğursuzdursa sessiya bağlanır və login-ə returnUrl ilə qayıdır', async () => {
    const { auth, http, router } = setup(tokens());
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    vi.spyOn(router, 'url', 'get').mockReturnValue('/catalog');
    auth.refresh().subscribe({ error: () => undefined });
    http.expectOne('/api/v1/auth/refresh').flush({ code: 'refresh_invalid' }, { status: 401, statusText: 'Unauthorized' });

    expect(auth.isAuthenticated()).toBe(false);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { returnUrl: '/catalog' } });
  });

  it('logout refresh token-i ləğv edir və xəta olsa belə sessiyanı təmizləyir', async () => {
    const { auth, http } = setup(tokens());
    const done = auth.logout();
    http.expectOne('/api/v1/auth/logout').flush(null, { status: 500, statusText: 'Error' });
    await done;
    expect(auth.isAuthenticated()).toBe(false);
  });

  it('access token-in bitməsinə 30 saniyədən az qalıbsa "expiring" sayılır', () => {
    const now = Date.now();
    const { auth } = setup(tokens({ accessTokenExpiresAt: new Date(now + 20_000).toISOString() }, now));
    expect(auth.accessTokenExpiring(now)).toBe(true);
    expect(auth.accessTokenExpiring(now - 60_000)).toBe(false);
  });

  it('zədələnmiş saxlanma sessiya sayılmır', () => {
    const { auth } = setup({ nope: true });
    expect(auth.isAuthenticated()).toBe(false);
  });
});
