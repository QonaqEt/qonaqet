import { buttonNamed, render, typeInto } from '../testing/render';
import { LeaderboardPage } from './leaderboard-page';

const points = {
  giftItemUnit: 1, giftVoucherStep: 1, giftVoucherStepQepik: 500, donorClaim: 2, businessClaim: 2, corporateGift: 1, corporateClaim: 2,
  changedAt: null,
};

async function open() {
  const ctx = await render(LeaderboardPage);
  ctx.http.expectOne('/api/v1/admin/leaderboard/points').flush(points);
  await ctx.stable();
  return ctx;
}

describe('LeaderboardPage', () => {
  it('xal dəyərləri: doğrulama və təsdiqdən sonra PUT', async () => {
    const { http, root, stable } = await open();
    expect(root.querySelector<HTMLInputElement>('#points-step')?.value).toBe('5,00');
    typeInto(root, 'points-donorClaim', '101');
    await stable();
    buttonNamed(root, 'Xalları saxla').click();
    await stable();
    expect(root.querySelector('#points-donorClaim-error')?.textContent).toContain('0 ilə 100');

    typeInto(root, 'points-donorClaim', '3');
    await stable();
    buttonNamed(root, 'Xalları saxla').click();
    await stable();
    buttonNamed(document.querySelector('[role="alertdialog"]')!, 'Saxla').click();
    await stable();
    const req = http.expectOne({ method: 'PUT', url: '/api/v1/admin/leaderboard/points' });
    expect(req.request.body).toEqual({ ...points, donorClaim: 3, changedAt: undefined });
    req.flush({ ...points, donorClaim: 3, changedAt: '2026-12-06T10:00:00Z' });
    await stable();
    expect(root.querySelector('.notice')?.textContent).toContain('saxlanıldı');
  });

  it('lövhəni yenidən hesablama: dövr açarı yoxlanır və nəticə göstərilir', async () => {
    const { http, root, stable } = await open();
    typeInto(root, 'recompute-key', '2026-13');
    await stable();
    expect(root.querySelector('#recompute-key-error')?.textContent).toContain('Format');
    typeInto(root, 'recompute-period', 'AllTime');
    typeInto(root, 'recompute-subject', 'Business');
    await stable();
    expect(root.querySelector<HTMLInputElement>('#recompute-key')?.value).toBe('all');
    buttonNamed(root, 'Yenidən hesabla').click();
    await stable();
    const req = http.expectOne({ method: 'POST', url: '/api/v1/admin/leaderboard/recompute' });
    expect(req.request.body).toEqual({ subjectType: 'Business', periodType: 'AllTime', periodKey: 'all' });
    req.flush({ subjects: 6, changed: 1 });
    await stable();
    expect(root.textContent).toContain('6 iştirakçı, 1 dəyişiklik');
  });
});
