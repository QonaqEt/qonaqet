import { Injectable, inject, signal } from '@angular/core';
import { AdminModerationApi, type JobRunDto, type JobSummaryDto } from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../errors';
import { PagedList } from '../shared/paged-list';

/** Fon işləri (`job_runs`): hər işin son vəziyyəti və işləmə tarixçəsi. */
@Injectable()
export class JobsStore {
  private readonly api = inject(AdminModerationApi);

  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly jobs = signal<JobSummaryDto[]>([]);
  readonly error = signal<string | null>(null);
  readonly jobName = signal('');
  readonly status = signal('');
  readonly runs = new PagedList<JobRunDto>((page, pageSize) =>
    this.api.jobRuns({ jobName: this.jobName() || undefined, status: this.status() || undefined, page, pageSize }),
  );

  async load(): Promise<void> {
    this.state.set('loading');
    this.error.set(null);
    try {
      this.jobs.set(await firstValueFrom(this.api.jobs()));
      this.state.set('ready');
    } catch (error) {
      this.error.set(errorMessage(error));
      this.state.set('error');
    }
  }
}
