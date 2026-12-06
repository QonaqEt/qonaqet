import { render } from '../testing/render';
import { DashboardPage } from './dashboard-page';

describe('DashboardPage', () => {
  it('hər göstərici ayrıca yüklənir; biri xəta versə digərləri görünür', async () => {
    const { http, root, stable } = await render(DashboardPage);
    const paged = (url: string, total: number) => {
      const req = http.expectOne((r) => r.url === url);
      expect(req.request.params.get('pageSize')).toBe('1');
      req.flush({ items: [], total });
    };
    paged('/api/v1/admin/verifications', 4);
    paged('/api/v1/admin/businesses', 2);
    paged('/api/v1/admin/reports', 0);
    paged('/api/v1/admin/corporate-orders', 1);
    http.expectOne((r) => r.url === '/api/v1/admin/payments/refunds').flush({ code: 'x' }, { status: 500, statusText: 'Error' });
    http.expectOne('/api/v1/admin/jobs').flush([
      { jobName: 'gift-delivery', lastStatus: 'Failed', lastStartedAt: '2026-12-06T10:00:00Z', lastItemsProcessed: 0, runsLast24h: 10, failuresLast24h: 2 },
      { jobName: 'claim-expiry', lastStatus: 'Succeeded', lastStartedAt: '2026-12-06T10:00:00Z', lastItemsProcessed: 3, runsLast24h: 10, failuresLast24h: 1 },
    ]);
    http.expectOne('/api/v1/admin/ledger/reconciliation').flush({ ranAt: null, accountsChecked: 0, mismatches: [] });
    await stable();
    const tiles = [...root.querySelectorAll('.tile')].map((t) => t.textContent!.replace(/\s+/g, ' ').trim());
    expect(tiles[0]).toContain('Gözləyən təsdiqlər 4');
    expect(tiles[4]).toContain('Yüklənmədi');
    expect(tiles[5]).toContain('uğursuz işlər 3');
    expect(root.querySelectorAll('.tile.alert').length).toBe(4);
    expect(root.querySelector('.tile a')?.getAttribute('href')).toBe('/verifications');
  });
});
