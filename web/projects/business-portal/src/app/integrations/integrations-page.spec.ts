import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import type { IntegrationClientDto } from '@qonaqet/api-client';
import { buttonNamed, renderWithBusiness, typeInto } from '../business/render';
import { IntegrationsPage } from './integrations-page';
import { integrationClient } from './testing';

const BASE = '/api/v1/business/integrations/clients';
async function render(clients: IntegrationClientDto[]) {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const ctx = await renderWithBusiness(IntegrationsPage);
  ctx.http.expectOne(BASE).flush(clients);
  await ctx.stable();
  return ctx;
}

describe('IntegrationsPage', () => {
  it('client-ləri rejim, biznes və icazə adları ilə göstərir', async () => {
    const { root } = await render([integrationClient(), integrationClient({ id: 'c2', name: 'Test', isSandbox: true, clientId: 'qc_test_x', lastUsedAt: '2026-12-05T10:00:00Z' })]);
    const cards = [...root.querySelectorAll('li.client')];
    expect(cards[0].textContent).toContain('Canlı');
    expect(cards[0].textContent).toContain('Çayxana');
    expect(cards[0].textContent).toContain('Kodları yoxlamaq');
    expect(cards[0].textContent).toContain('Hələ istifadə olunmayıb');
    expect(cards[1].textContent).toContain('Sandbox');
    expect(cards[1].querySelector('a')?.getAttribute('href')).toBe('/c2');
  });

  it('yaratma: yoxlayır, göndərir, secret-i bir dəfə göstərir və "Saxladım" ilə gizlədir', async () => {
    const { http, root, stable } = await render([]);
    expect(root.textContent).toContain('Hələ client yoxdur.');
    buttonNamed(root, 'Client yarat').click();
    await stable();
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await stable();
    expect(root.querySelector('#client-name-error')?.textContent).toContain('Ad yazın');
    http.expectNone({ method: 'POST', url: BASE });

    typeInto(root, 'client-name', ' Kassa ');
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    const req = http.expectOne({ method: 'POST', url: BASE });
    expect(req.request.body).toEqual({ name: 'Kassa', businessIds: ['b1'], scopes: ['codes:read', 'redemptions:write'], isSandbox: false });
    req.flush({ client: integrationClient({ name: 'Kassa' }), clientSecret: 'qs_SECRET' });
    await stable();
    const reveal = root.querySelector('qn-secret-reveal')!;
    expect(reveal.textContent).toContain('qs_SECRET');
    expect(reveal.textContent).toContain('qc_live_abc');
    expect(document.activeElement).toBe(reveal);
    expect(root.querySelector('form')).toBeNull();

    buttonNamed(reveal, 'Saxladım').click();
    await stable();
    expect(root.textContent).not.toContain('qs_SECRET');
  });

  it('server xətası formada qalır', async () => {
    const { http, root, stable } = await render([]);
    buttonNamed(root, 'Client yarat').click();
    await stable();
    typeInto(root, 'client-name', 'Kassa');
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    http.expectOne({ method: 'POST', url: BASE }).flush({ code: 'sandbox_mismatch' }, { status: 400, statusText: 'Bad Request' });
    await stable();
    expect(root.querySelector('form [role="alert"]')?.textContent).toContain('Sandbox client-i yalnız sandbox');
  });

  it('rotasiya və ləğv təsdiq istəyir', async () => {
    const { http, root, stable } = await render([integrationClient()]);
    buttonNamed(root, 'Secret-i yenilə').click();
    await stable();
    let dialog = document.querySelector('[role="alertdialog"]')!;
    expect(dialog.textContent).toContain('24 saat');
    buttonNamed(dialog, 'Secret-i yenilə').click();
    await stable();
    http.expectOne({ method: 'POST', url: `${BASE}/c1/rotate-secret` }).flush({ client: integrationClient({ previousSecretExpiresAt: '2026-12-07T08:00:00Z' }), clientSecret: 'qs_NEW' });
    await stable();
    expect(root.querySelector('qn-secret-reveal')?.textContent).toContain('qs_NEW');
    expect(root.textContent).toContain('tarixinədək işləyir');

    buttonNamed(root, 'Ləğv et').click();
    await stable();
    dialog = document.querySelector('[role="alertdialog"]')!;
    buttonNamed(dialog, 'Ləğv et').click();
    await stable();
    http.expectOne({ method: 'DELETE', url: `${BASE}/c1` }).flush(null, { status: 204, statusText: 'No Content' });
    await stable();
    expect(root.querySelector('.notice')?.textContent).toBe('Ləğv olundu: Kassa POS');
    expect(root.querySelectorAll('li.client').length).toBe(0);
  });
});
