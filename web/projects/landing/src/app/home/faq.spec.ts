import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FOOTER_COLUMNS, SiteFooter } from '../shell/site-footer';
import { FAQ, Faq } from './faq';

describe('FAQ və altlıq', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  it('hər sual details/summary-dir, bağlı başlayır', () => {
    const fixture = TestBed.createComponent(Faq);
    fixture.detectChanges();
    const details = (fixture.nativeElement as HTMLElement).querySelectorAll('details');
    expect(details.length).toBe(FAQ.length);
    expect([...details].every((d) => !d.open && d.querySelector('summary'))).toBe(true);
  });

  it('altlıq: sütunlar, mağaza linkləri, il', () => {
    const fixture = TestBed.createComponent(SiteFooter);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelectorAll('nav').length).toBe(FOOTER_COLUMNS.length);
    expect(root.querySelector('a[href="/#faq"]')).not.toBeNull();
    expect(root.querySelector('a[href^="https://play.google.com"]')).not.toBeNull();
    expect(root.textContent).toContain(String(new Date().getFullYear()));
  });
});
