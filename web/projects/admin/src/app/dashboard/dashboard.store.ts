import { Injectable, inject, signal } from '@angular/core';
import {
  AdminBusinessesApi,
  AdminCorporatesApi,
  AdminLedgerApi,
  AdminModerationApi,
  AdminPaymentsApi,
  AdminVerificationsApi,
} from '@qonaqet/api-client';
import { type Observable, firstValueFrom, map } from 'rxjs';

/** Panelin bir göstəricisi: hər biri ayrıca yüklənir, birinin xətası digərlərini gizlətmir. */
export interface DashboardTile {
  key: string;
  label: string;
  hint: string;
  link: string;
  state: 'loading' | 'ready' | 'error';
  value: number | null;
}

const total = (source: Observable<{ total: number }>) => source.pipe(map((r) => r.total));

/** Admin paneli: diqqət tələb edən növbələr mövcud siyahı endpoint-lərindən (pageSize=1 → total) yığılır. */
@Injectable()
export class DashboardStore {
  private readonly verifications = inject(AdminVerificationsApi);
  private readonly businesses = inject(AdminBusinessesApi);
  private readonly moderation = inject(AdminModerationApi);
  private readonly corporates = inject(AdminCorporatesApi);
  private readonly payments = inject(AdminPaymentsApi);
  private readonly ledger = inject(AdminLedgerApi);

  readonly tiles = signal<DashboardTile[]>([]);

  async load(): Promise<void> {
    const sources: (Omit<DashboardTile, 'state' | 'value'> & { fetch: () => Observable<number> })[] = [
      { key: 'verifications', label: 'Gözləyən təsdiqlər', hint: 'Kateqoriya statusu müraciətləri', link: '/verifications',
        fetch: () => total(this.verifications.list({ status: 'Pending', page: 1, pageSize: 1 })) },
      { key: 'businesses', label: 'Gözləyən bizneslər', hint: 'Aktivləşdirilməyi gözləyir', link: '/businesses',
        fetch: () => total(this.businesses.list({ status: 'Pending', page: 1, pageSize: 1 })) },
      { key: 'reports', label: 'Açıq şikayətlər', hint: 'Baxılmamış şikayətlər', link: '/reports',
        fetch: () => total(this.moderation.reports({ status: 'Open', page: 1, pageSize: 1 })) },
      { key: 'orders', label: 'Bank köçürməsi gözləyən sifarişlər', hint: 'Korporativ sifarişlər', link: '/corporate-orders',
        fetch: () => total(this.corporates.listOrders({ status: 'AwaitingPayment', page: 1, pageSize: 1 })) },
      { key: 'refunds', label: 'Uğursuz refund-lar', hint: 'Əl ilə yoxlanmalıdır', link: '/payments',
        fetch: () => total(this.payments.refunds({ status: 'Failed', page: 1, pageSize: 1 })) },
      { key: 'jobs', label: 'Son 24 saatda uğursuz işlər', hint: 'Fon işlərinin uğursuz işləmələri', link: '/jobs',
        fetch: () => this.moderation.jobs().pipe(map((jobs) => jobs.reduce((sum, j) => sum + j.failuresLast24h, 0))) },
      { key: 'reconciliation', label: 'Uzlaşdırma uyğunsuzluqları', hint: 'Son gecəlik hovuz/ledger yoxlaması', link: '/pools',
        fetch: () => this.ledger.reconciliation().pipe(map((r) => r.mismatches.length)) },
    ];
    this.tiles.set(sources.map(({ fetch: _fetch, ...tile }) => ({ ...tile, state: 'loading', value: null })));
    await Promise.all(
      sources.map(async (source) => {
        try {
          const value = await firstValueFrom(source.fetch());
          this.patch(source.key, { state: 'ready', value });
        } catch {
          this.patch(source.key, { state: 'error', value: null });
        }
      }),
    );
  }

  private patch(key: string, change: Pick<DashboardTile, 'state' | 'value'>): void {
    this.tiles.update((tiles) => tiles.map((t) => (t.key === key ? { ...t, ...change } : t)));
  }
}
