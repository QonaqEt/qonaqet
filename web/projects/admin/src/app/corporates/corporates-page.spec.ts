import { buttonNamed, render, typeInto } from '../testing/render';
import { CorporatesPage, validateCorporate } from './corporates-page';

const corp = { id: 'co1', name: 'Kapital', voen: '1234567890', contactEmail: 'hr@kapital.az', brandColor: null, logoFileId: null };

describe('CorporatesPage', () => {
  it('yeni şirkət yaradır və istifadəçi bağlayır', async () => {
    const { http, root, stable } = await render(CorporatesPage);
    http.expectOne('/api/v1/admin/corporates').flush([]);
    await stable();
    expect(root.textContent).toContain('Hələ şirkət yoxdur.');

    buttonNamed(root, 'Yeni şirkət').click();
    await stable();
    typeInto(root, 'corporate-name', 'Kapital');
    typeInto(root, 'corporate-voen', '1234567890');
    typeInto(root, 'corporate-email', 'hr@kapital.az');
    await stable();
    buttonNamed(root, 'Saxla').click();
    const create = http.expectOne({ method: 'POST', url: '/api/v1/admin/corporates' });
    expect(create.request.body).toEqual({ name: 'Kapital', voen: '1234567890', contactEmail: 'hr@kapital.az', brandColor: null, logoFileId: null });
    create.flush(corp);
    await stable();
    expect(root.querySelector('tbody tr')!.textContent).toContain('Kapital');

    buttonNamed(root, 'İstifadəçi bağla').click();
    await stable();
    typeInto(root, 'assign-email', 'Nermin@Kapital.az');
    await stable();
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    const assign = http.expectOne({ method: 'POST', url: '/api/v1/admin/corporates/co1/users' });
    expect(assign.request.body).toEqual({ email: 'nermin@kapital.az' });
    assign.flush({ code: 'user_not_found' }, { status: 404, statusText: 'Not Found' });
    await stable();
    expect(root.querySelector('form .error')?.textContent).toBeTruthy();
  });

  it('validateCorporate', () => {
    expect(Object.keys(validateCorporate({ name: '', voen: '12', contactEmail: 'x', brandColor: 'red' })).sort())
      .toEqual(['brandColor', 'contactEmail', 'name', 'voen']);
  });
});
