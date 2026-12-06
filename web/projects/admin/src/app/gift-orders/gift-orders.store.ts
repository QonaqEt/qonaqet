import { Injectable, inject, signal } from '@angular/core';
import { CorporateApi, type CorporateOrderDto } from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../errors';

/** Şirkətin hədiyyə sifarişləri (ən yenisi əvvəldə). */
@Injectable()
export class GiftOrdersStore {
  private readonly api = inject(CorporateApi);

  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly orders = signal<CorporateOrderDto[]>([]);
  readonly error = signal<string | null>(null);

  async load(): Promise<void> {
    this.state.set('loading');
    this.error.set(null);
    try {
      const orders = await firstValueFrom(this.api.orders());
      this.orders.set([...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      this.state.set('ready');
    } catch (error) {
      this.error.set(errorMessage(error));
      this.state.set('error');
    }
  }
}
