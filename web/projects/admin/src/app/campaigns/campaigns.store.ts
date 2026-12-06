import { Injectable, inject, signal } from '@angular/core';
import {
  AdminCampaignsApi,
  AdminCategoriesApi,
  AdminCorporatesApi,
  type CampaignDto,
  type CampaignInput,
  type CampaignStatus,
  type CategoryDto,
  type CorporateDto,
} from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../errors';

/** Kateqoriya və şirkət adları (siyahı və forma üçün). */
@Injectable()
export class CampaignLookups {
  private readonly categoriesApi = inject(AdminCategoriesApi);
  private readonly corporatesApi = inject(AdminCorporatesApi);

  readonly categories = signal<CategoryDto[]>([]);
  readonly corporates = signal<CorporateDto[]>([]);

  async load(): Promise<void> {
    const [categories, corporates] = await Promise.all([
      firstValueFrom(this.categoriesApi.list({ page: 1, pageSize: 50 })),
      firstValueFrom(this.corporatesApi.list()),
    ]);
    this.categories.set(categories.items);
    this.corporates.set(corporates);
  }

  categoryName(id: string): string {
    return this.categories().find((c) => c.id === id)?.name ?? '—';
  }

  corporateName(id: string | null | undefined): string | null {
    return id ? (this.corporates().find((c) => c.id === id)?.name ?? null) : null;
  }
}

/** Kampaniyalar: status filtri, aktivləşdirmə (qaralama → aktiv, hovuz yaranır). */
@Injectable()
export class CampaignsStore {
  private readonly api = inject(AdminCampaignsApi);
  readonly lookups = inject(CampaignLookups);

  readonly status = signal<CampaignStatus | ''>('');
  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly campaigns = signal<CampaignDto[]>([]);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly busyId = signal<string | null>(null);

  async load(): Promise<void> {
    this.state.set('loading');
    this.error.set(null);
    try {
      const [campaigns] = await Promise.all([firstValueFrom(this.api.list({ status: this.status() || undefined })), this.lookups.load()]);
      this.campaigns.set(campaigns);
      this.state.set('ready');
    } catch (error) {
      this.error.set(errorMessage(error));
      this.state.set('error');
    }
  }

  async activate(campaign: CampaignDto): Promise<void> {
    this.busyId.set(campaign.id);
    this.actionError.set(null);
    this.notice.set(null);
    try {
      const updated = await firstValueFrom(this.api.activate({ id: campaign.id }));
      this.campaigns.update((list) => list.map((c) => (c.id === updated.id ? updated : c)));
      this.notice.set(`Aktivləşdirildi: ${campaign.title}`);
    } catch (error) {
      this.actionError.set(errorMessage(error));
    } finally {
      this.busyId.set(null);
    }
  }
}

/** Bir kampaniyanın yaradılması / redaktəsi. */
@Injectable()
export class CampaignEditStore {
  private readonly api = inject(AdminCampaignsApi);
  readonly lookups = inject(CampaignLookups);

  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly campaign = signal<CampaignDto | null>(null);
  readonly error = signal<string | null>(null);
  readonly saveError = signal<string | null>(null);
  readonly saving = signal(false);

  async load(id: string | undefined): Promise<void> {
    this.state.set('loading');
    this.error.set(null);
    try {
      const [campaign] = await Promise.all([id ? firstValueFrom(this.api.get({ id })) : Promise.resolve(null), this.lookups.load()]);
      this.campaign.set(campaign);
      this.state.set('ready');
    } catch (error) {
      this.error.set(errorMessage(error));
      this.state.set('error');
    }
  }

  async save(input: CampaignInput): Promise<CampaignDto | null> {
    this.saving.set(true);
    this.saveError.set(null);
    try {
      const current = this.campaign();
      const saved = await firstValueFrom(current ? this.api.update({ id: current.id }, input) : this.api.create(input));
      this.campaign.set(saved);
      return saved;
    } catch (error) {
      this.saveError.set(errorMessage(error));
      return null;
    } finally {
      this.saving.set(false);
    }
  }
}
