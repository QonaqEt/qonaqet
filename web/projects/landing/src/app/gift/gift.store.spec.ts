import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL, type PublicGiftDto } from '@qonaqet/api-client';
import { GiftStore, giftErrorMessage } from './gift.store';

const GIFT = {
  theme: 'Love',
  senderName: 'Anonim dost',
  recipientName: 'Aysel',
  kind: 'Voucher',
  scope: 'Business',
  items: [],
  amountQepik: 2000,
  remainingQepik: 2000,
  status: 'Delivered',
  deliveredAt: '2026-12-01T08:00:00Z',
  expiresAt: '2027-01-30T08:00:00Z',
  isRedeemable: true,
  isClaimedToAccount: false,
  businesses: [],
} as PublicGiftDto;

describe('GiftStore', () => {
  let store: GiftStore;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [GiftStore, provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: '' }],
    });
    store = TestBed.inject(GiftStore);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('önizləmə yalnız tema və göndərəni oxuyur', async () => {
    const done = store.loadPreview('t/1');
    http.expectOne('/api/v1/public/gifts/t%2F1/preview').flush({ theme: 'Birthday', senderName: 'Leyla' });
    await done;
    expect(store.preview()).toEqual({ theme: 'Birthday', senderName: 'Leyla' });
    expect(store.state()).toBe('loading');
  });

  it('önizləmədə 404 → tapılmadı', async () => {
    const done = store.loadPreview('x');
    http.expectOne('/api/v1/public/gifts/x/preview').flush({ code: 'gift_not_found' }, { status: 404, statusText: 'Not Found' });
    await done;
    expect(store.state()).toBe('not-found');
  });

  it('tam hədiyyə yüklənir və önizləməni əvəz edir', async () => {
    const done = store.load('x');
    http.expectOne('/api/v1/public/gifts/x').flush(GIFT);
    await done;
    expect(store.state()).toBe('content');
    expect(store.preview()).toEqual({ theme: 'Love', senderName: 'Anonim dost' });

    // Gec gələn önizləmə tam hədiyyənin üstünə yazmır.
    const late = store.loadPreview('x');
    http.expectOne('/api/v1/public/gifts/x/preview').flush({ theme: 'Birthday', senderName: 'Leyla' });
    await late;
    expect(store.preview()?.senderName).toBe('Anonim dost');

    store.markClaimed();
    expect(store.gift()?.isClaimedToAccount).toBe(true);
  });

  it('rate limit xətası mətnlə göstərilir', async () => {
    const done = store.load('x');
    http.expectOne('/api/v1/public/gifts/x').flush({}, { status: 429, statusText: 'Too Many Requests' });
    await done;
    expect(store.state()).toBe('error');
    expect(store.error()).toBe('Çox cəhd oldu. Bir az sonra yenidən yoxlayın.');
  });
});

describe('giftErrorMessage', () => {
  it('kodları Azərbaycan dilinə çevirir', () => {
    const problem = (code: string, status = 409) => new HttpErrorResponse({ status, error: { code } });
    expect(giftErrorMessage(problem('gift_already_claimed'))).toBe('Bu hədiyyə artıq başqa hesaba əlavə olunub.');
    expect(giftErrorMessage(problem('otp_invalid', 400))).toBe('Kod yanlışdır və ya vaxtı bitib.');
    expect(giftErrorMessage(new HttpErrorResponse({ status: 0 }))).toBe('Serverə qoşulmaq olmadı.');
    expect(giftErrorMessage(new Error('x'))).toBe('Xəta baş verdi. Yenidən cəhd edin.');
  });
});
