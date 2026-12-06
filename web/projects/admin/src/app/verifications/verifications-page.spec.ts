import { render, typeInto } from '../testing/render';
import { category, verification } from '../testing/fixtures';
import { VerificationsPage } from './verifications-page';

const LIST = '/api/v1/admin/verifications';

describe('VerificationsPage', () => {
  it('gözləyən sorğular və kateqoriya filtri', async () => {
    const { http, root, stable } = await render(VerificationsPage);
    http
      .expectOne('/api/v1/admin/categories?includeDeleted=false&page=1&pageSize=50')
      .flush({ items: [category(), category({ id: 'c0', name: 'Hamı', isOpen: true })], total: 2 });
    http.expectOne(`${LIST}?status=Pending&page=1&pageSize=50`).flush({ items: [verification()], total: 1 });
    await stable();
    const options = [...root.querySelectorAll('#filter-category option')].map((o) => o.textContent);
    expect(options).toEqual(['Hamısı', 'Tələbə']);
    expect(root.querySelector('tbody tr')?.textContent).toContain('aysel@mail.az');
    expect(root.querySelector('tbody tr')?.textContent).toContain('Gözləyir');

    typeInto(root, 'filter-category', 'c1');
    http.expectOne(`${LIST}?status=Pending&categoryId=c1&page=1&pageSize=50`).flush({ items: [], total: 0 });
    typeInto(root, 'filter-status', '');
    http.expectOne(`${LIST}?categoryId=c1&page=1&pageSize=50`).flush({ items: [], total: 0 });
    await stable();
    expect(root.textContent).toContain('Bu filtrə uyğun sorğu yoxdur.');
  });
});
