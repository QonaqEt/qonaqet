import { Injectable, inject, signal } from '@angular/core';
import {
  BusinessesApi,
  CorporateApi,
  type CatalogItemDto,
  type CorporateDto,
  type CorporateOrderDto,
  type CreateOrderRequest,
  type PublicBusinessDto,
} from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../errors';

/** Sihirbazın 1-ci addımı: şirkət profili (brend), bizneslər və seçilmiş biznesin hədiyyə edilə bilən kataloqu. */
@Injectable()
export class NewOrderStore {
  private readonly api = inject(CorporateApi);
  private readonly businessesApi = inject(BusinessesApi);

  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly corporate = signal<CorporateDto | null>(null);
  readonly businesses = signal<PublicBusinessDto[]>([]);
  readonly catalog = signal<CatalogItemDto[]>([]);
  readonly catalogState = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly error = signal<string | null>(null);
  readonly formError = signal<string | null>(null);
  readonly saving = signal(false);

  async load(): Promise<void> {
    this.state.set('loading');
    this.error.set(null);
    try {
      const [corporate, businesses] = await Promise.all([
        firstValueFrom(this.api.me()),
        firstValueFrom(this.businessesApi.search({ page: 1, pageSize: 50 })),
      ]);
      this.corporate.set(corporate);
      this.businesses.set([...businesses.items].sort((a, b) => a.name.localeCompare(b.name, 'az')));
      this.state.set('ready');
    } catch (error) {
      this.error.set(errorMessage(error));
      this.state.set('error');
    }
  }

  async loadCatalog(businessId: string): Promise<void> {
    this.catalog.set([]);
    if (!businessId) {
      this.catalogState.set('idle');
      return;
    }
    this.catalogState.set('loading');
    try {
      const page = await firstValueFrom(this.businessesApi.get({ idOrSlug: businessId }));
      this.catalog.set(page.catalog.filter((item) => item.isActive && item.isGiftable));
      this.catalogState.set('ready');
    } catch {
      this.catalogState.set('error');
    }
  }

  async create(body: CreateOrderRequest): Promise<CorporateOrderDto | null> {
    this.saving.set(true);
    this.formError.set(null);
    try {
      return await firstValueFrom(this.api.createOrder(body));
    } catch (error) {
      this.formError.set(errorMessage(error));
      return null;
    } finally {
      this.saving.set(false);
    }
  }
}
