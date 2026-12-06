import { ChangeDetectionStrategy, Component, effect, inject, input, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Button } from '@qonaqet/ui';
import { formatQepik } from '@qonaqet/util';
import { CorporateReportFiles } from '../shared/corporate-report-files';
import { CSR_STATUS, campaignPeriod, goalPercent } from './labels';
import { CsrStore } from './csr.store';

/** CSR kampaniyasının hesabatı (E18-T06): ianələr, maliyyələşən ısmarlamalar və dəyər; PDF/CSV. Şəxsi məlumat yoxdur. */
@Component({
  selector: 'qn-campaign-report-page',
  imports: [Button, RouterLink],
  providers: [CsrStore, CorporateReportFiles],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './campaign-report-page.html',
  styleUrls: ['../page.css', '../gift-orders/order.css'],
})
export class CampaignReportPage {
  readonly id = input.required<string>();
  protected readonly store = inject(CsrStore);
  protected readonly files = inject(CorporateReportFiles);
  protected readonly statusLabels = CSR_STATUS;
  protected readonly period = campaignPeriod;
  protected readonly percent = goalPercent;
  protected readonly money = formatQepik;

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => void this.store.loadReport(id));
    });
  }

  protected fileName(): string {
    return `qonaqet-csr-${this.id().slice(0, 8)}`;
  }
}
