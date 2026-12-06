import { TestBed } from '@angular/core/testing';
import { ConfirmDialog } from './confirm-dialog';

const flush = () => new Promise((resolve) => setTimeout(resolve));

describe('ConfirmDialog', () => {
  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((e) => e.remove()));

  it('əməliyyat adı ilə düymə göstərir və təsdiqdə true qaytarır', async () => {
    const dialog = TestBed.inject(ConfirmDialog);
    const result = dialog.confirm({ title: 'Təhvili geri al?', message: '2 × Çay', confirmLabel: 'Geri al', danger: true });
    await flush();
    TestBed.tick();

    const container = document.querySelector('[role="alertdialog"]')!;
    expect(container.getAttribute('aria-labelledby')).toBe('qn-confirm-title');
    const buttons = [...container.querySelectorAll('button')];
    expect(buttons.map((b) => b.textContent?.trim())).toEqual(['İmtina', 'Geri al']);
    expect(buttons[1].classList).toContain('qn-button--danger');

    buttons[1].click();
    await expect(result).resolves.toBe(true);
  });

  it('imtina false qaytarır', async () => {
    const dialog = TestBed.inject(ConfirmDialog);
    const result = dialog.confirm({ title: 'Silinsin?', message: '', confirmLabel: 'Sil' });
    await flush();
    TestBed.tick();
    (document.querySelector('[role="alertdialog"] button') as HTMLButtonElement).click();
    await expect(result).resolves.toBe(false);
  });

  it('prompt: boş səbəblə təsdiq düyməsi bağlıdır, səbəb trim olunub qaytarılır', async () => {
    const dialog = TestBed.inject(ConfirmDialog);
    const result = dialog.prompt({ title: 'Rədd edilsin?', message: 'Sorğu', confirmLabel: 'Rədd et', reasonLabel: 'Səbəb' });
    await flush();
    TestBed.tick();
    const container = document.querySelector('[role="alertdialog"]')!;
    const confirm = [...container.querySelectorAll('button')].at(-1)!;
    expect(confirm.hasAttribute('disabled')).toBe(true);
    const textarea = container.querySelector('textarea')!;
    textarea.value = '  Sənəd oxunmur  ';
    textarea.dispatchEvent(new Event('input'));
    TestBed.tick();
    expect(confirm.hasAttribute('disabled')).toBe(false);
    confirm.click();
    await expect(result).resolves.toBe('Sənəd oxunmur');
  });

  it('prompt: imtina null qaytarır', async () => {
    const dialog = TestBed.inject(ConfirmDialog);
    const result = dialog.prompt({ title: 'Silinsin?', message: '', confirmLabel: 'Sil', reasonLabel: 'Səbəb' });
    await flush();
    TestBed.tick();
    (document.querySelector('[role="alertdialog"] button') as HTMLButtonElement).click();
    await expect(result).resolves.toBeNull();
  });
});
