import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Button, ConfirmDialog } from '@qonaqet/ui';
import { formatBakuDateTime, formatQepik, parseAznToQepik } from '@qonaqet/util';
import { PAYMENT_PURPOSE, PAYMENT_STATUS, REFUND_STATUS } from './labels';
import { PaymentStore } from './payments.store';

/** Ödəniş (E18-T05): provayder məlumatı, refundlar və tam/qismən refund (səbəblə, Idempotency-Key ilə). */
@Component({
  selector: 'qn-payment-page',
  imports: [Button, RouterLink],
  providers: [PaymentStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './payment-page.html',
  styleUrls: ['../page.css'],
})
export class PaymentPage {
  readonly id = input.required<string>();

  protected readonly store = inject(PaymentStore);
  private readonly confirm = inject(ConfirmDialog);
  protected readonly statusLabels = PAYMENT_STATUS;
  protected readonly purposeLabels = PAYMENT_PURPOSE;
  protected readonly refundLabels = REFUND_STATUS;
  protected readonly money = formatQepik;
  protected readonly formatDateTime = formatBakuDateTime;

  protected readonly amount = signal('');
  protected readonly reason = signal('');
  protected readonly submitted = signal(false);
  protected readonly refundable = computed(() => {
    const p = this.store.payment()?.payment;
    return p && (p.status === 'Paid' || p.status === 'PartiallyRefunded') ? p.amountQepik - p.refundedQepik : 0;
  });
  protected readonly errors = computed(() => {
    if (!this.submitted()) return {};
    const e: { amount?: string; reason?: string } = {};
    if (this.amount().trim()) {
      const qepik = parseAznToQepik(this.amount());
      if (qepik === null || qepik <= 0) e.amount = 'Məbləği AZN ilə yazın və ya boş saxlayın (tam refund).';
      else if (qepik > this.refundable()) e.amount = `Ən çox ${formatQepik(this.refundable())}.`;
    }
    if (!this.reason().trim()) e.reason = 'Səbəbi yazın.';
    return e;
  });

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => void this.store.load(id));
    });
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected edit(field: 'amount' | 'reason', value: string): void {
    (field === 'amount' ? this.amount : this.reason).set(value);
    this.store.resetRefund();
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    this.submitted.set(true);
    if (Object.keys(this.errors()).length) return;
    const qepik = this.amount().trim() ? parseAznToQepik(this.amount()) : null;
    const shown = formatQepik(qepik ?? this.refundable());
    const ok = await this.confirm.confirm({
      title: 'Refund edilsin?',
      message: `${shown} ödəyicinin kartına qaytarılacaq (Payriff). Bu geri alınmır.`,
      confirmLabel: `${shown} refund et`,
      danger: true,
    });
    if (!ok) return;
    if (await this.store.refund(qepik, this.reason().trim())) {
      this.amount.set('');
      this.reason.set('');
      this.submitted.set(false);
    }
  }
}
