import { HttpClient, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { AuthApi, BusinessPanelApi } from '../generated/index';
import { provideApiBaseUrl } from './config';
import { pick, send } from './runtime';

describe('api-client runtime', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideApiBaseUrl('http://api.test')],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('generasiya olunan servis yolu, gövdəni və metodu düzgün qurur', async () => {
    const result = firstValueFrom(TestBed.inject(AuthApi).sendOtp({ email: 'a@b.az' }));
    const req = http.expectOne('http://api.test/api/v1/auth/otp/send');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'a@b.az' });
    req.flush({ ok: true });
    expect(await result).toEqual({ ok: true });
  });

  it('path parametrini kodlayır, query-ni boş dəyərsiz göndərir, Idempotency-Key qoyur', () => {
    const api = TestBed.inject(BusinessPanelApi);
    api.ledger({ businessId: 'a/b', page: 2, pageSize: undefined }, { idempotencyKey: 'k-1' }).subscribe();
    const req = http.expectOne((r) => r.url === 'http://api.test/api/v1/business/a%2Fb/ledger');
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.has('pageSize')).toBe(false);
    expect(req.request.headers.get('Idempotency-Key')).toBe('k-1');
    req.flush([]);
  });

  it('blob cavabı', async () => {
    const result = firstValueFrom(
      send<Blob>(TestBed.inject(HttpClient), { method: 'GET', url: 'http://api.test/x.csv', responseType: 'blob' }),
    );
    http.expectOne('http://api.test/x.csv').flush(new Blob(['a,b']));
    expect(await result).toBeInstanceOf(Blob);
  });

  it('pick undefined və null-u atır', () => {
    expect(pick({ a: 1, b: undefined, c: null }, ['a', 'b', 'c'])).toEqual({ a: 1 });
    expect(pick(undefined, ['a'])).toEqual({});
  });
});
