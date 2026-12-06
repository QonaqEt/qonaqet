import { answerPrompt, buttonNamed, check, render, typeInto } from '../testing/render';
import { business } from '../testing/fixtures';
import { BusinessesPage } from './businesses-page';

const LIST = '/api/v1/admin/businesses';

describe('BusinessesPage', () => {
  it('müraciəti aktivləşdirir və sırada yeniləyir', async () => {
    const { http, root, stable } = await render(BusinessesPage);
    http.expectOne(`${LIST}?includeDeleted=false&page=1&pageSize=50`).flush({ items: [business()], total: 1 });
    await stable();
    typeInto(root, 'business-status', 'Pending');
    http.expectOne(`${LIST}?status=Pending&includeDeleted=false&page=1&pageSize=50`).flush({ items: [business()], total: 1 });
    await stable();
    expect(root.querySelector('tbody tr')?.textContent).toContain('Müraciət');

    buttonNamed(root, 'Aktivləşdir').click();
    await stable();
    buttonNamed(document.querySelector('[role="alertdialog"]')!, 'Aktivləşdir').click();
    await stable();
    http.expectOne({ method: 'POST', url: `${LIST}/b1/activate` }).flush(business({ status: 'Active' }));
    await stable();
    expect(root.querySelector('.notice')?.textContent).toBe('Aktivləşdirildi: Çayxana');
    expect(buttonNamed(root, 'Dayandır')).toBeTruthy();
  });

  it('dayandırma və silmə səbəb istəyir; silinmiş biznes bərpa olunur', async () => {
    const { http, root, stable } = await render(BusinessesPage);
    http.expectOne(`${LIST}?includeDeleted=false&page=1&pageSize=50`).flush({ items: [business({ status: 'Active' })], total: 1 });
    await stable();
    buttonNamed(root, 'Dayandır').click();
    await answerPrompt(stable, 'Şikayətlər', 'Dayandır');
    const suspend = http.expectOne({ method: 'POST', url: `${LIST}/b1/suspend` });
    expect(suspend.request.body).toEqual({ reason: 'Şikayətlər' });
    suspend.flush(business({ status: 'Suspended' }));
    await stable();

    buttonNamed(root, 'Sil').click();
    await answerPrompt(stable, 'Bağlanıb', 'Sil');
    const del = http.expectOne((r) => r.method === 'DELETE' && r.url === `${LIST}/b1`);
    expect(del.request.params.get('reason')).toBe('Bağlanıb');
    del.flush(null, { status: 204, statusText: 'No Content' });
    await stable();
    http.expectOne(`${LIST}?includeDeleted=false&page=1&pageSize=50`).flush({ items: [], total: 0 });
    await stable();

    check(root, 'business-deleted', true);
    http.expectOne(`${LIST}?includeDeleted=true&page=1&pageSize=50`).flush({ items: [business({ isDeleted: true })], total: 1 });
    await stable();
    expect(root.querySelector('tbody tr')?.textContent).toContain('Silinib');
    buttonNamed(root, 'Bərpa et').click();
    http.expectOne({ method: 'POST', url: `${LIST}/b1/restore` }).flush(null, { status: 204, statusText: 'No Content' });
    await stable();
    http.expectOne(`${LIST}?includeDeleted=true&page=1&pageSize=50`).flush({ items: [business()], total: 1 });
    await stable();
    expect(root.querySelector('.notice')?.textContent).toBe('Bərpa olundu: Çayxana');
  });

  it('təfərrüat açılır, sandbox dəyişdirilir', async () => {
    const { http, root, stable } = await render(BusinessesPage);
    http.expectOne(`${LIST}?includeDeleted=false&page=1&pageSize=50`).flush({ items: [business()], total: 1 });
    await stable();
    buttonNamed(root, 'Çayxana').click();
    await stable();
    expect(root.textContent).toContain('Nizami 1');
    const sandbox = [...root.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')].at(-1)!;
    sandbox.checked = true;
    sandbox.dispatchEvent(new Event('change'));
    const req = http.expectOne({ method: 'PUT', url: `${LIST}/b1/sandbox` });
    expect(req.request.body).toEqual({ isSandbox: true });
    req.flush(business({ isSandbox: true }));
    await stable();
    expect(root.querySelector('tbody th')?.textContent).toContain('Sandbox');
  });
});
