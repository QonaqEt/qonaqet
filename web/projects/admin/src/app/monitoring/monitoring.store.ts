import { Injectable, inject, signal } from '@angular/core';
import { AdminModerationApi, type MonitoringStatusDto } from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../errors';

/** Monitorinq (E20-T05): Worker-in son ölçüsü (hər dəqiqə) və aktiv xəbərdarlıqlar. */
@Injectable()
export class MonitoringStore {
  private readonly api = inject(AdminModerationApi);

  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly status = signal<MonitoringStatusDto | null>(null);
  readonly error = signal<string | null>(null);

  async load(): Promise<void> {
    this.state.set('loading');
    this.error.set(null);
    try {
      this.status.set(await firstValueFrom(this.api.monitoring()));
      this.state.set('ready');
    } catch (error) {
      this.error.set(errorMessage(error));
      this.state.set('error');
    }
  }
}
