import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Button } from '@qonaqet/ui';
import { formatBakuDateTime, formatQepik } from '@qonaqet/util';
import { GiftOrdersStore } from './gift-orders.store';
import { ORDER_STATUS } from './labels';

/** Korporativ hədiyyə sifarişləri (E18-T06): siyahı və yeni sifariş sihirbazına keçid. */
@Component({
  selector: 'qn-gift-orders-page',
  imports: [Button, RouterLink],
  providers: [GiftOrdersStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './gift-orders-page.html',
  styleUrls: ['../page.css'],
})
export class GiftOrdersPage {
  protected readonly store = inject(GiftOrdersStore);
  protected readonly statusLabels = ORDER_STATUS;
  protected readonly money = formatQepik;
  protected readonly formatDateTime = formatBakuDateTime;

  constructor() {
    void this.store.load();
  }
}
