import { Injectable, inject, signal } from '@angular/core';
import {
  AdminCorporatesApi,
  AdminLedgerApi,
  AdminPoolsApi,
  type AdminPoolDto,
  type CorporateDto,
  type PoolDepositRequest,
  type ReconciliationReportDto,
} from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../errors';
import { newIdempotencyKey } from '../shared/paged-list';

/** Hovuzlar: balans/rezerv/ledger fərqi, son gecəlik uzlaşdırma və bank köçürməsi ilə əl ilə depozit. */
@Injectable()
export class PoolsStore {
  private readonly api = inject(AdminPoolsApi);
  private readonly ledger = inject(AdminLedgerApi);
  private readonly corporatesApi = inject(AdminCorporatesApi);

  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly pools = signal<AdminPoolDto[]>([]);
  readonly report = signal<ReconciliationReportDto | null>(null);
  readonly corporates = signal<CorporateDto[]>([]);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly depositError = signal<string | null>(null);
  readonly depositing = signal(false);
  /** Uğursuz depozit eyni açarla təkrarlanır (ikiqat yazılmır); forma dəyişəndə yenilənir. */
  private depositKey: string | null = null;

  async load(): Promise<void> {
    this.state.set('loading');
    this.error.set(null);
    try {
      const [pools, report, corporates] = await Promise.all([
        firstValueFrom(this.api.list()),
        firstValueFrom(this.ledger.reconciliation()),
        firstValueFrom(this.corporatesApi.list()),
      ]);
      this.pools.set(pools);
      this.report.set(report);
      this.corporates.set(corporates);
      this.state.set('ready');
    } catch (error) {
      this.error.set(errorMessage(error));
      this.state.set('error');
    }
  }

  resetDeposit(): void {
    this.depositKey = null;
    this.depositError.set(null);
  }

  async deposit(pool: AdminPoolDto, body: PoolDepositRequest): Promise<boolean> {
    this.depositKey ??= newIdempotencyKey();
    this.depositing.set(true);
    this.depositError.set(null);
    this.notice.set(null);
    try {
      await firstValueFrom(this.api.deposit({ id: pool.id }, body, { idempotencyKey: this.depositKey }));
      this.depositKey = null;
      this.pools.set(await firstValueFrom(this.api.list()));
      this.notice.set(`Depozit yazıldı: ${poolName(pool)}`);
      return true;
    } catch (error) {
      this.depositError.set(errorMessage(error));
      return false;
    } finally {
      this.depositing.set(false);
    }
  }
}

export function poolName(pool: AdminPoolDto): string {
  return pool.campaignTitle ? `${pool.categoryName} · ${pool.campaignTitle}` : `${pool.categoryName} (əsas hovuz)`;
}
