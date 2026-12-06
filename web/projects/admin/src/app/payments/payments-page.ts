import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { PaymentPurpose, PaymentStatus, RefundStatus } from '@qonaqet/api-client';
import { Button, Pager } from '@qonaqet/ui';
import { formatBakuDateTime, formatQepik } from '@qonaqet/util';
import { PAYMENT_PURPOSE, PAYMENT_STATUS, REFUND_STATUS } from './labels';
import { PaymentsStore } from './payments.store';

/** Ödənişlər və refundlar (E18-T05): siyahılar; refund ödənişin öz səhifəsindədir. */
@Component({
  selector: 'qn-payments-page',
  imports: [Button, Pager, RouterLink],
  providers: [PaymentsStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './payments-page.html',
  styleUrls: ['../page.css'],
})
export class PaymentsPage {
  protected readonly store = inject(PaymentsStore);
  protected readonly statusLabels = PAYMENT_STATUS;
  protected readonly purposeLabels = PAYMENT_PURPOSE;
  protected readonly refundLabels = REFUND_STATUS;
  protected readonly statuses = Object.keys(PAYMENT_STATUS) as PaymentStatus[];
  protected readonly purposes = Object.keys(PAYMENT_PURPOSE) as PaymentPurpose[];
  protected readonly refundStatuses = Object.keys(REFUND_STATUS) as RefundStatus[];
  protected readonly money = formatQepik;
  protected readonly formatDateTime = formatBakuDateTime;

  constructor() {
    void this.store.payments.load(1);
    void this.store.refunds.load(1);
  }

  protected setStatus(value: string): void {
    this.store.status.set(value as PaymentStatus | '');
    void this.store.payments.load(1);
  }

  protected setPurpose(value: string): void {
    this.store.purpose.set(value as PaymentPurpose | '');
    void this.store.payments.load(1);
  }

  protected setRefundStatus(value: string): void {
    this.store.refundStatus.set(value as RefundStatus | '');
    void this.store.refunds.load(1);
  }
}
