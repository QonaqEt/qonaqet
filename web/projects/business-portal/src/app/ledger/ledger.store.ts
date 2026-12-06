import { Injectable, inject, signal } from '@angular/core';
import { BusinessPanelApi, type LedgerEntryDto, type PayoutDto } from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { BusinessContext } from '../business/business-context';
import { errorMessage } from '../errors';

export const LEDGER_PAGE_SIZE = 20;

type LoadState = 'idle' | 'loading' | 'ready' | 'error';

/** Bir server səhifəli siyahının vəziyyəti. */
export interface PagedList<T> {
  state: LoadState;
  page: number;
  items: T[];
  total: number;
  error: string | null;
}

const empty = <T>(): PagedList<T> => ({ state: 'idle', page: 1, items: [], total: 0, error: null });

/** Balans, ledger yazıları və ödənişlər (payouts). Yalnız oxuma; balans Postgres ledger-indən gəlir. */
@Injectable()
export class LedgerStore {
  private readonly api = inject(BusinessPanelApi);
  private readonly context = inject(BusinessContext);

  readonly balanceQepik = signal<number | null>(null);
  readonly ledger = signal<PagedList<LedgerEntryDto>>(empty());
  readonly payouts = signal<PagedList<PayoutDto>>(empty());

  async loadLedger(page = 1): Promise<void> {
    const businessId = this.context.businessId();
    if (!businessId) return;
    this.ledger.update((l) => ({ ...l, state: 'loading', page, error: null }));
    try {
      const result = await firstValueFrom(this.api.ledger({ businessId, page, pageSize: LEDGER_PAGE_SIZE }));
      this.balanceQepik.set(result.balanceQepik);
      this.ledger.set({ state: 'ready', page, items: result.items, total: result.total, error: null });
    } catch (error) {
      this.ledger.update((l) => ({ ...l, state: 'error', error: errorMessage(error) }));
    }
  }

  async loadPayouts(page = 1): Promise<void> {
    const businessId = this.context.businessId();
    if (!businessId) return;
    this.payouts.update((l) => ({ ...l, state: 'loading', page, error: null }));
    try {
      const result = await firstValueFrom(this.api.payouts({ businessId, page, pageSize: LEDGER_PAGE_SIZE }));
      this.payouts.set({ state: 'ready', page, items: result.items, total: result.total, error: null });
    } catch (error) {
      this.payouts.update((l) => ({ ...l, state: 'error', error: errorMessage(error) }));
    }
  }
}
