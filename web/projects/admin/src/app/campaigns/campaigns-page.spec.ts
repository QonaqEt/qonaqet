import { buttonNamed, render, typeInto } from '../testing/render';
import { campaign, category } from '../testing/fixtures';
import { CampaignEditPage } from './campaign-edit-page';
import { CampaignsPage } from './campaigns-page';

function lookups(http: import('@angular/common/http/testing').HttpTestingController) {
  http.expectOne('/api/v1/admin/categories?page=1&pageSize=50').flush({ items: [category({ id: 'c1', name: 'Tələbələr' })], total: 1 });
  http.expectOne('/api/v1/admin/corporates').flush([{ id: 'co1', name: 'Kapital', voen: '1234567890', contactEmail: 'hr@kapital.az' }]);
}

describe('CampaignsPage', () => {
  it('siyahı və qaralamanın aktivləşdirilməsi', async () => {
    const { http, root, stable } = await render(CampaignsPage);
    http.expectOne('/api/v1/admin/campaigns').flush([campaign({ corporateId: 'co1' })]);
    lookups(http);
    await stable();
    const row = root.querySelector('tbody tr')!.textContent!;
    expect(row).toContain('CSR: Kapital');
    expect(row).toContain('Tələbələr');
    expect(row).toContain('15.03.2027 – 21.03.2027');

    buttonNamed(root, 'Aktivləşdir').click();
    await stable();
    buttonNamed(document.querySelector('[role="alertdialog"]')!, 'Aktivləşdir').click();
    await stable();
    http.expectOne({ method: 'POST', url: '/api/v1/admin/campaigns/k1/activate' }).flush(campaign({ status: 'Active', poolId: 'p9' }));
    await stable();
    expect(root.querySelector('.notice')?.textContent).toBe('Aktivləşdirildi: Novruz süfrəsi');
    expect(buttonNamed(root, 'Aktivləşdir')).toBeUndefined();
  });
});

describe('CampaignEditPage', () => {
  it('yeni kampaniya: slug başlıqdan törəyir, CSR şirkəti seçilir', async () => {
    const { http, root, stable } = await render(CampaignEditPage);
    lookups(http);
    await stable();
    typeInto(root, 'campaign-title', 'Zəfər Günü');
    typeInto(root, 'campaign-category', 'c1');
    typeInto(root, 'campaign-goal', '3000');
    typeInto(root, 'campaign-start', '2027-11-01');
    typeInto(root, 'campaign-end', '2027-11-08');
    typeInto(root, 'campaign-corporate', 'co1');
    await stable();
    expect(root.querySelector<HTMLInputElement>('#campaign-slug')!.value).toBe('zefer-gunu');
    buttonNamed(root, 'Saxla').click();
    await stable();
    const req = http.expectOne({ method: 'POST', url: '/api/v1/admin/campaigns' });
    expect(req.request.body).toEqual({
      title: 'Zəfər Günü', slug: 'zefer-gunu', description: null, categoryId: 'c1',
      startsAt: '2027-10-31T20:00:00.000Z', endsAt: '2027-11-08T20:00:00.000Z', goalQepik: 300000, corporateId: 'co1',
    });
    req.flush({ code: 'campaign_slug_taken' }, { status: 409, statusText: 'Conflict' });
    await stable();
    expect(root.querySelector('.error')?.textContent).toContain('slug artıq');
  });

  it('aktiv kampaniyada kateqoriya və şirkət bağlıdır', async () => {
    const { http, root, stable } = await render(CampaignEditPage, { id: 'k1' });
    http.expectOne('/api/v1/admin/campaigns/k1').flush(campaign({ status: 'Active' }));
    lookups(http);
    await stable();
    expect(root.querySelector<HTMLSelectElement>('#campaign-category')!.disabled).toBe(true);
    expect(root.querySelector<HTMLSelectElement>('#campaign-corporate')!.disabled).toBe(true);
    expect(root.querySelector<HTMLInputElement>('#campaign-title')!.value).toBe('Novruz süfrəsi');
  });
});
