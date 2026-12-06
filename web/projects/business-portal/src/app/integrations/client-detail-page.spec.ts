import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideApiBaseUrl, type IntegrationClientDto, type WebhookDeliveryDto } from '@qonaqet/api-client';
import { buttonNamed, typeInto } from '../business/render';
import { ClientDetailPage } from './client-detail-page';
import { integrationClient } from './testing';

const BASE = '/api/v1/business/integrations/clients';
const delivery = (over: Partial<WebhookDeliveryDto> = {}): WebhookDeliveryDto => ({
  deliveryId: 'd1',
  subscriptionId: 's1',
  eventId: 'e1',
  eventType: 'redemption.created',
  status: 'Failed',
  attempt: 7,
  nextAttemptAt: '2026-12-05T10:00:00Z',
  responseCode: 500,
  responseBodySnippet: 'oops',
  updatedAt: '2026-12-05T10:00:00Z',
  ...over,
});

async function render(client: IntegrationClientDto | null = integrationClient()) {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideApiBaseUrl(''), provideRouter([])] });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(ClientDetailPage);
  fixture.componentRef.setInput('clientId', 'c1');
  const root = fixture.nativeElement as HTMLElement;
  const stable = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  };
  await stable();
  http.expectOne(BASE).flush(client ? [client] : []);
  await stable();
  if (client) {
    http.expectOne(`${BASE}/c1/webhooks`).flush([{ id: 's1', url: 'https://pos.example.az/h', eventTypes: ['redemption.created'], isActive: true, createdAt: '2026-12-01T08:00:00Z' }]);
    await stable();
    http.expectOne((r) => r.url === `${BASE}/c1/webhooks/deliveries`).flush({ items: [delivery(), delivery({ deliveryId: 'd2', status: 'Sending' })], total: 2 });
    http.expectOne((r) => r.url === `${BASE}/c1/requests`).flush({ items: [{ id: 'r1', at: '2026-12-05T10:00:00Z', method: 'GET', route: 'partner/v1/codes/{code}', status: 404 }], total: 1 });
    await stable();
  }
  return { http, root, stable };
}

const tab = (root: HTMLElement, name: string) => [...root.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find((t) => t.textContent?.trim() === name)!;

describe('ClientDetailPage', () => {
  it('tapılmayan client üçün mesaj', async () => {
    const { root } = await render(null);
    expect(root.textContent).toContain('Client tapılmadı');
  });

  it('webhook: URL-i yoxlayır, əlavə edir, imza secret-ini bir dəfə göstərir, silməni təsdiqlə edir', async () => {
    const { http, root, stable } = await render();
    expect(root.textContent).toContain('https://pos.example.az/h');
    typeInto(root, 'webhook-url', 'http://pos.example.az/x');
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await stable();
    expect(root.querySelector('#webhook-url-error')?.textContent).toContain('https://');
    http.expectNone({ method: 'POST', url: `${BASE}/c1/webhooks` });

    typeInto(root, 'webhook-url', 'https://pos.example.az/x');
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    const req = http.expectOne({ method: 'POST', url: `${BASE}/c1/webhooks` });
    expect(req.request.body).toEqual({ url: 'https://pos.example.az/x', eventTypes: ['redemption.created', 'redemption.reversed'] });
    req.flush({ subscription: { id: 's2', url: 'https://pos.example.az/x', eventTypes: ['redemption.created'], isActive: true, createdAt: '2026-12-06T08:00:00Z' }, secret: 'whsec_X' });
    await stable();
    expect(root.querySelector('qn-secret-reveal')?.textContent).toContain('whsec_X');
    expect(root.querySelectorAll('tbody tr').length).toBe(2);

    root.querySelector<HTMLButtonElement>('[aria-label="Sil: https://pos.example.az/h"]')!.click();
    await stable();
    buttonNamed(document.querySelector('[role="alertdialog"]')!, 'Sil').click();
    await stable();
    http.expectOne({ method: 'DELETE', url: `${BASE}/c1/webhooks/s1` }).flush(null, { status: 204, statusText: 'No Content' });
    await stable();
    expect(root.querySelector('.notice')?.textContent).toBe('Webhook silindi: https://pos.example.az/h');
  });

  it('webhook icazəsi olmayan client-də forma yoxdur', async () => {
    const { root } = await render(integrationClient({ scopes: ['codes:read'] }));
    expect(root.querySelector('#webhook-url')).toBeNull();
    expect(root.textContent).toContain('icazəsi yoxdur');
  });

  it('çatdırılma jurnalı: uğursuzu yenidən göndərir, göndəriləndə düymə yoxdur; sorğu jurnalı marşrutu göstərir', async () => {
    const { http, root, stable } = await render();
    tab(root, 'Çatdırılma jurnalı').click();
    await stable();
    const rows = [...root.querySelectorAll('tbody tr')];
    expect(rows[0].textContent).toContain('Uğursuz');
    expect(rows[0].textContent).toContain('oops');
    expect(rows[1].querySelector('button')).toBeNull();
    buttonNamed(rows[0], 'Yenidən göndər').click();
    http.expectOne({ method: 'POST', url: `${BASE}/c1/webhooks/deliveries/d1/redeliver` }).flush(delivery({ status: 'Pending', attempt: 8 }));
    await stable();
    expect(root.querySelector('tbody tr')?.textContent).toContain('Növbədə');
    expect(root.querySelector('.notice')?.textContent).toBe('Yenidən növbəyə qoyuldu: redemption.created');

    tab(root, 'Çatdırılma jurnalı').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    await stable();
    expect(root.textContent).toContain('GET /partner/v1/codes/{code}');
    expect(tab(root, 'Sorğu jurnalı').getAttribute('aria-selected')).toBe('true');
  });
});
