import { Injectable, inject, signal } from '@angular/core';
import {
  AdminCategoriesApi,
  AdminVerificationsApi,
  FilesApi,
  type AdminVerificationDto,
  type CategoryDto,
  type VerificationStatus,
} from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../errors';

export const PAGE_SIZE = 50;

/** Təsdiq növbəsi: status və kateqoriya filtri, səhifələmə (ən köhnələr əvvəl). */
@Injectable()
export class VerificationsStore {
  private readonly api = inject(AdminVerificationsApi);
  private readonly categoriesApi = inject(AdminCategoriesApi);

  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly items = signal<AdminVerificationDto[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly status = signal<VerificationStatus | ''>('Pending');
  readonly categoryId = signal('');
  readonly categories = signal<CategoryDto[]>([]);
  readonly error = signal<string | null>(null);

  async loadCategories(): Promise<void> {
    try {
      const result = await firstValueFrom(this.categoriesApi.list({ includeDeleted: false, page: 1, pageSize: 50 }));
      this.categories.set(result.items.filter((c) => !c.isOpen));
    } catch {
      // Filtr olmadan da növbə işləyir.
    }
  }

  async load(page = this.page()): Promise<void> {
    this.page.set(page);
    this.state.set('loading');
    this.error.set(null);
    try {
      const result = await firstValueFrom(
        this.api.list({ status: this.status() || undefined, categoryId: this.categoryId() || undefined, page, pageSize: PAGE_SIZE }),
      );
      this.items.set(result.items);
      this.total.set(result.total);
      this.state.set('ready');
    } catch (error) {
      this.error.set(errorMessage(error));
      this.state.set('error');
    }
  }
}

/** Bir sorğu: sənədlərə baxış, təsdiq (müddət dəyişdirilə bilər), rədd (səbəblə), `validUntil` düzəlişi. */
@Injectable()
export class VerificationReviewStore {
  private readonly api = inject(AdminVerificationsApi);
  private readonly categoriesApi = inject(AdminCategoriesApi);
  private readonly files = inject(FilesApi);

  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly item = signal<AdminVerificationDto | null>(null);
  readonly category = signal<CategoryDto | null>(null);
  readonly error = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly busy = signal(false);
  readonly opening = signal<string | null>(null);

  async load(id: string): Promise<void> {
    this.state.set('loading');
    this.error.set(null);
    try {
      const item = await firstValueFrom(this.api.get({ id }));
      this.item.set(item);
      this.category.set(await firstValueFrom(this.categoriesApi.get({ id: item.request.categoryId })).catch(() => null));
      this.state.set('ready');
    } catch (error) {
      this.error.set(errorMessage(error));
      this.state.set('error');
    }
  }

  /** Sənədi yeni pəncərədə açır (auth başlığı lazım olduğu üçün blob URL ilə). */
  async openFile(fileId: string, target: Window | null): Promise<void> {
    this.opening.set(fileId);
    this.actionError.set(null);
    try {
      const blob = await firstValueFrom(this.files.get({ id: fileId }));
      const url = URL.createObjectURL(blob);
      if (target) target.location.href = url;
      else window.open(url, '_blank', 'noopener');
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      target?.close();
      this.actionError.set(errorMessage(error));
    } finally {
      this.opening.set(null);
    }
  }

  approve(validUntil: string | null): Promise<boolean> {
    const id = this.item()!.request.id;
    return this.run(() => firstValueFrom(this.api.approve({ id }, { validUntil })), 'Təsdiqləndi.');
  }

  reject(reason: string): Promise<boolean> {
    const id = this.item()!.request.id;
    return this.run(() => firstValueFrom(this.api.reject({ id }, { reason })), 'Rədd edildi.');
  }

  changeValidUntil(validUntil: string | null): Promise<boolean> {
    const id = this.item()!.request.id;
    return this.run(() => firstValueFrom(this.api.changeValidUntil({ id }, { validUntil })), 'Müddət yeniləndi.');
  }

  private async run(call: () => Promise<AdminVerificationDto['request']>, notice: string): Promise<boolean> {
    this.busy.set(true);
    this.actionError.set(null);
    this.notice.set(null);
    try {
      const request = await call();
      this.item.update((item) => (item ? { ...item, request } : item));
      this.notice.set(notice);
      return true;
    } catch (error) {
      this.actionError.set(errorMessage(error));
      return false;
    } finally {
      this.busy.set(false);
    }
  }
}
