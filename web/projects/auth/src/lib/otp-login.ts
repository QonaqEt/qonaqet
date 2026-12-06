import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from './auth.service';

type Step = 'email' | 'code' | 'name';

/** ProblemDetails `code` → istifadəçiyə mətn. */
export function loginErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const code = (error.error as { code?: string } | null)?.code;
    if (code === 'otp_invalid') return 'Kod yanlışdır və ya vaxtı bitib.';
    if (error.status === 429) return 'Çox cəhd oldu. Bir az sonra yenidən yoxlayın.';
    if (error.status === 400) return 'Məlumatı yoxlayın.';
    if (error.status === 0) return 'Serverə qoşulmaq olmadı.';
  }
  return 'Xəta baş verdi. Yenidən cəhd edin.';
}

/**
 * Email + 6 rəqəmli kod ilə giriş (yeni istifadəçidə ad addımı). Yalnız skeletdir:
 * son vizual dizayn UI qaydalarından sonra gəlir.
 */
@Component({
  selector: 'qn-otp-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="login" aria-labelledby="qn-login-title">
      <h1 id="qn-login-title">Daxil ol</h1>
      @switch (step()) {
        @case ('email') {
          <form (submit)="submitEmail($event)">
            <label for="qn-login-email">Email</label>
            <input id="qn-login-email" name="email" type="email" autocomplete="email" required
              [value]="email()" (input)="email.set(value($event))" />
            <button type="submit" [disabled]="busy()">Kod göndər</button>
          </form>
        }
        @case ('code') {
          <form (submit)="submitCode($event)">
            <p>{{ email() }} ünvanına 6 rəqəmli kod göndərdik.</p>
            <label for="qn-login-code">Kod</label>
            <input id="qn-login-code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6"
              pattern="[0-9]{6}" required [value]="code()" (input)="code.set(value($event))" />
            <button type="submit" [disabled]="busy()">Təsdiqlə</button>
            <button type="button" [disabled]="busy()" (click)="back()">Email-i dəyiş</button>
          </form>
        }
        @case ('name') {
          <form (submit)="submitName($event)">
            <label for="qn-login-name">Adınız</label>
            <input id="qn-login-name" name="firstName" autocomplete="given-name" required
              [value]="firstName()" (input)="firstName.set(value($event))" />
            <button type="submit" [disabled]="busy()">Davam et</button>
          </form>
        }
      }
      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }
    </section>
  `,
  styles: `
    .login {
      max-width: 24rem;
      margin: 3rem auto;
      padding: 1.5rem;
    }
    form {
      display: grid;
      gap: 0.75rem;
    }
    .error {
      color: var(--qn-color-brand-nar);
    }
  `,
})
export class OtpLogin {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly step = signal<Step>('email');
  protected readonly email = signal('');
  protected readonly code = signal('');
  protected readonly firstName = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected submitEmail(event: Event): Promise<void> {
    event.preventDefault();
    return this.run(async () => {
      await this.auth.sendOtp(this.email());
      this.code.set('');
      this.step.set('code');
    });
  }

  protected submitCode(event: Event): Promise<void> {
    event.preventDefault();
    return this.run(async () => {
      const result = await this.auth.verifyOtp(this.email(), this.code());
      if (result.profileCompleted) await this.done();
      else this.step.set('name');
    });
  }

  protected submitName(event: Event): Promise<void> {
    event.preventDefault();
    return this.run(async () => {
      await this.auth.updateFirstName(this.firstName());
      await this.done();
    });
  }

  protected back(): void {
    this.error.set(null);
    this.step.set('email');
  }

  private async done(): Promise<void> {
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    // Yalnız app daxili yol (açıq yönləndirmə yoxdur).
    const target = returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('//') ? returnUrl : '/';
    await this.router.navigateByUrl(target);
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await action();
    } catch (error) {
      this.error.set(loginErrorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
