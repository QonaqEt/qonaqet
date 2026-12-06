import { buttonNamed, check, render } from '../testing/render';
import { PartnersPage } from './partners-page';

const client = (over: Record<string, unknown> = {}) => ({
  id: 'ic1', name: 'Kassa POS', clientId: 'qn_pos', ownerType: 'Partner', ownerId: 'p1', businessIds: [], scopes: ['codes:read'],
  isSandbox: false, rateLimitPerMinute: 120, lastUsedAt: null, previousSecretExpiresAt: null, createdAt: '2026-12-01T10:00:00Z', revokedAt: null, ...over,
});

describe('PartnersPage', () => {
  it('ləğv edilmişləri göstər: bərpa yeni secret-i bir dəfə göstərir', async () => {
    const { http, root, stable } = await render(PartnersPage);
    http.expectOne((r) => r.url === '/api/v1/admin/integration-clients').flush([]);
    http.expectOne('/api/v1/admin/integration-clients/balances').flush([]);
    http.expectOne((r) => r.url === '/api/v1/admin/businesses').flush({ items: [], total: 0 });
    await stable();

    check(root, 'clients-deleted', true);
    await stable();
    const list = http.expectOne((r) => r.url === '/api/v1/admin/integration-clients');
    expect(list.request.params.get('includeDeleted')).toBe('true');
    list.flush([client({ revokedAt: '2026-12-05T10:00:00Z' })]);
    http.expectOne('/api/v1/admin/integration-clients/balances').flush([]);
    http.expectOne((r) => r.url === '/api/v1/admin/businesses').flush({ items: [], total: 0 });
    await stable();
    expect(root.querySelector('tr.deleted')?.textContent).toContain('Ləğv edilib');
    expect(buttonNamed(root, 'Secret yenilə')).toBeUndefined();

    buttonNamed(root, 'Bərpa et').click();
    await stable();
    buttonNamed(document.querySelector('[role="alertdialog"]')!, 'Bərpa et').click();
    await stable();
    http.expectOne({ method: 'POST', url: '/api/v1/admin/integration-clients/ic1/restore' }).flush({ client: client(), clientSecret: 'yeni-sekret' });
    await stable();
    expect(root.textContent).toContain('yeni-sekret');
    expect(root.querySelector('tr.deleted')).toBeNull();
    expect(root.querySelector('.notice')?.textContent).toContain('Köhnə secret işləmir');
  });
});
