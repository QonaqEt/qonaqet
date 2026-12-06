import { Injectable, computed, inject, signal } from '@angular/core';
import { BusinessPanelApi, FilesApi, type CatalogItemDto, type CatalogItemRequest } from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { BusinessContext } from '../business/business-context';
import { errorMessage } from '../errors';

/** Şəkil limiti (backend `FilePolicy`: JPG/PNG, 5 MB). */
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const IMAGE_TYPES = ['image/jpeg', 'image/png'];

export interface CatalogGroup {
  name: string;
  items: CatalogItemDto[];
}

/** Kataloq: siyahı, yaratma/redaktə, şəkil yükləmə və soft delete (yalnız sahib). */
@Injectable()
export class CatalogStore {
  private readonly api = inject(BusinessPanelApi);
  private readonly files = inject(FilesApi);
  private readonly context = inject(BusinessContext);

  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly items = signal<CatalogItemDto[]>([]);
  readonly error = signal<string | null>(null);
  readonly saving = signal(false);
  readonly notice = signal<string | null>(null);

  /** Qruplar ada görə; qrupsuzlar sonda ("Digər"). */
  readonly groups = computed<CatalogGroup[]>(() => {
    const byGroup = new Map<string, CatalogItemDto[]>();
    for (const item of this.items()) {
      const name = item.group?.trim() || '';
      byGroup.set(name, [...(byGroup.get(name) ?? []), item]);
    }
    return [...byGroup.entries()]
      .sort(([a], [b]) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b, 'az')))
      .map(([name, items]) => ({ name: name || 'Digər', items: items.sort((x, y) => x.title.localeCompare(y.title, 'az')) }));
  });
  readonly groupNames = computed(() => [...new Set(this.items().map((i) => i.group?.trim()).filter((g): g is string => !!g))].sort());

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
      this.items.set(await firstValueFrom(this.api.listCatalog({ businessId: this.businessId() })));
      this.state.set('ready');
    } catch (error) {
      this.error.set(errorMessage(error));
      this.state.set('error');
    }
  }

  /** Yaradır (`id` yoxdursa) və ya yeniləyir; uğurda true. Xəta mətni `error`-dadır. */
  async save(request: CatalogItemRequest, id?: string): Promise<boolean> {
    this.saving.set(true);
    this.error.set(null);
    try {
      const businessId = this.businessId();
      const saved = id
        ? await firstValueFrom(this.api.updateCatalogItem({ businessId, itemId: id }, request))
        : await firstValueFrom(this.api.createCatalogItem({ businessId }, request));
      this.items.update((items) => (id ? items.map((i) => (i.id === id ? saved : i)) : [...items, saved]));
      this.notice.set(id ? `Yeniləndi: ${saved.title}` : `Əlavə olundu: ${saved.title}`);
      return true;
    } catch (error) {
      this.error.set(errorMessage(error));
      return false;
    } finally {
      this.saving.set(false);
    }
  }

  async remove(item: CatalogItemDto): Promise<void> {
    this.error.set(null);
    try {
      await firstValueFrom(this.api.deleteCatalogItem({ businessId: this.businessId(), itemId: item.id }));
      this.items.update((items) => items.filter((i) => i.id !== item.id));
      this.notice.set(`Silindi: ${item.title}`);
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  /** Şəkli yükləyir (`CatalogImage`), fayl id-sini qaytarır; ölçü/tip əvvəlcə yerində yoxlanılır. */
  async uploadImage(file: File): Promise<{ fileId: string } | { error: string }> {
    if (!IMAGE_TYPES.includes(file.type)) return { error: 'Yalnız JPG və ya PNG şəkil yükləmək olar.' };
    if (file.size > IMAGE_MAX_BYTES) return { error: 'Şəkil ən çox 5 MB ola bilər.' };
    const form = new FormData();
    form.append('file', file);
    form.append('purpose', 'CatalogImage');
    try {
      return { fileId: (await firstValueFrom(this.files.upload(form))).fileId };
    } catch (error) {
      return { error: errorMessage(error) };
    }
  }
}
