import { Injectable, inject, signal } from '@angular/core';
import { AdminCorporatesApi, type AdminCorporateOrderDto, type CorporateOrderStatus } from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../errors';
import { PagedList } from '../shared/paged-list';

/** Korporativ sifarişlər: susmaya görə bank köçürməsini gözləyənlər; təsdiq bank referansı ilə. */
@Injectable()
export class CorporateOrdersStore {
  private readonly api = inject(AdminCorporatesApi);

  readonly status = signal<CorporateOrderStatus | ''>('AwaitingPayment');
  readonly list = new PagedList<AdminCorporateOrderDto>((page, pageSize) =>
    this.api.listOrders({ status: this.status() || undefined, page, pageSize }),
  );
  readonly notice = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly busyId = signal<string | null>(null);

  async confirmBankTransfer(item: AdminCorporateOrderDto, bankReference: string): Promise<void> {
    this.busyId.set(item.order.id);
    this.actionError.set(null);
    this.notice.set(null);
    try {
      const order = await firstValueFrom(this.api.confirmBankTransfer({ orderId: item.order.id }, { bankReference }));
      this.list.replace((o) => o.order.id === order.id, { ...item, order });
      this.notice.set(`Ödəniş təsdiqləndi: ${item.corporateName}. Hədiyyələr fon işində yaradılır.`);
    } catch (error) {
      this.actionError.set(errorMessage(error));
    } finally {
      this.busyId.set(null);
    }
  }
}
