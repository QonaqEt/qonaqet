import { formatQepik } from '@qonaqet/util';
import { answerPrompt, buttonNamed, render, typeInto } from '../testing/render';
import { gift } from '../testing/fixtures';
import { GiftPage } from './gift-page';
import { GiftsPage } from './gifts-page';

const BASE = '/api/v1/admin/gifts';

describe('GiftsPage', () => {
  it('email ilə axtarır', async () => {
    const { http, root, stable } = await render(GiftsPage);
    http.expectOne(`${BASE}?includeDeleted=false&page=1&pageSize=50`).flush({ items: [], total: 0 });
    typeInto(root, 'gift-query', 'ana@mail.az');
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    http.expectOne(`${BASE}?query=ana@mail.az&includeDeleted=false&page=1&pageSize=50`).flush({ items: [gift()], total: 1 });
    await stable();
    const row = root.querySelector('tbody tr')!.textContent!;
    expect(row).toContain('kamal@mail.az');
    expect(row).toContain('Qismən istifadə olunub');
  });
});

describe('GiftPage', () => {
  async function open() {
    const ctx = await render(GiftPage, { id: 'g1' });
    ctx.http.expectOne(`${BASE}/g1`).flush(gift());
    await ctx.stable();
    return ctx;
  }

  it('emaili yenidən göndərir (təsdiqlə)', async () => {
    const { http, root, stable } = await open();
    expect(root.querySelector('dl')?.textContent).toContain('ana@mail.az');
    buttonNamed(root, 'Emaili yenidən göndər').click();
    await stable();
    buttonNamed(document.querySelector('[role="alertdialog"]')!, 'Emaili göndər').click();
    await stable();
    http.expectOne({ method: 'POST', url: `${BASE}/g1/resend-email` }).flush(gift());
    await stable();
    expect(root.querySelector('.notice')?.textContent).toContain('Köhnə link artıq işləmir');
  });

  it('refund: səbəb, Idempotency-Key və təkrar cəhddə eyni açar', async () => {
    const { http, root, stable } = await open();
    buttonNamed(root, 'Qalığı refund et').click();
    await answerPrompt(stable, 'Alıcı xaricdədir', `${formatQepik(1000)} refund et`);
    const first = http.expectOne({ method: 'POST', url: `${BASE}/g1/refund` });
    expect(first.request.body).toEqual({ reason: 'Alıcı xaricdədir' });
    const key = first.request.headers.get('Idempotency-Key');
    expect(key).toBeTruthy();
    first.flush(null, { status: 0, statusText: 'Unknown Error' });
    await stable();
    expect(root.querySelector('.error')?.textContent).toContain('Serverə qoşulmaq olmadı');

    buttonNamed(root, 'Qalığı refund et').click();
    await answerPrompt(stable, 'Alıcı xaricdədir', `${formatQepik(1000)} refund et`);
    const retry = http.expectOne({ method: 'POST', url: `${BASE}/g1/refund` });
    expect(retry.request.headers.get('Idempotency-Key')).toBe(key);
    retry.flush(gift({ status: 'Refunded', remainingQepik: 1000, refundedQepik: 1000, canRefund: false, canResendEmail: false }));
    await stable();
    expect(root.querySelector('.notice')?.textContent).toBe('Refund edildi.');
    expect(buttonNamed(root, 'Qalığı refund et')).toBeUndefined();
    expect(root.textContent).toContain('Refund olunub');
  });
});
