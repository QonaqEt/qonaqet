import { Injectable, inject, signal } from '@angular/core';
import { AdminBusinessesApi, AdminLedgerApi, type BusinessDto, type PayoutDto } from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../errors';
import { PagedList, newIdempotencyKey } from '../shared/paged-list';

/** Payout-lar: əl ilə bank köçürmələrinin qeydi (ledger-də biznes balansından çıxılır). */
@Injectable()
export class PayoutsStore {
  private readonly ledger = inject(AdminLedgerApi);
  private readonly businessesApi = inject(AdminBusinessesApi);

  readonly businessId = signal('');
  readonly businesses = signal<BusinessDto[]>([]);
  readonly list = new PagedList<PayoutDto>((page, pageSize) =>
    this.ledger.listPayouts({ businessId: this.businessId() || undefined, page, pageSize }),
  );
  readonly saving = signal(false);
  readonly formError = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  private key: string | null = null;

  async loadBusinesses(): Promise<void> {
    try {
      const page = await firstValueFrom(this.businessesApi.list({ status: 'Active', page: 1, pageSize: 50 }));
      this.businesses.set(page.items);
    } catch {
      this.businesses.set([]);
    }
  }

  businessName(id: string): string {
    return this.businesses().find((b) => b.id === id)?.name ?? id;
  }

  resetForm(): void {
    this.key = null;
    this.formError.set(null);
  }

  async record(businessId: string, amountQepik: number, bankReference: string): Promise<boolean> {
    this.key ??= newIdempotencyKey();
    this.saving.set(true);
    this.formError.set(null);
    this.notice.set(null);
    try {
      await firstValueFrom(this.ledger.recordPayout({ businessId, amountQepik, bankReference }, { idempotencyKey: this.key }));
      this.key = null;
      this.notice.set(`Payout qeydə alındı: ${this.businessName(businessId)}`);
      await this.list.load(1);
      return true;
    } catch (error) {
      this.formError.set(errorMessage(error));
      return false;
    } finally {
      this.saving.set(false);
    }
  }
}
