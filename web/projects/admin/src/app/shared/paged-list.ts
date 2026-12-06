import { signal } from '@angular/core';
import { type Observable, firstValueFrom } from 'rxjs';
import { errorMessage } from '../errors';

export const PAGE_SIZE = 50;

/**
 * Server səhifələməsi olan siyahının vəziyyəti (`page`/`pageSize` → `{ items, total }`): yüklənir, boş, xəta, məzmun.
 * Store-lar bunu öz API çağırışı ilə qurur; səhifə komponentləri yalnız siqnalları oxuyur.
 */
export class PagedList<T> {
  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly items = signal<T[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly error = signal<string | null>(null);
  readonly pageSize = PAGE_SIZE;

  constructor(private readonly fetch: (page: number, pageSize: number) => Observable<{ items: T[]; total: number }>) {}

  async load(page = this.page()): Promise<void> {
    this.page.set(page);
    this.state.set('loading');
    this.error.set(null);
    try {
      const result = await firstValueFrom(this.fetch(page, PAGE_SIZE));
      this.items.set(result.items);
      this.total.set(result.total);
      this.state.set('ready');
    } catch (error) {
      this.error.set(errorMessage(error));
      this.state.set('error');
    }
  }

  /** Bir elementi yerində əvəz edir (əməliyyatdan sonra serverin qaytardığı vəziyyət). */
  replace(match: (item: T) => boolean, next: T): void {
    this.items.update((list) => list.map((item) => (match(item) ? next : item)));
  }
}

/** Pul hərəkət etdirən POST üçün `Idempotency-Key` (təkrar cəhd eyni açarla gedir). */
export function newIdempotencyKey(): string {
  return crypto.randomUUID();
}
