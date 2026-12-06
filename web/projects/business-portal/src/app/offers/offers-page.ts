import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import type { DonorDisplay, OfferDto } from '@qonaqet/api-client';
import { Button, ConfirmDialog } from '@qonaqet/ui';
import { BusinessContext } from '../business/business-context';
import { OffersStore } from './offers.store';

const MAX_QUANTITY = 1000;

interface SuspendedForm {
  catalogItemId: string;
  title: string;
  quantity: number;
  categoryId: string;
  donorDisplay: DonorDisplay;
  donorName: string;
}

interface DailyForm {
  catalogItemId: string;
  title: string;
  dailyQuota: number;
  categoryId: string;
  availableFrom: string;
  availableTo: string;
  donorDisplay: DonorDisplay;
  donorName: string;
}

/**
 * Təkliflər və askıda (E17-T06). Yuxarıda piştaxta üçün sürətli "askıda" girişi (işçi və sahib): məhsul, say (±), kateqoriya,
 * ianəçinin göstərilməsi. Aşağıda siyahılar; gündəlik təklif yaratmaq, dayandırmaq və silmək (soft delete) yalnız sahibdədir.
 */
@Component({
  selector: 'qn-offers-page',
  imports: [Button],
  providers: [OffersStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './offers-page.html',
  styleUrl: './offers-page.css',
})
export class OffersPage {
  protected readonly store = inject(OffersStore);
  private readonly context = inject(BusinessContext);
  private readonly confirm = inject(ConfirmDialog);
  protected readonly maxQuantity = MAX_QUANTITY;

  protected readonly suspended = signal<SuspendedForm>(this.emptySuspended());
  protected readonly suspendedError = signal<string | null>(null);
  protected readonly dailyOpen = signal(false);
  protected readonly daily = signal<DailyForm>(this.emptyDaily());
  protected readonly dailyError = signal<string | null>(null);

  /** Məhsul seçilibsə başlıq ondan gəlir; seçilməyibsə mətn sahəsi. */
  protected readonly suspendedTitle = computed(() => this.titleFor(this.suspended()));

  constructor() {
    void this.context.load();
    effect(() => {
      if (this.context.businessId()) untracked(() => void this.store.load());
    });
    // Kateqoriyalar yüklənəndə default: sıralamada birinci (kod üzrə şərt yoxdur).
    effect(() => {
      const first = this.store.categories()[0]?.id;
      if (!first) return;
      untracked(() => {
        if (!this.suspended().categoryId) this.suspended.update((f) => ({ ...f, categoryId: first }));
        if (!this.daily().categoryId) this.daily.update((f) => ({ ...f, categoryId: first }));
      });
    });
  }

  protected setSuspended<K extends keyof SuspendedForm>(key: K, value: SuspendedForm[K]): void {
    this.suspended.update((f) => ({ ...f, [key]: value }));
  }

  protected setDaily<K extends keyof DailyForm>(key: K, value: DailyForm[K]): void {
    this.daily.update((f) => ({ ...f, [key]: value }));
  }

  protected step(delta: number): void {
    this.setSuspended('quantity', clamp(this.suspended().quantity + delta));
  }

  protected setQuantity(value: string): void {
    this.setSuspended('quantity', clamp(Math.trunc(Number(value) || 0)));
  }

  protected async addSuspended(event: Event): Promise<void> {
    event.preventDefault();
    const f = this.suspended();
    const title = this.suspendedTitle();
    const error = !title
      ? 'Məhsulu seçin və ya adını yazın.'
      : !f.categoryId
        ? 'Kateqoriyanı seçin.'
        : null;
    this.suspendedError.set(error);
    if (error) return;
    const ok = await this.store.addSuspended({
      categoryId: f.categoryId,
      title,
      catalogItemId: f.catalogItemId || null,
      quantity: f.quantity,
      donorDisplay: f.donorDisplay,
      donorName: f.donorDisplay === 'Named' ? f.donorName.trim() || null : null,
    });
    if (ok) this.suspended.set({ ...this.emptySuspended(), categoryId: f.categoryId, catalogItemId: f.catalogItemId });
  }

  protected async addDaily(event: Event): Promise<void> {
    event.preventDefault();
    const f = this.daily();
    const title = this.titleFor(f);
    const window = !!f.availableFrom || !!f.availableTo;
    const error = !title
      ? 'Məhsulu seçin və ya adını yazın.'
      : f.dailyQuota < 1 || f.dailyQuota > MAX_QUANTITY
        ? `Gündəlik say 1 ilə ${MAX_QUANTITY} arasında olmalıdır.`
        : window && (!f.availableFrom || !f.availableTo || f.availableFrom === f.availableTo)
          ? 'Vaxt aralığı üçün başlanğıc və son saatı fərqli yazın (və ya ikisini də boş saxlayın).'
          : null;
    this.dailyError.set(error);
    if (error) return;
    const ok = await this.store.addDaily({
      categoryId: f.categoryId,
      title,
      catalogItemId: f.catalogItemId || null,
      dailyQuota: f.dailyQuota,
      availableFrom: f.availableFrom || null,
      availableTo: f.availableTo || null,
      donorDisplay: f.donorDisplay,
      donorName: f.donorDisplay === 'Named' ? f.donorName.trim() || null : null,
      isActive: true,
    });
    if (ok) {
      this.daily.set({ ...this.emptyDaily(), categoryId: f.categoryId });
      this.dailyOpen.set(false);
    }
  }

  protected async remove(offer: OfferDto): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Təklif silinsin?',
      message: `"${offer.title}" artıq qonaqlara görünməyəcək. Rezerv olunmuş kodlar qüvvədə qalır.`,
      confirmLabel: 'Sil',
      danger: true,
    });
    if (ok) await this.store.remove(offer);
  }

  private titleFor(f: { catalogItemId: string; title: string }): string {
    return f.catalogItemId ? (this.store.catalog().find((i) => i.id === f.catalogItemId)?.title ?? '') : f.title.trim();
  }

  private emptySuspended(): SuspendedForm {
    return { catalogItemId: '', title: '', quantity: 1, categoryId: '', donorDisplay: 'Anonymous', donorName: '' };
  }

  private emptyDaily(): DailyForm {
    return { catalogItemId: '', title: '', dailyQuota: 10, categoryId: '', availableFrom: '', availableTo: '', donorDisplay: 'Named', donorName: '' };
  }
}

function clamp(value: number): number {
  return Math.max(1, Math.min(MAX_QUANTITY, value));
}
