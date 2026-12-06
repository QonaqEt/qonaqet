import { Injectable, computed, inject, signal } from '@angular/core';
import { MyBusinessesApi, type MyBusinessDto } from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../errors';

const STORAGE_KEY = 'qn.business-portal.business';

/**
 * Seçilmiş biznes (şəbəkələr üçün): hesabla bağlı aktiv bizneslər `GET business/mine`-dan; seçim yadda saxlanır.
 * Bütün bölmələr biznes id-ni buradan alır (UI guidelines → Naming and structure).
 */
@Injectable({ providedIn: 'root' })
export class BusinessContext {
  private readonly api = inject(MyBusinessesApi);
  private loading: Promise<void> | null = null;

  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly error = signal<string | null>(null);
  readonly businesses = signal<MyBusinessDto[]>([]);
  private readonly selectedId = signal<string | null>(localStorage.getItem(STORAGE_KEY));

  readonly selected = computed(() => {
    const list = this.businesses();
    return list.find((b) => b.businessId === this.selectedId()) ?? list[0] ?? null;
  });
  readonly businessId = computed(() => this.selected()?.businessId ?? null);

  /** Bir dəfə yükləyir; xətadan sonra yenidən çağırmaq olar. */
  load(): Promise<void> {
    if (this.state() === 'ready') return Promise.resolve();
    this.loading ??= this.fetch().finally(() => (this.loading = null));
    return this.loading;
  }

  select(businessId: string): void {
    if (!this.businesses().some((b) => b.businessId === businessId)) return;
    this.selectedId.set(businessId);
    localStorage.setItem(STORAGE_KEY, businessId);
  }

  /** Çıxışda: növbəti istifadəçi öz bizneslərini yükləsin. */
  reset(): void {
    this.businesses.set([]);
    this.state.set('idle');
    this.error.set(null);
  }

  private async fetch(): Promise<void> {
    this.state.set('loading');
    this.error.set(null);
    try {
      const mine = await firstValueFrom(this.api.list());
      this.businesses.set(mine.businesses.filter((b) => b.status === 'Active'));
      this.state.set('ready');
    } catch (error) {
      this.error.set(errorMessage(error));
      this.state.set('error');
    }
  }
}
