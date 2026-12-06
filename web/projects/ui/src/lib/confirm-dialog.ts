import { Dialog, DialogRef, DIALOG_DATA } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Button } from './button';

export interface ConfirmOptions {
  title: string;
  message: string;
  /** Əməliyyatın adı ("Geri al"), heç vaxt "OK". */
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
}

/** Təsdiq dialoqu (CDK dialog: fokus tələsi və qaytarılması). Yalnız dağıdıcı və pul hərəkət etdirən əməliyyatlar üçün. */
@Component({
  selector: 'qn-confirm-dialog',
  imports: [Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'qn-dialog' },
  template: `
    <h2 id="qn-confirm-title">{{ data.title }}</h2>
    <p id="qn-confirm-message">{{ data.message }}</p>
    <div class="actions">
      <button qnButton variant="ghost" type="button" (click)="ref.close(false)">{{ data.cancelLabel ?? 'İmtina' }}</button>
      <button qnButton [variant]="data.danger ? 'danger' : 'primary'" type="button" (click)="ref.close(true)">{{ data.confirmLabel }}</button>
    </div>
  `,
  styles: `
    :host {
      display: block;
      max-width: 28rem;
      padding: var(--qn-space-5);
      border-radius: var(--qn-radius-lg);
      background: var(--qn-color-surface-raised);
      box-shadow: var(--qn-shadow-2);
    }
    h2 {
      margin-top: 0;
      font-size: var(--qn-font-size-h3);
    }
    .actions {
      display: flex;
      justify-content: flex-end;
      gap: var(--qn-space-3);
    }
  `,
})
export class ConfirmDialogView {
  protected readonly data = inject<ConfirmOptions>(DIALOG_DATA);
  protected readonly ref = inject<DialogRef<boolean>>(DialogRef);
}

@Injectable({ providedIn: 'root' })
export class ConfirmDialog {
  private readonly dialog = inject(Dialog);

  /** İstifadəçi təsdiq edərsə true; bağlayarsa (Esc, imtina) false. */
  async confirm(options: ConfirmOptions): Promise<boolean> {
    const ref = this.dialog.open<boolean, ConfirmOptions>(ConfirmDialogView, {
      data: options,
      role: 'alertdialog',
      ariaLabelledBy: 'qn-confirm-title',
      ariaDescribedBy: 'qn-confirm-message',
    });
    return (await firstValueFrom(ref.closed)) === true;
  }
}
