import { type Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PRIVACY_SECTIONS, PrivacyPage } from './privacy-page';
import { TERMS_SECTIONS, TermsPage } from './terms-page';
import { PRIVACY_EMAIL } from './legal';

function render<T>(type: Type<T>): HTMLElement {
  const fixture = TestBed.createComponent(type);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('Hüquqi səhifələr', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  it('məxfilik: bütün bölmələr, məzmun cədvəli, tək h1 və əlaqə emaili', () => {
    const root = render(PrivacyPage);
    expect(root.querySelectorAll('h1').length).toBe(1);
    expect([...root.querySelectorAll('section')].map((s) => s.id)).toEqual(PRIVACY_SECTIONS.map((s) => s.id));
    expect(root.querySelectorAll('.toc a').length).toBe(PRIVACY_SECTIONS.length);
    expect(root.querySelector(`a[href="mailto:${PRIVACY_EMAIL}"]`)).not.toBeNull();
  });

  it('məxfilik: silmə siyasəti və hesabın silinməsi aydın izah olunur', () => {
    const root = render(PrivacyPage);
    const retention = root.querySelector('#saxlama')!.textContent!;
    expect(retention).toContain('heç bir qeyd fiziki olaraq silinmir');
    const deletion = root.querySelector('#hesab-silme')!.textContent!;
    expect(deletion).toContain('sessiyalar dərhal bağlanır');
    expect(deletion).toContain('Eyni email ilə');
    expect(root.querySelector('#toplanan')!.textContent).toContain('Açıq FİN heç vaxt saxlanmır');
  });

  it('şərtlər: bütün bölmələr, tək h1, məxfilik siyasətinə keçid', () => {
    const root = render(TermsPage);
    expect(root.querySelectorAll('h1').length).toBe(1);
    expect([...root.querySelectorAll('section')].map((s) => s.id)).toEqual(TERMS_SECTIONS.map((s) => s.id));
    expect(root.querySelector('a[href="/mexfilik#hesab-silme"]')).not.toBeNull();
    expect(root.querySelector('#odenis')!.textContent).toContain('Payriff');
  });
});
