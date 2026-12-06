import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Button, ConfirmDialog, Pager } from '@qonaqet/ui';
import { formatBakuDateTime, formatQepik, parseAznToQepik } from '@qonaqet/util';
import { PayoutsStore } from './payouts.store';

/** Payout-lar (E18-T05): biznesə edilmiş bank köçürməsinin qeydi və siyahı. Pul QONAQET-dən kənarda (bankda) köçürülür. */
@Component({
  selector: 'qn-payouts-page',
  imports: [Button, Pager],
  providers: [PayoutsStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './payouts-page.html',
  styleUrls: ['../page.css'],
})
export class PayoutsPage {
  protected readonly store = inject(PayoutsStore);
  private readonly confirm = inject(ConfirmDialog);
  protected readonly money = formatQepik;
  protected readonly formatDateTime = formatBakuDateTime;

  protected readonly business = signal('');
  protected readonly amount = signal('');
  protected readonly reference = signal('');
  protected readonly submitted = signal(false);
  protected readonly errors = computed(() => {
    if (!this.submitted()) return {};
    const e: { business?: string; amount?: string; reference?: string } = {};
    if (!this.business()) e.business = 'Biznesi seçin.';
    const qepik = parseAznToQepik(this.amount());
    if (qepik === null || qepik <= 0) e.amount = 'Məbləği AZN ilə yazın.';
    if (!this.reference().trim()) e.reference = 'Bank referansını yazın.';
    return e;
  });

  constructor() {
    void this.store.loadBusinesses();
    void this.store.list.load(1);
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected edit(field: 'business' | 'amount' | 'reference', value: string): void {
    ({ business: this.business, amount: this.amount, reference: this.reference })[field].set(value);
    this.store.resetForm();
  }

  protected filter(value: string): void {
    this.store.businessId.set(value);
    void this.store.list.load(1);
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    this.submitted.set(true);
    if (Object.keys(this.errors()).length) return;
    const qepik = parseAznToQepik(this.amount())!;
    const name = this.store.businessName(this.business());
    const ok = await this.confirm.confirm({
      title: 'Payout qeydə alınsın?',
      message: `${name} biznesinə ${this.money(qepik)} köçürüldüyü qeyd olunacaq; balansından çıxılacaq. Köçürməni əvvəlcə bankda edin.`,
      confirmLabel: `${this.money(qepik)} payout qeyd et`,
    });
    if (!ok) return;
    if (await this.store.record(this.business(), qepik, this.reference().trim())) {
      this.amount.set('');
      this.reference.set('');
      this.submitted.set(false);
    }
  }
}
