import { report } from '../testing/fixtures';
import { answerPrompt, buttonNamed, render, typeInto } from '../testing/render';
import { ReportsPage } from './reports-page';

describe('ReportsPage', () => {
  it('açıq şikayətlər növbəsi; həll et qeydlə göndərilir və sətir yenilənir', async () => {
    const { http, root, stable } = await render(ReportsPage);
    const list = http.expectOne((r) => r.url === '/api/v1/admin/reports');
    expect(list.request.params.get('status')).toBe('Open');
    list.flush({ items: [report()], total: 1 });
    await stable();
    expect(root.querySelector('tbody')?.textContent).toContain('Nar Kafe');

    buttonNamed(root, 'Həll et').click();
    await answerPrompt(stable, 'Biznesə xəbərdarlıq edildi', 'Həll olundu');
    const req = http.expectOne({ method: 'POST', url: '/api/v1/admin/reports/r1/resolve' });
    expect(req.request.body).toEqual({ note: 'Biznesə xəbərdarlıq edildi' });
    req.flush(report({ status: 'Resolved', reviewNote: 'Biznesə xəbərdarlıq edildi' }));
    await stable();
    expect(root.querySelector('.notice')?.textContent).toBe('Şikayət həll olundu.');
    expect(root.querySelector('tbody')?.textContent).toContain('Həll olunub');
    expect(buttonNamed(root, 'Həll et')).toBeUndefined();
  });

  it('artıq baxılmış şikayət xətası göstərilir; status filtri yenidən yükləyir', async () => {
    const { http, root, stable } = await render(ReportsPage);
    http.expectOne((r) => r.url === '/api/v1/admin/reports').flush({ items: [report()], total: 1 });
    await stable();
    buttonNamed(root, 'Rədd et').click();
    await answerPrompt(stable, 'Əsassız', 'Rədd et');
    http.expectOne('/api/v1/admin/reports/r1/dismiss').flush({ code: 'report_already_reviewed' }, { status: 409, statusText: 'Conflict' });
    await stable();
    expect(root.querySelector('.error')?.textContent).toContain('artıq baxılıb');

    typeInto(root, 'report-status', '');
    const all = http.expectOne((r) => r.url === '/api/v1/admin/reports');
    expect(all.request.params.has('status')).toBe(false);
    all.flush({ items: [], total: 0 });
    await stable();
    expect(root.textContent).toContain('Bu filtrə uyğun şikayət yoxdur.');
  });
});
