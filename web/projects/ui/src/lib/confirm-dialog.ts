import { Dialog, DialogRef, DIALOG_DATA } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Button } from './button';

export interface ConfirmOptions {
  title: string;
  message: string;
  /** Əməliyyatın adı ("Geri al"), heç vaxt "OK". */
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  /** Verilibsə dialoq səbəb sahəsi göstərir (məs. silmə və rədd səbəbi); boş səbəblə təsdiq olunmur. */
  reasonLabel?: string;
  reasonHint?: string;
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
    @if (data.reasonLabel) {
      <div class="reason">
        <label for="qn-confirm-reason">{{ data.reasonLabel }}</label>
        <textarea id="qn-confirm-reason" rows="3" maxlength="500" [value]="reason()" (input)="reason.set($any($event.target).value)"
          [attr.aria-describedby]="data.reasonHint ? 'qn-confirm-reason-hint' : null"></textarea>
        @if (data.reasonHint) {
          <p id="qn-confirm-reason-hint" class="hint">{{ data.reasonHint }}</p>
        }
      </div>
    }
    <div class="actions">
      <button qnButton variant="ghost" type="button" (click)="ref.close(false)">{{ data.cancelLabel ?? 'İmtina' }}</button>
      <button qnButton [variant]="data.danger ? 'danger' : 'primary'" type="button" [disabled]="!!data.reasonLabel && !reason().trim()"
        (click)="ref.close(data.reasonLabel ? reason().trim() : true)">{{ data.confirmLabel }}</button>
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
    .reason {
      display: grid;
      gap: var(--qn-space-1);
      margin-bottom: var(--qn-space-4);
    }
    label {
      font-weight: 700;
    }
    textarea {
      padding: var(--qn-space-2) var(--qn-space-3);
      border: 1px solid var(--qn-color-border-strong);
      border-radius: var(--qn-radius-sm);
      background: var(--qn-color-surface-raised);
      color: var(--qn-color-text-default);
      font: inherit;
    }
    .hint {
      margin: 0;
      color: var(--qn-color-text-muted);
      font-size: var(--qn-font-size-caption);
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
  protected readonly ref = inject<DialogRef<boolean | string>>(DialogRef);
  protected readonly reason = signal('');
}

@Injectable({ providedIn: 'root' })
export class ConfirmDialog {
  private readonly dialog = inject(Dialog);

  /** İstifadəçi təsdiq edərsə true; bağlayarsa (Esc, imtina) false. */
  async confirm(options: ConfirmOptions): Promise<boolean> {
    return (await this.open({ ...options, reasonLabel: undefined })) === true;
  }

  /** Səbəb soruşan təsdiq: istifadəçi səbəb yazıb təsdiq edərsə səbəb (trim), əks halda null. */
  async prompt(options: ConfirmOptions & { reasonLabel: string }): Promise<string | null> {
    const result = await this.open(options);
    return typeof result === 'string' && result ? result : null;
  }

  private open(options: ConfirmOptions): Promise<boolean | string | undefined> {
    const ref = this.dialog.open<boolean | string, ConfirmOptions>(ConfirmDialogView, {
      data: options,
      role: 'alertdialog',
      ariaLabelledBy: 'qn-confirm-title',
      ariaDescribedBy: 'qn-confirm-message',
    });
    return firstValueFrom(ref.closed);
  }
}
