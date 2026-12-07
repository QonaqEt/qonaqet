import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_BASE_URL } from '@qonaqet/api-client';
import { InquiryForm, validateInquiry } from './inquiry-form';
import { BusinessSection, CorporateSection, DevelopersTeaser } from './partner-sections';

const valid = { contactName: 'Aysel', organization: 'Nar Kafe', email: 'aysel@example.az', phone: '', topic: '', message: '' };

describe('validateInquiry', () => {
  it('düzgün dəyərlər xətasızdır, telefon və mesaj istəyə bağlıdır', () => {
    expect(Object.values(validateInquiry(valid)).filter(Boolean)).toEqual([]);
  });

  it('boş ad, səhv email, səhv telefon, uzun mesaj', () => {
    const errors = validateInquiry({ ...valid, contactName: ' ', email: 'aysel@', phone: 'abc', message: 'x'.repeat(1001) });
    expect(errors.contactName).toBeTruthy();
    expect(errors.email).toBeTruthy();
    expect(errors.phone).toBeTruthy();
    expect(errors.message).toBeTruthy();
    expect(errors.organization).toBe('');
  });
});

describe('InquiryForm', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: '' }],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function render(kind: 'partner' | 'corporate') {
    const fixture = TestBed.createComponent(InquiryForm);
    fixture.componentRef.setInput('kind', kind);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const type = (name: string, value: string) => {
      const el = root.querySelector<HTMLInputElement>(`[name=${name}]`)!;
      el.value = value;
      el.dispatchEvent(new Event('input'));
      el.dispatchEvent(new Event('blur'));
    };
    const submit = () => root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    return { fixture, root, type, submit };
  }

  it('hər sahənin görünən label-i var; boş göndəriş xətaları göstərir və sorğu getmir', () => {
    const { fixture, root, submit } = render('partner');
    for (const input of root.querySelectorAll('input:not([name=website]), select, textarea')) {
      expect(root.querySelector(`label[for="${input.id}"]`)).not.toBeNull();
    }
    submit();
    fixture.detectChanges();
    const name = root.querySelector('[name=contactName]')!;
    expect(name.getAttribute('aria-invalid')).toBe('true');
    expect(root.querySelector(`#${name.getAttribute('aria-describedby')}`)!.textContent).toContain('Adınızı');
    expect(root.querySelector('.form-error')!.textContent).toContain('Sahələri yoxlayın');
  });

  it('blur-da validasiya edir', () => {
    const { fixture, root, type } = render('partner');
    type('email', 'yanlış');
    fixture.detectChanges();
    expect(root.querySelector('#partner-email-error')!.textContent).toContain('email');
    expect(root.querySelector('#partner-contactName-error')!.textContent).toBe('');
  });

  it('partnyor müraciəti göndərir, honeypot boşdursa null, uğurda təşəkkür', async () => {
    const { fixture, root, type, submit } = render('partner');
    type('contactName', ' Aysel ');
    type('organization', 'Nar Kafe');
    type('email', 'aysel@example.az');
    submit();
    const req = http.expectOne('/api/v1/public/partner-applications');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(
      expect.objectContaining({ contactName: 'Aysel', organization: 'Nar Kafe', email: 'aysel@example.az', phone: null, website: null }),
    );
    req.flush({ received: true });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(root.querySelector('[role=status]')!.textContent).toContain('Təşəkkürlər');
  });

  it('korporativ forma öz endpoint-ini çağırır; 429 və server sahə xətaları göstərilir', async () => {
    const { fixture, root, type, submit } = render('corporate');
    type('contactName', 'Rauf');
    type('organization', 'Kənd MMC');
    type('email', 'rauf@example.az');
    submit();
    http.expectOne('/api/v1/public/corporate-inquiries').flush({}, { status: 429, statusText: 'Too Many Requests' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(root.querySelector('.form-error')!.textContent).toContain('Bir az sonra');

    submit();
    http
      .expectOne('/api/v1/public/corporate-inquiries')
      .flush({ code: 'validation_failed', errors: [{ field: 'email', code: 'email_invalid', message: 'Email yanlışdır.' }] }, { status: 400, statusText: 'Bad Request' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(root.querySelector('#corporate-email-error')!.textContent).toBe('Email yanlışdır.');
  });
});

describe('partner sections', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: '' }],
    }),
  );

  it('biznes: faydalar, dekorativ təhvil demosu, "Partnyor ol" forması, developers keçidi', () => {
    const fixture = TestBed.createComponent(BusinessSection);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelectorAll('.benefits li').length).toBe(4);
    expect(root.querySelector('qn-redeem-demo .demo')!.getAttribute('aria-hidden')).toBe('true');
    expect(root.querySelector('qn-inquiry-form form')).not.toBeNull();
    expect(root.querySelector('a[href="/developers"]')).not.toBeNull();
  });

  it('şirkətlər: faydalar və "Əlaqə" forması', () => {
    const fixture = TestBed.createComponent(CorporateSection);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelectorAll('.benefits li').length).toBe(4);
    expect(root.querySelector('#corporate-contactName')).not.toBeNull();
  });

  it('developers teaser /developers-ə aparır', () => {
    const fixture = TestBed.createComponent(DevelopersTeaser);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('a[href="/developers"]')).not.toBeNull();
  });
});
