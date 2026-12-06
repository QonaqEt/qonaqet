import { answerPrompt, buttonNamed, check, render } from '../testing/render';
import { category } from '../testing/fixtures';
import { CategoriesPage } from './categories-page';

const LIST = '/api/v1/admin/categories';

describe('CategoriesPage', () => {
  it('siyahı, silinmişləri göstər keçidi və bərpa', async () => {
    const { http, root, stable } = await render(CategoriesPage);
    http.expectOne(`${LIST}?includeDeleted=false&page=1&pageSize=50`).flush({ items: [category()], total: 1 });
    await stable();
    expect(root.querySelector('tbody tr')?.textContent).toContain('Tələbə');
    expect(root.querySelector('tbody tr')?.textContent).toContain('Aktiv');

    check(root, 'cat-deleted-toggle', true);
    await stable();
    http.expectOne(`${LIST}?includeDeleted=true&page=1&pageSize=50`).flush({ items: [category({ id: 'c2', name: 'Köhnə', isDeleted: true })], total: 1 });
    await stable();
    expect(root.querySelector('tbody tr')?.textContent).toContain('Silinib');
    expect(buttonNamed(root, 'Sil')).toBeUndefined();

    buttonNamed(root, 'Bərpa et').click();
    http.expectOne({ method: 'POST', url: `${LIST}/c2/restore` }).flush(null, { status: 204, statusText: 'No Content' });
    await stable();
    http.expectOne(`${LIST}?includeDeleted=true&page=1&pageSize=50`).flush({ items: [category({ id: 'c2', name: 'Köhnə' })], total: 1 });
    await stable();
    expect(root.querySelector('.notice')?.textContent).toBe('Bərpa olundu: Köhnə');
  });

  it('silmə səbəb istəyir; istifadədə olan kateqoriya üçün xəta göstərilir', async () => {
    const { http, root, stable } = await render(CategoriesPage);
    http.expectOne(`${LIST}?includeDeleted=false&page=1&pageSize=50`).flush({ items: [category()], total: 1 });
    await stable();
    buttonNamed(root, 'Sil').click();
    await answerPrompt(stable, 'Lazım deyil', 'Sil');
    const req = http.expectOne((r) => r.method === 'DELETE' && r.url === `${LIST}/c1`);
    expect(req.request.params.get('reason')).toBe('Lazım deyil');
    req.flush({ code: 'category_in_use' }, { status: 409, statusText: 'Conflict' });
    await stable();
    expect(root.querySelector('.error')?.textContent).toContain('yalnız deaktiv etmək olar');
  });

  it('xəta vəziyyəti və yenidən cəhd', async () => {
    const { http, root, stable } = await render(CategoriesPage);
    http.expectOne(`${LIST}?includeDeleted=false&page=1&pageSize=50`).flush(null, { status: 500, statusText: 'Error' });
    await stable();
    buttonNamed(root, 'Yenidən cəhd et').click();
    http.expectOne(`${LIST}?includeDeleted=false&page=1&pageSize=50`).flush({ items: [], total: 0 });
    await stable();
    expect(root.textContent).toContain('Kateqoriya yoxdur.');
  });
});
