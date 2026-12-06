import { Injectable, inject, signal } from '@angular/core';
import { AdminCategoriesApi, type CategoryDto, type CategoryRequest } from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../errors';

export const PAGE_SIZE = 50;

/** Kateqoriyalar siyahısı: səhifələmə, silinmişlər keçidi, soft delete (səbəblə) və bərpa. */
@Injectable()
export class CategoriesStore {
  private readonly api = inject(AdminCategoriesApi);

  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly items = signal<CategoryDto[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly includeDeleted = signal(false);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);

  async load(page = this.page()): Promise<void> {
    this.page.set(page);
    this.state.set('loading');
    this.error.set(null);
    try {
      const result = await firstValueFrom(this.api.list({ includeDeleted: this.includeDeleted(), page, pageSize: PAGE_SIZE }));
      this.items.set(result.items);
      this.total.set(result.total);
      this.state.set('ready');
    } catch (error) {
      this.error.set(errorMessage(error));
      this.state.set('error');
    }
  }

  setIncludeDeleted(value: boolean): Promise<void> {
    this.includeDeleted.set(value);
    return this.load(1);
  }

  async remove(category: CategoryDto, reason: string): Promise<void> {
    this.error.set(null);
    try {
      await firstValueFrom(this.api.delete({ id: category.id, reason }));
      this.notice.set(`Silindi: ${category.name}`);
      await this.load();
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  async restore(category: CategoryDto): Promise<void> {
    this.error.set(null);
    try {
      await firstValueFrom(this.api.restore({ id: category.id }));
      this.notice.set(`Bərpa olundu: ${category.name}`);
      await this.load();
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }
}

/** Bir kateqoriyanın redaktəsi (və ya yenisi). */
@Injectable()
export class CategoryEditStore {
  private readonly api = inject(AdminCategoriesApi);

  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly category = signal<CategoryDto | null>(null);
  readonly error = signal<string | null>(null);
  readonly saving = signal(false);

  async load(id: string): Promise<void> {
    this.state.set('loading');
    this.error.set(null);
    try {
      this.category.set(await firstValueFrom(this.api.get({ id })));
      this.state.set('ready');
    } catch (error) {
      this.error.set(errorMessage(error));
      this.state.set('error');
    }
  }

  /** Uğurda saxlanmış kateqoriya; xətada mətn qaytarılır ki, formanın üstündə göstərilsin. */
  async save(id: string | null, request: CategoryRequest): Promise<{ ok: true; category: CategoryDto } | { ok: false; error: string }> {
    this.saving.set(true);
    try {
      const category = await firstValueFrom(id ? this.api.update({ id }, request) : this.api.create(request));
      this.category.set(category);
      return { ok: true, category };
    } catch (error) {
      return { ok: false, error: errorMessage(error) };
    } finally {
      this.saving.set(false);
    }
  }
}
