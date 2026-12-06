import { Injectable, inject, signal } from '@angular/core';
import {
  CorporateApi,
  PaymentsApi,
  type CorporateOrderDto,
  type CorporateOrderReportDto,
  type CorporatePaymentMethod,
  type RecipientsReportDto,
} from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../errors';
import { newIdempotencyKey } from '../shared/paged-list';

/** Bir sifariş: alıcı CSV-si, ödəniş (Idempotency-Key), ləğv, tərəqqi və hesabat. */
@Injectable()
export class OrderStore {
  private readonly api = inject(CorporateApi);
  private readonly payments = inject(PaymentsApi);

  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly order = signal<CorporateOrderDto | null>(null);
  readonly report = signal<CorporateOrderReportDto | null>(null);
  readonly upload = signal<RecipientsReportDto | null>(null);
  readonly paymentUrl = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly busy = signal(false);
  /** Uğursuz ödəniş cəhdi eyni açarla təkrarlanır; üsul dəyişəndə yenilənir. */
  private payKey: string | null = null;

  async load(id: string, quiet = false): Promise<void> {
    if (!quiet) this.state.set('loading');
    this.error.set(null);
    try {
      const order = await firstValueFrom(this.api.order({ orderId: id }));
      this.order.set(order);
      if (order.status === 'Paid' || order.status === 'Sending' || order.status === 'Completed') {
        this.report.set(await firstValueFrom(this.api.orderReport({ orderId: id })));
      }
      if (order.status === 'AwaitingPayment' && order.paymentMethod === 'Card' && order.paymentId && !this.paymentUrl()) {
        const payment = await firstValueFrom(this.payments.get({ id: order.paymentId })).catch(() => null);
        this.paymentUrl.set(payment?.paymentUrl ?? null);
      }
      this.state.set('ready');
    } catch (error) {
      if (quiet) return;
      this.error.set(errorMessage(error));
      this.state.set('error');
    }
  }

  async uploadRecipients(file: File): Promise<void> {
    const order = this.order()!;
    this.busy.set(true);
    this.actionError.set(null);
    this.upload.set(null);
    try {
      const form = new FormData();
      form.append('file', file, file.name);
      const result = await firstValueFrom(this.api.recipients({ orderId: order.id }, form));
      this.upload.set(result);
      if (result.accepted) await this.load(order.id, true);
    } catch (error) {
      this.actionError.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  resetPayment(): void {
    this.payKey = null;
    this.actionError.set(null);
  }

  async pay(method: CorporatePaymentMethod): Promise<boolean> {
    const order = this.order()!;
    this.payKey ??= newIdempotencyKey();
    this.busy.set(true);
    this.actionError.set(null);
    try {
      const result = await firstValueFrom(this.api.pay({ orderId: order.id }, { method }, { idempotencyKey: this.payKey }));
      this.payKey = null;
      this.paymentUrl.set(result.paymentUrl ?? null);
      this.notice.set(method === 'Card' ? 'Ödəniş səhifəsi hazırdır.' : 'Bank köçürməsi seçildi. Rekvizitlər aşağıdadır.');
      await this.load(order.id, true);
      return true;
    } catch (error) {
      this.actionError.set(errorMessage(error));
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  async cancel(): Promise<void> {
    const order = this.order()!;
    this.busy.set(true);
    this.actionError.set(null);
    try {
      this.order.set(await firstValueFrom(this.api.cancel({ orderId: order.id })));
      this.notice.set('Sifariş ləğv edildi.');
    } catch (error) {
      this.actionError.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
