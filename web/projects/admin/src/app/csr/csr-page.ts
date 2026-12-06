import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Button } from '@qonaqet/ui';
import { formatQepik } from '@qonaqet/util';
import { CSR_STATUS, campaignPeriod, goalPercent } from './labels';
import { CsrStore } from './csr.store';

/** CSR kampaniyaları (E18-T06): şirkətin maliyyələşdirdiyi kampaniyalar, məqsədə doğru irəliləyiş və hesabata keçid. */
@Component({
  selector: 'qn-csr-page',
  imports: [Button, RouterLink],
  providers: [CsrStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './csr-page.html',
  styleUrls: ['../page.css', '../gift-orders/order.css'],
})
export class CsrPage {
  protected readonly store = inject(CsrStore);
  protected readonly statusLabels = CSR_STATUS;
  protected readonly period = campaignPeriod;
  protected readonly percent = goalPercent;
  protected readonly money = formatQepik;

  constructor() {
    void this.store.loadList();
  }
}
