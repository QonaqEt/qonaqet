import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Button, Pager } from '@qonaqet/ui';
import { formatBakuDateTime } from '@qonaqet/util';
import { JobsStore } from './jobs.store';

export const JOB_STATUS: Record<string, string> = { Running: 'İşləyir', Succeeded: 'Uğurlu', Failed: 'Uğursuz' };

/** Fon işləri (E18-T05): hər iş üzrə son işləmə, son 24 saatda uğursuzluqlar və tarixçə. */
@Component({
  selector: 'qn-jobs-page',
  imports: [Button, Pager],
  providers: [JobsStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './jobs-page.html',
  styleUrls: ['../page.css'],
})
export class JobsPage {
  protected readonly store = inject(JobsStore);
  protected readonly statusLabels = JOB_STATUS;
  protected readonly statuses = Object.keys(JOB_STATUS);
  protected readonly formatDateTime = formatBakuDateTime;

  constructor() {
    void this.store.load();
    void this.store.runs.load(1);
  }

  protected label(status: string): string {
    return JOB_STATUS[status] ?? status;
  }

  protected setJob(value: string): void {
    this.store.jobName.set(value);
    void this.store.runs.load(1);
  }

  protected setStatus(value: string): void {
    this.store.status.set(value);
    void this.store.runs.load(1);
  }
}
