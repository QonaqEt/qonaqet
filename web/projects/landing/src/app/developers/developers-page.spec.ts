import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DevelopersPage, OPENAPI_PATH, WEBHOOK_EVENTS } from './developers-page';

describe('DevelopersPage', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  it('icmal, auth, təhvil, webhook-lar və OpenAPI bölmələri; OpenAPI sənədinə keçid', () => {
    const fixture = TestBed.createComponent(DevelopersPage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect([...root.querySelectorAll('section')].map((s) => s.id)).toEqual(['icmal', 'auth', 'teshvil', 'webhooks', 'openapi']);
    expect(root.querySelectorAll('h1').length).toBe(1);
    const links = root.querySelectorAll(`a[href="${OPENAPI_PATH}"]`);
    expect(links.length).toBe(2);
    expect(root.textContent).toContain('POST /oauth/token');
    expect(root.textContent).toContain('sha256=HMAC(secret, timestamp + "." + body)');
    expect(root.querySelectorAll('.chips li').length).toBe(WEBHOOK_EVENTS.length);
  });
});
