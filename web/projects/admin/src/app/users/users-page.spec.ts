import { answerPrompt, buttonNamed, check, render, typeInto } from '../testing/render';
import { user } from '../testing/fixtures';
import { UsersPage } from './users-page';

const LIST = '/api/v1/admin/users';

describe('UsersPage', () => {
  it('axtarış, bloklama (səbəblə) və blokdan çıxarma', async () => {
    const { http, root, stable } = await render(UsersPage);
    http.expectOne(`${LIST}?includeDeleted=false&page=1&pageSize=50`).flush({ items: [], total: 0 });
    await stable();
    expect(root.textContent).toContain('İstifadəçi tapılmadı.');

    typeInto(root, 'user-query', ' leyla@ ');
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    http.expectOne(`${LIST}?query=leyla@&includeDeleted=false&page=1&pageSize=50`).flush({ items: [user({ roles: ['User', 'BusinessOwner'] })], total: 1 });
    await stable();
    expect(root.querySelector('tbody tr')?.textContent).toContain('Biznes sahibi');

    buttonNamed(root, 'Blokla').click();
    await answerPrompt(stable, 'Saxtakarlıq', 'Blokla');
    const block = http.expectOne({ method: 'POST', url: `${LIST}/u1/block` });
    expect(block.request.body).toEqual({ reason: 'Saxtakarlıq' });
    block.flush(null, { status: 204, statusText: 'No Content' });
    await stable();
    http.expectOne(`${LIST}/u1`).flush(user({ isBlocked: true, blockReason: 'Saxtakarlıq' }));
    await stable();
    expect(root.querySelector('tbody tr')?.textContent).toContain('Bloklanıb');

    buttonNamed(root, 'Blokdan çıxar').click();
    http.expectOne({ method: 'POST', url: `${LIST}/u1/unblock` }).flush(null, { status: 204, statusText: 'No Content' });
    await stable();
    http.expectOne(`${LIST}/u1`).flush(user());
    await stable();
    expect(root.querySelector('.notice')?.textContent).toBe('Blokdan çıxarıldı: leyla@mail.az');
  });

  it('silinmiş hesab bərpa olunur; email başqa hesabdadırsa xəta', async () => {
    const { http, root, stable } = await render(UsersPage);
    http.expectOne(`${LIST}?includeDeleted=false&page=1&pageSize=50`).flush({ items: [], total: 0 });
    check(root, 'user-deleted', true);
    http.expectOne(`${LIST}?includeDeleted=true&page=1&pageSize=50`).flush({ items: [user({ isDeleted: true })], total: 1 });
    await stable();
    buttonNamed(root, 'Bərpa et').click();
    http.expectOne({ method: 'POST', url: `${LIST}/u1/restore` }).flush({ code: 'email_taken' }, { status: 409, statusText: 'Conflict' });
    await stable();
    expect(root.querySelector('.error')?.textContent).toContain('başqa aktiv hesab');

    buttonNamed(root, 'Bərpa et').click();
    http.expectOne({ method: 'POST', url: `${LIST}/u1/restore` }).flush(user());
    await stable();
    expect(root.querySelector('tbody tr')?.textContent).toContain('Aktiv');
  });
});
