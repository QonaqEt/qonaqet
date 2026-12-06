import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import type { AdminCorporateOrderDto, CorporateOrderStatus } from '@qonaqet/api-client';
import { Button, ConfirmDialog, Pager } from '@qonaqet/ui';
import { formatBakuDateTime, formatBakuDay, formatQepik } from '@qonaqet/util';
import { CorporateOrdersStore } from './corporate-orders.store';
import { ORDER_STATUS, PAYMENT_METHOD, giftLabel } from './labels';

/**
 * Korporativ sifarişlər (E18-T04): bütün şirkətlərin sifarişləri; bank köçürməsi ilə ödənişi admin bank referansı ilə təsdiqləyir.
 * Alıcıların siyahısı burada göstərilmir.
 */
@Component({
  selector: 'qn-corporate-orders-page',
  imports: [Button, Pager],
  providers: [CorporateOrdersStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './corporate-orders-page.html',
  styleUrls: ['../page.css'],
})
export class CorporateOrdersPage {
  protected readonly store = inject(CorporateOrdersStore);
  private readonly confirm = inject(ConfirmDialog);
  protected readonly statusLabels = ORDER_STATUS;
  protected readonly methodLabels = PAYMENT_METHOD;
  protected readonly statuses = Object.keys(ORDER_STATUS) as CorporateOrderStatus[];
  protected readonly money = formatQepik;
  protected readonly formatDay = formatBakuDay;
  protected readonly formatDateTime = formatBakuDateTime;
  protected readonly giftLabel = giftLabel;

  constructor() {
    void this.store.list.load(1);
  }

  protected setStatus(value: string): void {
    this.store.status.set(value as CorporateOrderStatus | '');
    void this.store.list.load(1);
  }

  protected canConfirm(item: AdminCorporateOrderDto): boolean {
    return item.order.status === 'AwaitingPayment' && item.order.paymentMethod === 'BankTransfer';
  }

  protected async confirmTransfer(item: AdminCorporateOrderDto): Promise<void> {
    const reference = await this.confirm.prompt({
      title: 'Bank köçürməsi təsdiqlənsin?',
      message: `${item.corporateName}: ${this.money(item.order.totalQepik)} (${item.order.recipientCount} alıcı). Pul hesaba daxil olubsa təsdiqləyin; bundan sonra hədiyyələr yaradılır. Bu geri qaytarılmır.`,
      confirmLabel: 'Ödənişi təsdiqlə',
      reasonLabel: 'Bank referansı',
      reasonHint: 'Bank çıxarışındakı əməliyyat nömrəsi. Audit log-a yazılır.',
    });
    if (reference) await this.store.confirmBankTransfer(item, reference.trim());
  }
}
