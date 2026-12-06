import { Injectable, inject, signal } from '@angular/core';
import { BusinessPanelApi, type BusinessReportDto } from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { BusinessContext } from '../business/business-context';
import { errorMessage } from '../errors';

export interface DateRange {
  from: string;
  to: string;
}

/** Ən uzun hesabat aralığı (backend: 92 gün). */
export const MAX_RANGE_DAYS = 92;

/** Biznes hesabatı (`GET business/{id}/report`) və CSV export. Panel və "Satışlar" səhifələri bunu işlədir. */
@Injectable()
export class ReportStore {
  private readonly api = inject(BusinessPanelApi);
  private readonly context = inject(BusinessContext);

  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly report = signal<BusinessReportDto | null>(null);
  readonly error = signal<string | null>(null);
  readonly exporting = signal(false);
  private request = 0;

  async load(range: DateRange): Promise<void> {
    const businessId = this.context.businessId();
    if (!businessId) return;
    const request = ++this.request;
    this.state.set('loading');
    this.error.set(null);
    try {
      const report = await firstValueFrom(this.api.report({ businessId, ...range }));
      if (request !== this.request) return;
      this.report.set(report);
      this.state.set('ready');
    } catch (error) {
      if (request !== this.request) return;
      this.error.set(errorMessage(error));
      this.state.set('error');
    }
  }

  /** CSV-ni endirir (brauzerin yükləmə dialoqu). */
  async exportCsv(range: DateRange): Promise<void> {
    const businessId = this.context.businessId();
    if (!businessId) return;
    this.exporting.set(true);
    try {
      const blob = await firstValueFrom(this.api.exportCsv({ businessId, ...range }));
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `qonaqet-hesabat-${range.from}-${range.to}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.exporting.set(false);
    }
  }
}
