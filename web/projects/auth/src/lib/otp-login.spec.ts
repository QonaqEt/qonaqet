import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideApiBaseUrl } from '@qonaqet/api-client';
import { STORAGE_KEY, me, tokens } from '../testing';
import { authInterceptor } from './auth.interceptor';
import { provideAuth } from './config';
import { OtpLogin } from './otp-login';

@Component({ template: '<p>home</p>' })
class Home {}

async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) await Promise.resolve();
}

function type(root: HTMLElement, selector: string, value: string): void {
  const input = root.querySelector<HTMLInputElement>(selector)!;
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

function submit(root: HTMLElement): void {
  root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
}

describe('OtpLogin', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'login', component: OtpLogin },
          { path: 'catalog', component: Home },
          { path: '', component: Home },
        ]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideApiBaseUrl(''),
        provideAuth({ storageKey: STORAGE_KEY }),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create('/login?returnUrl=%2Fcatalog');
  });

  afterEach(() => http.verify());

  it('email → kod → returnUrl', async () => {
    const root = harness.routeNativeElement!;
    type(root, '#qn-login-email', 'leyla@example.az');
    submit(root);
    (await vi.waitFor(() => http.expectOne('/api/v1/auth/otp/send'))).flush(null, { status: 204, statusText: 'No Content' });
    await settle();
    await harness.fixture.whenStable();
    expect(root.textContent).toContain('leyla@example.az ünvanına 6 rəqəmli kod göndərdik.');

    type(root, '#qn-login-code', '123456');
    submit(root);
    (await vi.waitFor(() => http.expectOne('/api/v1/auth/otp/verify'))).flush({ userId: 'u-1', isNewUser: false, profileCompleted: true, tokens: tokens() });
    (await vi.waitFor(() => http.expectOne('/api/v1/me'))).flush(me(['BusinessOwner']));
    await settle();
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/catalog');
  });

  it('yanlış kodda aydın xəta göstərir', async () => {
    const root = harness.routeNativeElement!;
    type(root, '#qn-login-email', 'leyla@example.az');
    submit(root);
    (await vi.waitFor(() => http.expectOne('/api/v1/auth/otp/send'))).flush(null, { status: 204, statusText: 'No Content' });
    await settle();
    await harness.fixture.whenStable();
    type(root, '#qn-login-code', '000000');
    submit(root);
    (await vi.waitFor(() => http.expectOne('/api/v1/auth/otp/verify'))).flush({ code: 'otp_invalid' }, { status: 400, statusText: 'Bad Request' });
    await settle();
    await harness.fixture.whenStable();
    expect(root.querySelector('[role=alert]')?.textContent).toContain('Kod yanlışdır');
  });

  it('yeni istifadəçidən ad soruşur', async () => {
    const root = harness.routeNativeElement!;
    type(root, '#qn-login-email', 'yeni@example.az');
    submit(root);
    (await vi.waitFor(() => http.expectOne('/api/v1/auth/otp/send'))).flush(null, { status: 204, statusText: 'No Content' });
    await settle();
    await harness.fixture.whenStable();
    type(root, '#qn-login-code', '123456');
    submit(root);
    (await vi.waitFor(() => http.expectOne('/api/v1/auth/otp/verify'))).flush({ userId: 'u-2', isNewUser: true, profileCompleted: false, tokens: tokens() });
    (await vi.waitFor(() => http.expectOne('/api/v1/me'))).flush(me([], { profileCompleted: false, firstName: null }));
    await settle();
    await harness.fixture.whenStable();
    type(root, '#qn-login-name', 'Aysel');
    submit(root);
    const patch = await vi.waitFor(() => http.expectOne('/api/v1/me'));
    expect(patch.request.method).toBe('PATCH');
    expect(patch.request.body).toEqual({ firstName: 'Aysel' });
    patch.flush(null, { status: 204, statusText: 'No Content' });
    (await vi.waitFor(() => http.expectOne('/api/v1/me'))).flush(me(['User'], { firstName: 'Aysel' }));
    await settle();
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/catalog');
  });
});
