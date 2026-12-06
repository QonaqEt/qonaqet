import { Injectable, inject, signal } from '@angular/core';
import { CorporateApi, type CorporateReportDto } from '@qonaqet/api-client';
import { type Observable, firstValueFrom } from 'rxjs';
import { errorMessage } from '../errors';
import { saveBlob } from './download';

export type ReportSubject = { kind: 'order' | 'campaign'; id: string };

/**
 * Korporativ hesabat faylları: CSV dərhal endirilir; PDF Worker-də yaradılır (202 + sorğu),
 * hazır olana qədər `GET corporate/reports/{id}` yoxlanılır, sonra fayl endirilir.
 */
@Injectable()
export class CorporateReportFiles {
  private readonly api = inject(CorporateApi);

  /** Sorğu aralığı (testlərdə qısaldılır). */
  static pollMs = 2000;
  static maxPolls = 60;

  readonly csvBusy = signal(false);
  readonly pdfState = signal<'idle' | 'pending' | 'ready' | 'failed'>('idle');
  readonly error = signal<string | null>(null);

  async csv(subject: ReportSubject, fileName: string): Promise<void> {
    this.csvBusy.set(true);
    this.error.set(null);
    try {
      const call: Observable<Blob> =
        subject.kind === 'order' ? this.api.orderReportCsv({ orderId: subject.id }) : this.api.campaignReportCsv({ campaignId: subject.id });
      saveBlob(await firstValueFrom(call), `${fileName}.csv`);
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.csvBusy.set(false);
    }
  }

  async pdf(subject: ReportSubject, fileName: string): Promise<void> {
    this.pdfState.set('pending');
    this.error.set(null);
    try {
      const call: Observable<CorporateReportDto> =
        subject.kind === 'order' ? this.api.orderReportPdf({ orderId: subject.id }) : this.api.campaignReportPdf({ campaignId: subject.id });
      let report = await firstValueFrom(call);
      for (let i = 0; report.status === 'Pending' && i < CorporateReportFiles.maxPolls; i++) {
        await new Promise((resolve) => setTimeout(resolve, CorporateReportFiles.pollMs));
        report = await firstValueFrom(this.api.report({ reportId: report.id }));
      }
      if (report.status !== 'Ready') {
        this.pdfState.set('failed');
        this.error.set(report.status === 'Pending' ? 'PDF hələ hazırlanır. Bir azdan yenidən cəhd edin.' : 'PDF yaradıla bilmədi. Yenidən cəhd edin.');
        return;
      }
      saveBlob(await firstValueFrom(this.api.reportFile({ reportId: report.id })), `${fileName}.pdf`);
      this.pdfState.set('ready');
    } catch (error) {
      this.pdfState.set('failed');
      this.error.set(errorMessage(error));
    }
  }
}
