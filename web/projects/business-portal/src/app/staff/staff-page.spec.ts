import type { StaffMemberDto } from '@qonaqet/api-client';
import { buttonNamed, renderWithBusiness, typeInto } from '../business/render';
import { StaffPage } from './staff-page';

const BASE = '/api/v1/business/b1/staff';
const member = (over: Partial<StaffMemberDto> = {}): StaffMemberDto => ({
  userId: 'u1',
  email: 'sahib@mail.az',
  firstName: 'Leyla',
  lastName: 'Əliyeva',
  role: 'Owner',
  addedAt: '2026-11-01T08:00:00Z',
  ...over,
});

async function render(members: StaffMemberDto[]) {
  const ctx = await renderWithBusiness(StaffPage);
  (await vi.waitFor(() => ctx.http.expectOne(BASE))).flush(members);
  await ctx.stable();
  return ctx;
}

describe('StaffPage', () => {
  it('sahib əvvəldə; sahibi çıxarmaq düyməsi yoxdur', async () => {
    const { root } = await render([member({ userId: 'u2', email: 'isci@mail.az', role: 'Staff', firstName: null, lastName: null }), member()]);
    const rows = [...root.querySelectorAll('tbody tr')];
    expect(rows[0].textContent).toContain('Sahib');
    expect(rows[0].querySelector('button')).toBeNull();
    expect(rows[1].textContent).toContain('isci@mail.az');
    expect(rows[1].querySelector('button')?.getAttribute('aria-label')).toBe('Çıxar: isci@mail.az');
  });

  it('dəvət: emaili yoxlayır, server xətasını sahənin altında göstərir, uğurda siyahıya əlavə edir', async () => {
    const { http, root, stable } = await render([member()]);
    expect(root.textContent).toContain('Hələ işçi yoxdur.');
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await stable();
    expect(root.querySelector('#staff-email-error')?.textContent).toBe('Email yazın.');
    http.expectNone({ method: 'POST', url: BASE });

    typeInto(root, 'staff-email', ' Yeni@Mail.az ');
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    const first = http.expectOne({ method: 'POST', url: BASE });
    expect(first.request.body).toEqual({ email: 'yeni@mail.az' });
    first.flush({ code: 'staff_account_not_found' }, { status: 404, statusText: 'Not Found' });
    await stable();
    expect(root.querySelector('#staff-email-error')?.textContent).toContain('qeydiyyatdan keçməlidir');

    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    http.expectOne({ method: 'POST', url: BASE }).flush(member({ userId: 'u3', email: 'yeni@mail.az', role: 'Staff', addedAt: '2026-12-06T08:00:00Z' }));
    await stable();
    expect(root.querySelector('.notice')?.textContent).toBe('Əlavə olundu: yeni@mail.az');
    expect(root.querySelector<HTMLInputElement>('#staff-email')!.value).toBe('');
    expect(root.querySelectorAll('tbody tr').length).toBe(2);
  });

  it('çıxarma təsdiq istəyir və DELETE göndərir', async () => {
    const { http, root, stable } = await render([member(), member({ userId: 'u2', email: 'isci@mail.az', role: 'Staff' })]);
    buttonNamed(root, 'Çıxar').click();
    await stable();
    const dialog = document.querySelector('[role="alertdialog"]')!;
    expect(dialog.textContent).toContain('isci@mail.az');
    buttonNamed(dialog, 'Çıxar').click();
    await stable();
    http.expectOne({ method: 'DELETE', url: `${BASE}/u2` }).flush(null, { status: 204, statusText: 'No Content' });
    await stable();
    expect(root.querySelector('.notice')?.textContent).toBe('Çıxarıldı: isci@mail.az');
    expect(root.querySelectorAll('tbody tr').length).toBe(1);
  });
});
