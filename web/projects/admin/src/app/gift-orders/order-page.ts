import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { CorporatePaymentMethod } from '@qonaqet/api-client';
import { Button, ConfirmDialog, Pager } from '@qonaqet/ui';
import { formatBakuDateTime, formatQepik } from '@qonaqet/util';
import { CorporateReportFiles } from '../shared/corporate-report-files';
import { saveBlob } from '../shared/download';
import { EXPIRY_ACTION, ORDER_STATUS } from './labels';
import { OrderSteps } from './order-steps';
import { bankTransferReference } from './order-template';
import { OrderStore } from './order.store';

const RECIPIENT_PAGE = 50;

/**
 * Sifariş sihirbazının 2–4-cü addımları (E18-T06), sifarişin statusundan: alıcı CSV-si + validasiya hesabatı,
 * ödəniş (kart və ya bank köçürməsi), göndərmə tərəqqisi və hesabat (alıcı üzrə yalnız email + istifadə olunub: bəli/xeyr).
 */
@Component({
  selector: 'qn-order-page',
  imports: [Button, OrderSteps, Pager, RouterLink],
  providers: [OrderStore, CorporateReportFiles],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './order-page.html',
  styleUrls: ['../page.css', './order.css'],
})
export class OrderPage {
  readonly id = input.required<string>();
  protected readonly store = inject(OrderStore);
  protected readonly files = inject(CorporateReportFiles);
  private readonly confirm = inject(ConfirmDialog);
  protected readonly statusLabels = ORDER_STATUS;
  protected readonly expiryLabels = EXPIRY_ACTION;
  protected readonly money = formatQepik;
  protected readonly formatDateTime = formatBakuDateTime;
  protected readonly bankReference = bankTransferReference;
  protected readonly recipientPageSize = RECIPIENT_PAGE;

  protected readonly method = signal<CorporatePaymentMethod>('Card');
  protected readonly recipientPage = signal(1);

  /** 1 alıcılar, 2 ödəniş, 3 tərəqqi (0 şablon artıq tamamlanıb). */
  protected readonly step = computed(() => {
    const o = this.store.order();
    if (!o) return 1;
    if (o.status === 'Draft') return o.recipientCount > 0 ? 2 : 1;
    if (o.status === 'AwaitingPayment' || o.status === 'Cancelled') return 2;
    return 3;
  });
  protected readonly bankTransferAllowed = computed(() => this.store.order()?.expiryAction === 'DonateToPool');
  protected readonly recipients = computed(() => {
    const rows = this.store.report()?.recipients ?? [];
    const start = (this.recipientPage() - 1) * RECIPIENT_PAGE;
    return rows.slice(start, start + RECIPIENT_PAGE);
  });

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => void this.store.load(id));
    });
    // Ödəniş gözlənilərkən və göndərmə gedərkən status 5 saniyədən bir yenilənir.
    const timer = setInterval(() => {
      const o = this.store.order();
      if (o && (o.status === 'AwaitingPayment' || o.status === 'Paid' || o.status === 'Sending') && !this.store.busy()) {
        void this.store.load(o.id, true);
      }
    }, 5000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected onFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) void this.store.uploadRecipients(file);
    input.value = '';
  }

  protected downloadTemplate(): void {
    saveBlob(new Blob(['﻿name,email\nLeyla Məmmədova,leyla@example.az\n'], { type: 'text/csv;charset=utf-8' }), 'qonaqet-alicilar.csv');
  }

  protected setMethod(method: CorporatePaymentMethod): void {
    this.method.set(method);
    this.store.resetPayment();
  }

  protected async pay(): Promise<void> {
    const order = this.store.order()!;
    const card = this.method() === 'Card';
    const ok = await this.confirm.confirm({
      title: card ? 'Kartla ödənilsin?' : 'Bank köçürməsi seçilsin?',
      message: card
        ? `${order.recipientCount} alıcı üçün ${formatQepik(order.totalQepik)}. Ödəniş Payriff səhifəsində edilir; sifariş bundan sonra dəyişdirilmir.`
        : `${formatQepik(order.totalQepik)} köçürməni göndərin; admin təsdiqləyəndən sonra hədiyyələr göndərilir. Sifariş bundan sonra dəyişdirilmir.`,
      confirmLabel: card ? `${formatQepik(order.totalQepik)} ödə` : 'Bank köçürməsini seç',
    });
    if (ok) await this.store.pay(this.method());
  }

  protected async cancel(): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Sifariş ləğv edilsin?',
      message: 'Sifariş və alıcı siyahısı arxivə düşür; hədiyyələr göndərilmir.',
      confirmLabel: 'Sifarişi ləğv et',
      danger: true,
    });
    if (ok) await this.store.cancel();
  }

  protected percent(sent: number, total: number): number {
    return total ? Math.round((sent / total) * 100) : 0;
  }

  protected fileName(): string {
    return `qonaqet-sifaris-${this.store.order()!.id.slice(0, 8)}`;
  }
}
