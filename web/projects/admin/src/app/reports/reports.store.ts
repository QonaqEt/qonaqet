import { Injectable, inject, signal } from '@angular/core';
import { AdminModerationApi, type AdminReportDto, type ReportStatus } from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../errors';
import { PagedList } from '../shared/paged-list';

/** Şikayətlər növbəsi: status filtri, həll et / rədd et (qeyd audit log-a yazılır). */
@Injectable()
export class ReportsStore {
  private readonly api = inject(AdminModerationApi);

  readonly status = signal<ReportStatus | ''>('Open');
  readonly notice = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly list = new PagedList<AdminReportDto>((page, pageSize) =>
    this.api.reports({ status: this.status() || undefined, page, pageSize }),
  );

  async review(report: AdminReportDto, decision: 'resolve' | 'dismiss', note: string): Promise<void> {
    this.actionError.set(null);
    this.notice.set(null);
    try {
      const call = decision === 'resolve' ? this.api.resolve({ id: report.id }, { note }) : this.api.dismiss({ id: report.id }, { note });
      const next = await firstValueFrom(call);
      this.list.replace((r) => r.id === report.id, next);
      this.notice.set(decision === 'resolve' ? 'Şikayət həll olundu.' : 'Şikayət rədd edildi.');
    } catch (error) {
      this.actionError.set(errorMessage(error));
    }
  }
}
