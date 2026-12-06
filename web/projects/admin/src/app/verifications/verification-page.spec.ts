import { answerPrompt, buttonNamed, render, typeInto } from '../testing/render';
import { category, verification } from '../testing/fixtures';
import { VerificationPage } from './verification-page';

const BASE = '/api/v1/admin/verifications/v1';

async function open(item = verification()) {
  const ctx = await render(VerificationPage, { id: 'v1' });
  ctx.http.expectOne(BASE).flush(item);
  await ctx.stable();
  ctx.http.expectOne('/api/v1/admin/categories/c1').flush(category());
  await ctx.stable();
  return ctx;
}

describe('VerificationPage', () => {
  it('sahələri kateqoriya etiketləri ilə göstərir, sənədi blob kimi açır', async () => {
    const { http, root, stable } = await open();
    expect(root.querySelector('dl')?.textContent).toContain('Universitet');
    expect(root.querySelector('dl')?.textContent).toContain('BDU');
    expect(root.querySelector('dl')?.textContent).toContain('Verilib');

    const target = { location: { href: '' }, close: vi.fn() };
    const openSpy = vi.spyOn(window, 'open').mockReturnValue(target as unknown as Window);
    const createObjectURL = vi.fn(() => 'blob:doc');
    Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() });
    buttonNamed(root, 'Sənəd 1-ə bax').click();
    const file = http.expectOne('/api/v1/files/f1');
    expect(file.request.responseType).toBe('blob');
    file.flush(new Blob(['%PDF']));
    await stable();
    expect(target.location.href).toBe('blob:doc');
    openSpy.mockRestore();
  });

  it('təsdiq: əl ilə müddət Bakı gününün sonu kimi göndərilir', async () => {
    const { http, root, stable } = await open();
    typeInto(root, 'valid-until', '2099-09-30');
    buttonNamed(root, 'Təsdiqlə').click();
    await stable();
    const dialog = document.querySelector('[role="alertdialog"]')!;
    expect(dialog.textContent).toContain('aysel@mail.az');
    buttonNamed(dialog, 'Təsdiqlə').click();
    await stable();
    const req = http.expectOne({ method: 'POST', url: `${BASE}/approve` });
    expect(req.request.body).toEqual({ validUntil: '2099-09-30T19:59:59.000Z' });
    req.flush({ ...verification().request, status: 'Approved', validUntil: '2099-09-30T19:59:59Z' });
    await stable();
    expect(root.querySelector('.notice')?.textContent).toBe('Təsdiqləndi.');
    expect(buttonNamed(root, 'Müddəti saxla')).toBeTruthy();
  });

  it('rədd səbəbi göndərilir; artıq baxılıb xətası göstərilir', async () => {
    const { http, root, stable } = await open();
    buttonNamed(root, 'Rədd et').click();
    await answerPrompt(stable, 'Arayış oxunmur', 'Rədd et');
    const req = http.expectOne({ method: 'POST', url: `${BASE}/reject` });
    expect(req.request.body).toEqual({ reason: 'Arayış oxunmur' });
    req.flush({ code: 'verification_already_reviewed' }, { status: 409, statusText: 'Conflict' });
    await stable();
    expect(root.querySelector('.error')?.textContent).toContain('artıq baxılıb');
  });

  it('təsdiqlənmiş sorğuda müddət boşaldılır → müddətsiz', async () => {
    const { http, root, stable } = await open(verification({ status: 'Approved', validUntil: '2027-09-30T19:59:59Z' }));
    expect(root.querySelector<HTMLInputElement>('#valid-until')!.value).toBe('2027-09-30');
    typeInto(root, 'valid-until', '');
    buttonNamed(root, 'Müddəti saxla').click();
    const req = http.expectOne({ method: 'PUT', url: `${BASE}/valid-until` });
    expect(req.request.body).toEqual({ validUntil: null });
    req.flush({ ...verification().request, status: 'Approved', validUntil: null });
    await stable();
    expect(root.querySelector('dl')?.textContent).toContain('Müddətsiz');
  });
});
