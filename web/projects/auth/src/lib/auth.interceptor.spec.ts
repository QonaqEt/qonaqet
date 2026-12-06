import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideApiBaseUrl } from '@qonaqet/api-client';
import { STORAGE_KEY, tokens } from '../testing';
import { authInterceptor } from './auth.interceptor';
import { provideAuth } from './config';

function setup(stored = tokens()) {
  localStorage.clear();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(withInterceptors([authInterceptor])),
      provideHttpClientTesting(),
      provideApiBaseUrl('http://api.test'),
      provideAuth({ storageKey: STORAGE_KEY }),
    ],
  });
  return { http: TestBed.inject(HttpClient), ctl: TestBed.inject(HttpTestingController) };
}

describe('authInterceptor', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('API sorğusuna Bearer token əlavə edir', () => {
    const { http, ctl } = setup();
    http.get('http://api.test/api/v1/me').subscribe();
    expect(ctl.expectOne('http://api.test/api/v1/me').request.headers.get('Authorization')).toBe('Bearer access-1');
  });

  it('başqa origin-ə və auth endpoint-lərinə token göndərmir', () => {
    const { http, ctl } = setup();
    http.get('https://cdn.example/x.json').subscribe();
    http.post('http://api.test/api/v1/auth/otp/send', {}).subscribe();
    expect(ctl.expectOne('https://cdn.example/x.json').request.headers.has('Authorization')).toBe(false);
    expect(ctl.expectOne('http://api.test/api/v1/auth/otp/send').request.headers.has('Authorization')).toBe(false);
  });

  it('401-dən sonra bir dəfə yeniləyir və sorğunu yeni token-lə təkrarlayır', () => {
    const { http, ctl } = setup();
    let body: unknown;
    http.get('http://api.test/api/v1/me').subscribe((b) => (body = b));
    ctl.expectOne('http://api.test/api/v1/me').flush(null, { status: 401, statusText: 'Unauthorized' });
    ctl.expectOne('http://api.test/api/v1/auth/refresh').flush(tokens({ accessToken: 'access-2' }));
    const retry = ctl.expectOne('http://api.test/api/v1/me');
    expect(retry.request.headers.get('Authorization')).toBe('Bearer access-2');
    retry.flush({ ok: true });
    expect(body).toEqual({ ok: true });
  });

  it('bitmək üzrə olan token-i sorğudan əvvəl yeniləyir', () => {
    const { http, ctl } = setup(tokens({ accessTokenExpiresAt: new Date(Date.now() + 1_000).toISOString() }));
    http.get('http://api.test/api/v1/me').subscribe();
    ctl.expectOne('http://api.test/api/v1/auth/refresh').flush(tokens({ accessToken: 'access-2' }));
    expect(ctl.expectOne('http://api.test/api/v1/me').request.headers.get('Authorization')).toBe('Bearer access-2');
  });

  it('401 olmayan xətanı olduğu kimi ötürür', () => {
    const { http, ctl } = setup();
    let status = 0;
    http.get('http://api.test/api/v1/me').subscribe({ error: (e) => (status = e.status) });
    ctl.expectOne('http://api.test/api/v1/me').flush(null, { status: 403, statusText: 'Forbidden' });
    expect(status).toBe(403);
  });
});
