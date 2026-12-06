import { buttonNamed, check, render, typeInto } from '../testing/render';
import { category } from '../testing/fixtures';
import { CategoryEditPage } from './category-edit-page';

const submit = (root: HTMLElement) => root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));

describe('CategoryEditPage', () => {
  it('yeni kateqoriya: sahə konstruktoru ilə Select sahəsi və Months etibarlılığı qurulur', async () => {
    const { http, root, stable } = await render(CategoryEditPage);
    submit(root);
    await stable();
    expect(root.querySelector('#cat-name-error')?.textContent).toBe('Ad yazın.');
    http.expectNone({ method: 'POST' });

    typeInto(root, 'cat-name', 'Könüllü');
    typeInto(root, 'cat-code', 'volunteer');
    typeInto(root, 'cat-color', '#e8475f');
    buttonNamed(root, 'Sahə əlavə et').click();
    await stable();
    typeInto(root, 'field-0-label', 'Təşkilat');
    typeInto(root, 'field-0-key', 'organization');
    typeInto(root, 'field-0-type', 'Select');
    await stable();
    typeInto(root, 'field-0-options', 'ASAN\nDOST');
    buttonNamed(root, 'Alt növ əlavə et').click();
    await stable();
    typeInto(root, 'subtype-0-code', 'youth');
    typeInto(root, 'subtype-0-name', 'Gənc');
    (root.querySelector('#validity-Months') as HTMLInputElement).click();
    await stable();
    typeInto(root, 'validity-months', '6');
    await stable();
    submit(root);
    await stable();

    const req = http.expectOne({ method: 'POST', url: '/api/v1/admin/categories' });
    expect(req.request.body.code).toBe('volunteer');
    expect(req.request.body.verification.fields).toEqual([
      { key: 'organization', label: 'Təşkilat', type: 'Select', required: true, options: ['ASAN', 'DOST'] },
    ]);
    expect(req.request.body.verification.subtypes).toEqual([{ code: 'youth', name: 'Gənc' }]);
    expect(req.request.body.verification.validity).toEqual({ type: 'Months', months: 6 });
    req.flush({ code: 'category_code_taken' }, { status: 409, statusText: 'Conflict' });
    await stable();
    expect(root.querySelector('form .error')?.textContent).toBe('Bu kodla kateqoriya artıq var.');
  });

  it('mövcud kateqoriya: yüklənir, açıq edildikdə təsdiq bölməsi gizlənir və PUT göndərilir', async () => {
    const { http, root, stable } = await render(CategoryEditPage, { id: 'c1' });
    http.expectOne('/api/v1/admin/categories/c1').flush(category());
    await stable();
    expect(root.querySelector<HTMLInputElement>('#cat-name')!.value).toBe('Tələbə');
    expect(root.querySelector<HTMLTextAreaElement>('#field-0-options')!.value).toBe('BDU\nADA');
    expect(root.querySelector<HTMLInputElement>('#validity-FixedDate')!.checked).toBe(true);
    expect(root.querySelector<HTMLInputElement>('#cat-pool-spend')!.value).toBe('5,00');

    check(root, 'cat-open', true);
    await stable();
    expect(root.querySelector('#fields-title')).toBeNull();
    submit(root);
    await stable();
    const req = http.expectOne({ method: 'PUT', url: '/api/v1/admin/categories/c1' });
    expect(req.request.body.isOpen).toBe(true);
    expect(req.request.body.verification).toBeNull();
    expect(req.request.body.limits.poolSpendPerDayQepik).toBe(500);
  });
});
