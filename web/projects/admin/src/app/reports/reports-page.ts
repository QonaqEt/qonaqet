import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { AdminReportDto, ReportStatus, ReportTargetType } from '@qonaqet/api-client';
import { Button, ConfirmDialog, Pager } from '@qonaqet/ui';
import { formatBakuDateTime } from '@qonaqet/util';
import { ReportsStore } from './reports.store';

export const REPORT_STATUS: Record<ReportStatus, string> = { Open: 'Açıq', Resolved: 'Həll olunub', Dismissed: 'Rədd edilib' };
const TARGET: Record<ReportTargetType, string> = { Business: 'Biznes', User: 'İstifadəçi' };

/** Şikayətlər (E18-T05): istifadəçi və bizneslərin bir-biri haqqında şikayətləri; həll et / rədd et. */
@Component({
  selector: 'qn-reports-page',
  imports: [Button, Pager, RouterLink],
  providers: [ReportsStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reports-page.html',
  styleUrls: ['../page.css'],
})
export class ReportsPage {
  protected readonly store = inject(ReportsStore);
  private readonly confirm = inject(ConfirmDialog);
  protected readonly statusLabels = REPORT_STATUS;
  protected readonly statuses = Object.keys(REPORT_STATUS) as ReportStatus[];
  protected readonly targetLabels = TARGET;
  protected readonly formatDateTime = formatBakuDateTime;

  constructor() {
    void this.store.list.load(1);
  }

  protected setStatus(value: string): void {
    this.store.status.set(value as ReportStatus | '');
    void this.store.list.load(1);
  }

  protected targetLink(report: AdminReportDto): string[] {
    return [report.targetType === 'Business' ? '/businesses' : '/users'];
  }

  protected async review(report: AdminReportDto, decision: 'resolve' | 'dismiss'): Promise<void> {
    const resolve = decision === 'resolve';
    const note = await this.confirm.prompt({
      title: resolve ? 'Şikayət həll olunsun?' : 'Şikayət rədd edilsin?',
      message: resolve
        ? 'Lazımi tədbiri (bloklama, dayandırma) ayrıca görün; bu yalnız şikayəti bağlayır.'
        : 'Şikayət əsassız sayılır və növbədən çıxır.',
      confirmLabel: resolve ? 'Həll olundu' : 'Rədd et',
      reasonLabel: 'Qeyd',
      reasonHint: 'Audit log-a yazılır (ən çox 1000 simvol).',
    });
    if (note) await this.store.review(report, decision, note.slice(0, 1000));
  }
}
