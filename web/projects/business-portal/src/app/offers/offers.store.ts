import { Injectable, computed, inject, signal } from '@angular/core';
import {
  BusinessOffersApi,
  BusinessPanelApi,
  CategoriesApi,
  type CatalogItemDto,
  type CategoryDto,
  type DailyOfferRequest,
  type OfferDto,
  type SuspendedOfferRequest,
} from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { BusinessContext } from '../business/business-context';
import { errorMessage } from '../errors';

/**
 * Sosial təkliflər: gündəlik (sahib) və askıda (sahib + işçi). Kateqoriyalar `GET categories`-dən dinamikdir; işçi həssas
 * kateqoriyaları seçimdə görmür (siyahıda isə backend onları "Qonaq" kimi göstərir).
 */
@Injectable()
export class OffersStore {
  private readonly offersApi = inject(BusinessOffersApi);
  private readonly panelApi = inject(BusinessPanelApi);
  private readonly categoriesApi = inject(CategoriesApi);
  private readonly context = inject(BusinessContext);

  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly offers = signal<OfferDto[]>([]);
  readonly catalog = signal<CatalogItemDto[]>([]);
  private readonly allCategories = signal<CategoryDto[]>([]);
  readonly error = signal<string | null>(null);
  readonly saving = signal<'suspended' | 'daily' | null>(null);
  readonly notice = signal<string | null>(null);

  /** Bu biznesdə sahib (gündəlik təklif yaradır, redaktə edir, silir). */
  readonly isOwner = computed(() => this.context.selected()?.role === 'Owner');

  readonly categories = computed(() =>
    this.allCategories()
      .filter((c) => c.isActive && !c.isDeleted && (this.isOwner() || c.privacyLevel === 'Public'))
      .sort((a, b) => a.sortOrder - b.sortOrder),
  );
  readonly daily = computed(() => this.offers().filter((o) => o.type === 'BusinessDaily'));
  readonly suspended = computed(() => this.offers().filter((o) => o.type === 'Suspended'));
  readonly activeCatalog = computed(() => this.catalog().filter((i) => i.isActive));

  private businessId(): string {
    const id = this.context.businessId();
    if (!id) throw new Error('Biznes seçilməyib.');
    return id;
  }

  async load(): Promise<void> {
    if (!this.context.businessId()) return;
    this.state.set('loading');
    this.error.set(null);
    try {
      const businessId = this.businessId();
      const [offers, catalog, categories] = await Promise.all([
        firstValueFrom(this.offersApi.list({ businessId })),
        firstValueFrom(this.panelApi.listCatalog({ businessId })),
        firstValueFrom(this.categoriesApi.list()),
      ]);
      this.offers.set(offers);
      this.catalog.set(catalog);
      this.allCategories.set(categories);
      this.state.set('ready');
    } catch (error) {
      this.error.set(errorMessage(error));
      this.state.set('error');
    }
  }

  async addSuspended(request: SuspendedOfferRequest): Promise<boolean> {
    return this.create('suspended', () => this.offersApi.createSuspended({ businessId: this.businessId() }, request), (o) =>
      `Askıya əlavə olundu: ${o.totalQuantity} × ${o.title}`,
    );
  }

  async addDaily(request: DailyOfferRequest): Promise<boolean> {
    return this.create('daily', () => this.offersApi.createDaily({ businessId: this.businessId() }, request), (o) => `Gündəlik təklif yaradıldı: ${o.title}`);
  }

  async setActive(offer: OfferDto, isActive: boolean): Promise<void> {
    this.error.set(null);
    try {
      const updated = await firstValueFrom(
        this.offersApi.update(
          { businessId: this.businessId(), offerId: offer.id },
          {
            title: offer.title,
            catalogItemId: offer.catalogItemId ?? null,
            dailyQuota: offer.dailyQuota,
            availableFrom: offer.availableFrom ?? null,
            availableTo: offer.availableTo ?? null,
            donorDisplay: offer.donorDisplay,
            donorName: offer.donorName ?? null,
            isActive,
          },
        ),
      );
      this.offers.update((list) => list.map((o) => (o.id === offer.id ? updated : o)));
      this.notice.set(`${isActive ? 'Aktivləşdi' : 'Dayandırıldı'}: ${offer.title}`);
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  async remove(offer: OfferDto): Promise<void> {
    this.error.set(null);
    try {
      await firstValueFrom(this.offersApi.delete({ businessId: this.businessId(), offerId: offer.id }));
      this.offers.update((list) => list.filter((o) => o.id !== offer.id));
      this.notice.set(`Silindi: ${offer.title}`);
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  private async create(
    kind: 'suspended' | 'daily',
    call: () => ReturnType<BusinessOffersApi['createDaily']>,
    message: (offer: OfferDto) => string,
  ): Promise<boolean> {
    this.saving.set(kind);
    this.error.set(null);
    try {
      const offer = await firstValueFrom(call());
      this.offers.update((list) => [offer, ...list]);
      this.notice.set(message(offer));
      return true;
    } catch (error) {
      this.error.set(errorMessage(error));
      return false;
    } finally {
      this.saving.set(null);
    }
  }
}
