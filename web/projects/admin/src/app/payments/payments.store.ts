import { Injectable, inject, signal } from '@angular/core';
import {
  AdminPaymentsApi,
  type AdminPaymentDto,
  type AdminPaymentRowDto,
  type AdminRefundRowDto,
  type PaymentPurpose,
  type PaymentStatus,
  type RefundStatus,
} from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../errors';
import { PagedList, newIdempotencyKey } from '../shared/paged-list';

/** Ödənişlər və refundlar: status/məqsəd süzgəci (Postgres). */
@Injectable()
export class PaymentsStore {
  private readonly api = inject(AdminPaymentsApi);

  readonly status = signal<PaymentStatus | ''>('');
  readonly purpose = signal<PaymentPurpose | ''>('');
  readonly refundStatus = signal<RefundStatus | ''>('');
  readonly payments = new PagedList<AdminPaymentRowDto>((page, pageSize) =>
    this.api.list({ status: this.status() || undefined, purpose: this.purpose() || undefined, page, pageSize }),
  );
  readonly refunds = new PagedList<AdminRefundRowDto>((page, pageSize) =>
    this.api.refunds({ status: this.refundStatus() || undefined, page, pageSize }),
  );
}

/** Bir ödəniş: refundlar və (qismən) refund. Uğursuz cəhd eyni Idempotency-Key ilə təkrarlanır. */
@Injectable()
export class PaymentStore {
  private readonly api = inject(AdminPaymentsApi);

  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly payment = signal<AdminPaymentDto | null>(null);
  readonly error = signal<string | null>(null);
  readonly refundError = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly refunding = signal(false);
  private refundKey: string | null = null;

  async load(id: string): Promise<void> {
    this.state.set('loading');
    this.error.set(null);
    try {
      this.payment.set(await firstValueFrom(this.api.get({ id })));
      this.state.set('ready');
    } catch (error) {
      this.error.set(errorMessage(error));
      this.state.set('error');
    }
  }

  resetRefund(): void {
    this.refundKey = null;
    this.refundError.set(null);
  }

  async refund(amountQepik: number | null, reason: string): Promise<boolean> {
    const id = this.payment()!.payment.id;
    this.refundKey ??= newIdempotencyKey();
    this.refunding.set(true);
    this.refundError.set(null);
    this.notice.set(null);
    try {
      await firstValueFrom(this.api.refund({ id }, { amountQepik, reason }, { idempotencyKey: this.refundKey }));
      this.refundKey = null;
      this.payment.set(await firstValueFrom(this.api.get({ id })));
      this.notice.set('Refund göndərildi.');
      return true;
    } catch (error) {
      this.refundError.set(errorMessage(error));
      return false;
    } finally {
      this.refunding.set(false);
    }
  }
}
