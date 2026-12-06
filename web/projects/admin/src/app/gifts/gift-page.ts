import { ChangeDetectionStrategy, Component, effect, inject, input, untracked } from '@angular/core';
import { LowerCasePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Button, ConfirmDialog } from '@qonaqet/ui';
import { formatBakuDateTime, formatQepik } from '@qonaqet/util';
import { EXPIRY_ACTION, GIFT_STATUS, GIFT_THEME, LIVE_STATUSES } from './labels';
import { GiftStore } from './gifts.store';

/**
 * Hədiyyə (E18-T03): bütün vəziyyət, göndərən və alıcı (yalnız admin), emailin yenidən göndərilməsi və istifadə olunmamış qalığın refundu.
 * Link token-i və qısa kod heç vaxt göstərilmir.
 */
@Component({
  selector: 'qn-gift-page',
  imports: [Button, LowerCasePipe, RouterLink],
  providers: [GiftStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './gift-page.html',
  styleUrls: ['../page.css'],
})
export class GiftPage {
  readonly id = input.required<string>();

  protected readonly store = inject(GiftStore);
  private readonly confirm = inject(ConfirmDialog);
  protected readonly statusLabels = GIFT_STATUS;
  protected readonly themeLabels = GIFT_THEME;
  protected readonly expiryLabels = EXPIRY_ACTION;
  protected readonly live = LIVE_STATUSES;
  protected readonly format = formatBakuDateTime;
  protected readonly money = formatQepik;

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => void this.store.load(id));
    });
  }

  protected async resend(): Promise<void> {
    const gift = this.store.gift()!;
    const ok = await this.confirm.confirm({
      title: 'Email yenidən göndərilsin?',
      message: `${gift.recipientEmail} ünvanına yeni link göndəriləcək. Köhnə link (göndərənin paylaşdığı da) işləməyəcək.`,
      confirmLabel: 'Emaili göndər',
    });
    if (ok) await this.store.resendEmail();
  }

  protected async refund(): Promise<void> {
    const gift = this.store.gift()!;
    const reason = await this.confirm.prompt({
      title: 'Qalıq refund edilsin?',
      message: `${this.money(gift.remainingQepik)} ödəyiciyə qaytarılacaq, hədiyyə artıq istifadə oluna bilməyəcək. Bu geri qaytarılmır.`,
      confirmLabel: `${this.money(gift.remainingQepik)} refund et`,
      danger: true,
      reasonLabel: 'Səbəb',
      reasonHint: 'Audit log-a yazılır.',
    });
    if (reason) await this.store.refund(reason);
  }
}
