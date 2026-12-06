import type { BusinessStandingDto } from '@qonaqet/api-client';
import { buttonNamed, renderWithBusiness } from '../business/render';
import { LeaderboardPage } from './leaderboard-page';
import { LeaderboardStore } from './leaderboard.store';

const BASE = '/api/v1/business/b1';
const standing = (over: Partial<BusinessStandingDto> = {}): BusinessStandingDto => ({
  places: [
    { periodType: 'Week', periodKey: '2026-W49', rank: 3, points: 40 },
    { periodType: 'Month', periodKey: '2026-12', rank: 1, points: 120 },
    { periodType: 'Month', periodKey: '2026-11', rank: null, points: null },
    { periodType: 'AllTime', periodKey: 'all', rank: 7, points: 900 },
  ],
  certificatePeriods: ['2026-12'],
  certificates: [],
  ...over,
});
const certificate = (status: 'Pending' | 'Ready' | 'Failed') => ({ id: 'cert1', periodKey: '2026-12', points: 120, isFinal: false, status, createdAt: '2026-12-06T08:00:00Z' });

async function render(dto: BusinessStandingDto) {
  const ctx = await renderWithBusiness(LeaderboardPage);
  (await vi.waitFor(() => ctx.http.expectOne(`${BASE}/leaderboard`))).flush(dto);
  await ctx.stable();
  const store = ctx.fixture.debugElement.injector.get(LeaderboardStore);
  store.pollDelayMs = 0;
  return { ...ctx, store };
}

describe('LeaderboardPage', () => {
  it('yerləri dövr adları ilə göstərir və ayın qalibini təbrik edir', async () => {
    const { root } = await render(standing());
    const stats = [...root.querySelectorAll('qn-stat')].map((s) => s.textContent);
    expect(stats[0]).toContain('Bu həftə');
    expect(stats[0]).toContain('#3');
    expect(stats[1]).toContain('Bu ay · Dekabr 2026');
    expect(stats[2]).toContain('Keçən ay · Noyabr 2026');
    expect(stats[2]).toContain('Hələ xal yoxdur');
    expect(root.querySelector('.winner')?.textContent).toContain('Bu ayın ən qonaqpərvər biznesi');
  });

  it('uyğun deyilsə sertifikat düyməsi yoxdur', async () => {
    const { root } = await render(standing({ certificatePeriods: [] }));
    expect(root.textContent).toContain('1-ci yerdə olan bizneslərə verilir');
    expect(buttonNamed(root, 'Sertifikatı endir · Dekabr 2026')).toBeUndefined();
  });

  it('sertifikatı istəyir, hazır olana qədər gözləyir və PDF-i endirir', async () => {
    const { http, root, stable } = await render(standing());
    const createUrl = vi.fn(() => 'blob:cert');
    Object.assign(URL, { createObjectURL: createUrl, revokeObjectURL: vi.fn() });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    buttonNamed(root, 'Sertifikatı endir · Dekabr 2026').click();
    const post = http.expectOne({ method: 'POST', url: `${BASE}/certificates` });
    expect(post.request.body).toEqual({ periodKey: '2026-12' });
    post.flush(certificate('Pending'));
    await stable();
    expect(root.textContent).toContain('Sertifikat hazırlanır');
    (await vi.waitFor(() => http.expectOne(`${BASE}/certificates/cert1`))).flush(certificate('Ready'));
    (await vi.waitFor(() => http.expectOne(`${BASE}/certificates/cert1/file`))).flush(new Blob(['%PDF']));
    await stable();
    expect(click).toHaveBeenCalled();
    expect(root.querySelector('.notice')?.textContent).toBe('Sertifikat endirildi: Dekabr 2026');
    expect(root.querySelector('tbody tr')?.textContent).toContain('Hazırdır');
    click.mockRestore();
  });

  it('server rədd edəndə xətanı göstərir', async () => {
    const { http, root, stable } = await render(standing());
    buttonNamed(root, 'Sertifikatı endir · Dekabr 2026').click();
    http.expectOne({ method: 'POST', url: `${BASE}/certificates` }).flush({ code: 'certificate_not_eligible' }, { status: 409, statusText: 'Conflict' });
    await stable();
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('1-ci yerdə olan biznesə');
  });
});
