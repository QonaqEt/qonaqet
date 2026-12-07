import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { AuthApi, PublicGiftsApi } from '@qonaqet/api-client';
import { Button } from '@qonaqet/ui';
import { firstValueFrom } from 'rxjs';
import { giftErrorMessage } from './gift.store';

type Step = 'start' | 'email' | 'code' | 'done';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE = /^\d{6}$/;

/**
 * "Hesabıma əlavə et": email OTP ilə giriş və hədiyyəni hesaba bağlamaq.
 * Sessiya saxlanılmır: token yalnız bu iki sorğu üçün istifadə olunur, sonra çıxış edilir (landing-də hesab yoxdur).
 */
@Component({
  selector: 'qn-claim-to-account',
  imports: [Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="claim" aria-labelledby="claim-title">
      <h2 id="claim-title" i18n>Hesabıma əlavə et</h2>
      @switch (step()) {
        @case ('start') {
          <p i18n>Hədiyyəni QONAQET hesabınıza əlavə edin: tətbiqdə "Hədiyyələrim" bölməsində görünəcək. Bu link də işləməyə davam edəcək.</p>
          <button qnButton type="button" (click)="step.set('email')" i18n>Hesabıma əlavə et</button>
        }
        @case ('email') {
          <form (submit)="sendCode($event)" novalidate>
            <div class="field">
              <label for="claim-email" i18n>Email</label>
              <input id="claim-email" name="email" type="email" autocomplete="email" required
                [value]="email()" (input)="email.set(value($event))"
                [attr.aria-invalid]="fieldError() ? 'true' : null" aria-describedby="claim-email-hint claim-error" />
              <small id="claim-email-hint" i18n>Bu ünvana 6 rəqəmli kod göndərəcəyik.</small>
            </div>
            <button qnButton type="submit" [loading]="busy()" i18n>Kod göndər</button>
          </form>
        }
        @case ('code') {
          <form (submit)="verify($event)" novalidate>
            <div class="field">
              <label for="claim-code" i18n>Kod</label>
              <input id="claim-code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required
                [value]="code()" (input)="code.set(value($event))"
                [attr.aria-invalid]="fieldError() ? 'true' : null" aria-describedby="claim-code-hint claim-error" />
              <small id="claim-code-hint" i18n>{{ email() }} ünvanına göndərilən 6 rəqəmli kod.</small>
            </div>
            <div class="actions">
              <button qnButton type="submit" [loading]="busy()" i18n>Təsdiqlə</button>
              <button qnButton variant="ghost" type="button" [disabled]="busy()" (click)="changeEmail()" i18n>Email-i dəyiş</button>
            </div>
          </form>
        }
        @case ('done') {
          <p class="done" role="status" i18n>Hədiyyə hesabınıza əlavə olundu. Tətbiqdə "Hədiyyələrim" bölməsində görəcəksiniz.</p>
        }
      }
      <p id="claim-error" class="error" role="alert">{{ error() }}</p>
    </section>
  `,
  styles: `
    .claim {
      display: grid;
      gap: var(--qn-space-3);
    }
    h2 {
      margin: 0;
      font-size: 1.5rem;
    }
    p {
      margin: 0;
    }
    form {
      display: grid;
      gap: var(--qn-space-4);
      max-width: 24rem;
    }
    .field {
      display: grid;
      gap: var(--qn-space-1);
    }
    label {
      font-weight: 600;
    }
    input {
      min-height: 2.75rem;
      padding: var(--qn-space-2) var(--qn-space-3);
      border: 1px solid var(--qn-color-border-strong);
      border-radius: var(--qn-radius-sm);
      background: var(--qn-color-surface-raised);
      color: var(--qn-color-text-default);
      font: inherit;
    }
    input:focus-visible {
      outline: 2px solid var(--qn-color-focus-ring);
      outline-offset: 2px;
    }
    small {
      color: var(--qn-color-text-muted);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--qn-space-3);
    }
    .error {
      color: var(--qn-color-status-danger);
    }
    .error:empty {
      display: none;
    }
    .done {
      color: var(--qn-color-status-success);
      font-weight: 600;
    }
  `,
})
export class ClaimToAccount {
  private readonly auth = inject(AuthApi);
  private readonly gifts = inject(PublicGiftsApi);

  readonly token = input.required<string>();
  readonly claimed = output<void>();

  protected readonly step = signal<Step>('start');
  protected readonly email = signal('');
  protected readonly code = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly fieldError = signal(false);

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected async sendCode(event: Event): Promise<void> {
    event.preventDefault();
    const email = this.email().trim().toLowerCase();
    if (!EMAIL.test(email)) {
      this.fail('Düzgün email daxil edin.');
      return;
    }
    await this.run(async () => {
      await firstValueFrom(this.auth.sendOtp({ email }));
      this.email.set(email);
      this.code.set('');
      this.step.set('code');
    });
  }

  protected async verify(event: Event): Promise<void> {
    event.preventDefault();
    const code = this.code().trim();
    if (!CODE.test(code)) {
      this.fail('Kod 6 rəqəmdən ibarətdir.');
      return;
    }
    await this.run(async () => {
      const session = await firstValueFrom(this.auth.verifyOtp({ email: this.email(), code }));
      const headers = { Authorization: `Bearer ${session.tokens.accessToken}` };
      try {
        await firstValueFrom(this.gifts.claim({ token: this.token() }, { headers }));
      } finally {
        // Landing-də sessiya saxlanılmır: refresh token dərhal ləğv olunur.
        firstValueFrom(this.auth.logout({ refreshToken: session.tokens.refreshToken }, { headers })).catch(() => undefined);
      }
      this.step.set('done');
      this.claimed.emit();
    });
  }

  protected changeEmail(): void {
    this.error.set('');
    this.fieldError.set(false);
    this.step.set('email');
  }

  private fail(message: string): void {
    this.fieldError.set(true);
    this.error.set(message);
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    this.fieldError.set(false);
    try {
      await action();
    } catch (error) {
      this.error.set(giftErrorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
