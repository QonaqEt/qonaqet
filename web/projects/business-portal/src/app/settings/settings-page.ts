import { ChangeDetectionStrategy, Component, effect, inject, signal, untracked } from '@angular/core';
import type { BusinessDto } from '@qonaqet/api-client';
import { Button } from '@qonaqet/ui';
import { parseAznToQepik, qepikToAznInput } from '@qonaqet/util';
import { BusinessContext } from '../business/business-context';
import { SettingsStore, VOUCHER_CEILING_QEPIK, VOUCHER_FLOOR_QEPIK } from './settings.store';

interface SettingsForm {
  acceptsPool: boolean;
  acceptsNetworkVouchers: boolean;
  voucherMin: string;
  voucherMax: string;
}

type FieldErrors = Partial<Record<'voucherMin' | 'voucherMax', string>>;

const fromBusiness = (b: BusinessDto): SettingsForm => ({
  acceptsPool: b.acceptsPool,
  acceptsNetworkVouchers: b.acceptsNetworkVouchers,
  voucherMin: qepikToAznInput(b.voucherMinQepik),
  voucherMax: qepikToAznInput(b.voucherMaxQepik),
});

/** Parametrlər (E17-T07): hovuz, şəbəkə vauçeri, voucher min/max (AZN). Yalnız sahib. */
@Component({
  selector: 'qn-settings-page',
  imports: [Button],
  providers: [SettingsStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './settings-page.html',
  styleUrls: ['../page.css', './settings-page.css'],
})
export class SettingsPage {
  protected readonly store = inject(SettingsStore);
  private readonly context = inject(BusinessContext);

  protected readonly form = signal<SettingsForm | null>(null);
  protected readonly errors = signal<FieldErrors>({});

  constructor() {
    void this.context.load();
    effect(() => {
      if (this.context.businessId())
        untracked(async () => {
          this.form.set(null);
          await this.store.load();
          const business = this.store.business();
          if (business) this.form.set(fromBusiness(business));
        });
    });
  }

  protected set<K extends keyof SettingsForm>(key: K, value: SettingsForm[K]): void {
    this.form.update((f) => (f ? { ...f, [key]: value } : f));
    this.store.notice.set(null);
  }

  protected validateField(field: keyof FieldErrors): void {
    const all = this.validate();
    this.errors.update((e) => ({ ...e, [field]: all[field] }));
  }

  protected reset(): void {
    const business = this.store.business();
    if (business) this.form.set(fromBusiness(business));
    this.errors.set({});
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    const errors = this.validate();
    this.errors.set(errors);
    const f = this.form();
    if (!f || Object.values(errors).some(Boolean)) return;
    const ok = await this.store.save({
      acceptsPool: f.acceptsPool,
      acceptsNetworkVouchers: f.acceptsNetworkVouchers,
      voucherMinQepik: parseAznToQepik(f.voucherMin),
      voucherMaxQepik: parseAznToQepik(f.voucherMax),
    });
    const business = this.store.business();
    if (ok && business) this.form.set(fromBusiness(business));
  }

  private validate(): FieldErrors {
    const f = this.form();
    if (!f) return {};
    const inBounds = (v: number | null) => v !== null && v >= VOUCHER_FLOOR_QEPIK && v <= VOUCHER_CEILING_QEPIK;
    const min = parseAznToQepik(f.voucherMin);
    const max = parseAznToQepik(f.voucherMax);
    const bounds = 'Məbləği 1 ilə 1000 AZN arasında yazın, məsələn 10.';
    return {
      voucherMin: !inBounds(min) ? bounds : inBounds(max) && min! > max! ? 'Minimum maksimumdan böyük ola bilməz.' : undefined,
      voucherMax: !inBounds(max) ? bounds : undefined,
    };
  }
}
