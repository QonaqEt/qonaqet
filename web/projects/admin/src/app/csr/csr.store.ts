import { Injectable, inject, signal } from '@angular/core';
import { CorporateApi, type CampaignReportDto, type CorporateCampaignDto } from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../errors';

/** Şirkətin CSR kampaniyaları və hər birinin aqreqat hesabatı (şəxsi məlumat yoxdur). */
@Injectable()
export class CsrStore {
  private readonly api = inject(CorporateApi);

  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly campaigns = signal<CorporateCampaignDto[]>([]);
  readonly report = signal<CampaignReportDto | null>(null);
  readonly error = signal<string | null>(null);

  async loadList(): Promise<void> {
    this.state.set('loading');
    this.error.set(null);
    try {
      this.campaigns.set(await firstValueFrom(this.api.campaigns()));
      this.state.set('ready');
    } catch (error) {
      this.error.set(errorMessage(error));
      this.state.set('error');
    }
  }

  async loadReport(id: string): Promise<void> {
    this.state.set('loading');
    this.error.set(null);
    try {
      this.report.set(await firstValueFrom(this.api.campaignReport({ campaignId: id })));
      this.state.set('ready');
    } catch (error) {
      this.error.set(errorMessage(error));
      this.state.set('error');
    }
  }
}
