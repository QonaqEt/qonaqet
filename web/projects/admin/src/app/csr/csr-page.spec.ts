import { render } from '../testing/render';
import { CampaignReportPage } from './campaign-report-page';
import { CsrPage } from './csr-page';

describe('CSR', () => {
  it('kampaniyalar siyahısı: məqsədə irəliləyiş və eksklüziv bitmə günü', async () => {
    const { http, root, stable } = await render(CsrPage);
    http.expectOne('/api/v1/corporate/campaigns').flush([
      { id: 'k1', title: 'Novruz süfrəsi', status: 'Active', startsAt: '2026-03-01T20:00:00Z', endsAt: '2026-03-31T20:00:00Z', goalQepik: 100000, raisedQepik: 25000 },
    ]);
    await stable();
    const row = root.querySelector('tbody tr')!.textContent!.replace(/\s+/g, ' ');
    expect(row).toContain('Novruz süfrəsi');
    expect(row).toContain('31.03.2026');
    expect(row).not.toContain('01.04.2026');
    expect(row).toContain('(25%)');
  });

  it('kampaniya hesabatı yalnız aqreqatlardır; CSV endirilir', async () => {
    const { http, root, stable } = await render(CampaignReportPage, { id: 'k1' });
    http.expectOne('/api/v1/corporate/campaigns/k1/report').flush({
      campaignId: 'k1', title: 'Novruz süfrəsi', status: 'Ended', startsAt: '2026-03-01T20:00:00Z', endsAt: '2026-03-31T20:00:00Z',
      goalQepik: 100000, raisedQepik: 100000, donations: 12, treatsFunded: 230, treatsValueQepik: 98000,
    });
    await stable();
    expect(root.querySelector('dl.stats')?.textContent?.replace(/\s+/g, ' ')).toContain('Qonaq edilən insanlar230');
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    [...root.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'CSV endir')!.click();
    await stable();
    http.expectOne('/api/v1/corporate/campaigns/k1/report.csv').flush(new Blob(['a,b']));
    await stable();
    expect(click).toHaveBeenCalled();
    click.mockRestore();
  });
});
