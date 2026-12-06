import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import type { BrandDto, CouponDto } from '@qonaqet/api-client';
import { Button } from '@qonaqet/ui';
import { bakuDate, formatBakuDay } from '@qonaqet/util';
import { type CouponDraft, emptyCoupon, parseCodes, toCouponDraft, toCreateRequest, toUpdateRequest, validateCoupon } from './coupon-form';
import { PlusStore } from './plus.store';

interface BrandDraft {
  name: string;
  website: string;
  contactEmail: string;
  isActive: boolean;
}

type Panel =
  | { kind: 'brand'; brand: BrandDto | null }
  | { kind: 'brand-user'; brand: BrandDto }
  | { kind: 'coupon'; coupon: CouponDto | null }
  | { kind: 'codes'; coupon: CouponDto }
  | null;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** QONAQET Plus (E18-T05): brendlər, brend istifadəçiləri, kuponlar (hamı və ya kateqoriyalar üçün) və unikal kodların yüklənməsi. */
@Component({
  selector: 'qn-plus-page',
  imports: [Button],
  providers: [PlusStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './plus-page.html',
  styleUrls: ['../page.css'],
})
export class PlusPage {
  protected readonly store = inject(PlusStore);
  protected readonly formatDay = formatBakuDay;
  protected readonly panel = signal<Panel>(null);
  protected readonly submitted = signal(false);

  protected readonly brand = signal<BrandDraft>({ name: '', website: '', contactEmail: '', isActive: true });
  protected readonly brandErrors = computed(() => {
    if (!this.submitted()) return {};
    const d = this.brand();
    const e: Partial<Record<keyof BrandDraft, string>> = {};
    if (!d.name.trim()) e.name = 'Adı yazın.';
    if (!EMAIL.test(d.contactEmail.trim())) e.contactEmail = 'Düzgün email yazın.';
    if (d.website && !/^https?:\/\/\S+$/.test(d.website.trim())) e.website = 'https:// ilə başlayan ünvan yazın.';
    return e;
  });

  protected readonly email = signal('');
  protected readonly emailError = computed(() => (this.submitted() && !EMAIL.test(this.email().trim()) ? 'Düzgün email yazın.' : null));

  protected readonly coupon = signal<CouponDraft>(emptyCoupon(bakuDate(new Date())));
  protected readonly couponErrors = computed(() => (this.submitted() ? validateCoupon(this.coupon()) : {}));

  protected readonly codes = signal('');
  protected readonly parsedCodes = computed(() => parseCodes(this.codes()));

  constructor() {
    void this.store.load();
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }

  protected categoryNames(ids: string[]): string {
    if (!ids.length) return 'Hamı';
    return ids.map((id) => this.store.categories().find((c) => c.id === id)?.name ?? '—').join(', ');
  }

  protected open(panel: Panel): void {
    this.submitted.set(false);
    this.store.clearFormError();
    if (panel?.kind === 'brand') {
      const b = panel.brand;
      this.brand.set({ name: b?.name ?? '', website: b?.website ?? '', contactEmail: b?.contactEmail ?? '', isActive: b?.isActive ?? true });
    }
    if (panel?.kind === 'brand-user') this.email.set('');
    if (panel?.kind === 'coupon') this.coupon.set(panel.coupon ? toCouponDraft(panel.coupon) : emptyCoupon(bakuDate(new Date())));
    if (panel?.kind === 'codes') this.codes.set('');
    this.panel.set(panel);
  }

  protected setBrand<K extends keyof BrandDraft>(key: K, value: BrandDraft[K]): void {
    this.brand.update((d) => ({ ...d, [key]: value }));
  }

  protected setCoupon<K extends keyof CouponDraft>(key: K, value: CouponDraft[K]): void {
    this.coupon.update((d) => ({ ...d, [key]: value }));
  }

  protected toggleCategory(id: string, on: boolean): void {
    this.coupon.update((d) => ({ ...d, categoryIds: on ? [...d.categoryIds, id] : d.categoryIds.filter((c) => c !== id) }));
  }

  protected async saveBrand(event: Event): Promise<void> {
    event.preventDefault();
    this.submitted.set(true);
    const panel = this.panel();
    if (panel?.kind !== 'brand' || Object.keys(this.brandErrors()).length) return;
    const d = this.brand();
    const ok = await this.store.saveBrand(panel.brand?.id ?? null, {
      name: d.name.trim(), website: d.website.trim() || null, contactEmail: d.contactEmail.trim(), isActive: d.isActive,
      logoFileId: panel.brand?.logoFileId ?? null,
    });
    if (ok) this.panel.set(null);
  }

  protected async saveBrandUser(event: Event): Promise<void> {
    event.preventDefault();
    this.submitted.set(true);
    const panel = this.panel();
    if (panel?.kind !== 'brand-user' || this.emailError()) return;
    if (await this.store.assignUser(panel.brand, this.email().trim().toLowerCase())) this.panel.set(null);
  }

  protected async saveCoupon(event: Event): Promise<void> {
    event.preventDefault();
    this.submitted.set(true);
    const panel = this.panel();
    const brand = this.store.selectedBrand();
    if (panel?.kind !== 'coupon' || !brand || Object.keys(this.couponErrors()).length) return;
    const ok = panel.coupon
      ? await this.store.updateCoupon(panel.coupon, toUpdateRequest(this.coupon()))
      : await this.store.createCoupon(toCreateRequest(brand.id, this.coupon()));
    if (ok) this.panel.set(null);
  }

  protected async saveCodes(event: Event): Promise<void> {
    event.preventDefault();
    this.submitted.set(true);
    const panel = this.panel();
    if (panel?.kind !== 'codes' || !this.parsedCodes().length) return;
    if (await this.store.addCodes(panel.coupon, this.parsedCodes())) this.panel.set(null);
  }
}
