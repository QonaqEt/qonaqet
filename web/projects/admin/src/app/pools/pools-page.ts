import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import type { AdminPoolDto, DonorDisplay } from '@qonaqet/api-client';
import { Button, ConfirmDialog } from '@qonaqet/ui';
import { formatBakuDateTime, formatQepik, parseAznToQepik } from '@qonaqet/util';
import { PoolsStore, poolName } from './pools.store';

interface DepositDraft {
  amount: string;
  bankReference: string;
  corporateId: string;
  donorDisplay: DonorDisplay;
  donorName: string;
}

const EMPTY: DepositDraft = { amount: '', bankReference: '', corporateId: '', donorDisplay: 'Anonymous', donorName: '' };
const MAX_QEPIK = 100_000_000;

/**
 * Hovuzlar (E18-T04): hər hovuzun əməliyyat balansı (Mongo), rezerv, istifadə oluna bilən hissə və ledger (Postgres) ilə canlı fərq;
 * son gecəlik uzlaşdırmanın fərqləri; bank köçürməsi ilə gələn ianənin əl ilə depoziti (Idempotency-Key ilə, geri qaytarılmır).
 */
@Component({
  selector: 'qn-pools-page',
  imports: [Button],
  providers: [PoolsStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pools-page.html',
  styleUrls: ['../page.css'],
})
export class PoolsPage {
  protected readonly store = inject(PoolsStore);
  private readonly confirm = inject(ConfirmDialog);
  protected readonly money = formatQepik;
  protected readonly formatDateTime = formatBakuDateTime;
  protected readonly poolName = poolName;

  protected readonly selected = signal<AdminPoolDto | null>(null);
  protected readonly draft = signal<DepositDraft>(EMPTY);
  protected readonly submitted = signal(false);
  protected readonly errors = computed(() => (this.submitted() ? validate(this.draft()) : {}));
  protected readonly mismatchCount = computed(() => this.store.pools().filter((p) => p.differenceQepik !== 0).length);

  constructor() {
    void this.store.load();
  }

  protected open(pool: AdminPoolDto): void {
    this.selected.set(pool);
    this.draft.set(EMPTY);
    this.submitted.set(false);
    this.store.resetDeposit();
  }

  protected close(): void {
    this.selected.set(null);
  }

  protected set<K extends keyof DepositDraft>(key: K, value: DepositDraft[K]): void {
    this.draft.update((d) => ({ ...d, [key]: value }));
    this.store.resetDeposit();
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    this.submitted.set(true);
    const pool = this.selected();
    const draft = this.draft();
    if (!pool || Object.keys(validate(draft)).length) return;
    const amountQepik = parseAznToQepik(draft.amount)!;
    const ok = await this.confirm.confirm({
      title: 'Depozit yazılsın?',
      message: `${poolName(pool)} hovuzuna ${this.money(amountQepik)} əlavə olunacaq (bank referansı ${draft.bankReference.trim()}). Hovuz ianələri geri qaytarılmır.`,
      confirmLabel: `${this.money(amountQepik)} depozit yaz`,
    });
    if (!ok) return;
    const done = await this.store.deposit(pool, {
      amountQepik,
      bankReference: draft.bankReference.trim(),
      corporateId: draft.corporateId || null,
      donorDisplay: draft.donorDisplay,
      donorName: draft.donorDisplay === 'Named' ? draft.donorName.trim() : null,
    });
    if (done) this.selected.set(null);
  }
}

export function validate(draft: DepositDraft): Partial<Record<keyof DepositDraft, string>> {
  const errors: Partial<Record<keyof DepositDraft, string>> = {};
  const amount = parseAznToQepik(draft.amount);
  if (amount === null || amount <= 0) errors.amount = 'Məbləği AZN ilə yazın, məs. 1500 və ya 1500,50.';
  else if (amount > MAX_QEPIK) errors.amount = 'Bir depozit ən çox 1 000 000 ₼ ola bilər.';
  if (!draft.bankReference.trim()) errors.bankReference = 'Bank referansını yazın.';
  if (draft.donorDisplay === 'Named' && !draft.donorName.trim()) errors.donorName = 'Adlı göstərim üçün ad yazın.';
  return errors;
}
