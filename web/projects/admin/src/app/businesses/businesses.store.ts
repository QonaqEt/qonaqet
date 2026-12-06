import { Injectable, inject, signal } from '@angular/core';
import { AdminBusinessesApi, type BusinessDto, type BusinessStatus } from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../errors';
import { PagedList } from '../shared/paged-list';

/** Bizneslər: status filtri (müraciət növbəsi), silinmişlər, aktivləşdirmə, dayandırma, soft delete və bərpa. */
@Injectable()
export class BusinessesStore {
  private readonly api = inject(AdminBusinessesApi);

  readonly status = signal<BusinessStatus | ''>('');
  readonly includeDeleted = signal(false);
  readonly list = new PagedList<BusinessDto>((page, pageSize) =>
    this.api.list({ status: this.status() || undefined, includeDeleted: this.includeDeleted(), page, pageSize }),
  );
  readonly notice = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly busyId = signal<string | null>(null);

  activate(business: BusinessDto): Promise<void> {
    return this.run(business, () => firstValueFrom(this.api.activate({ id: business.id })), 'Aktivləşdirildi');
  }

  suspend(business: BusinessDto, reason: string): Promise<void> {
    return this.run(business, () => firstValueFrom(this.api.suspend({ id: business.id }, { reason })), 'Dayandırıldı');
  }

  setSandbox(business: BusinessDto, isSandbox: boolean): Promise<void> {
    return this.run(business, () => firstValueFrom(this.api.setSandbox({ id: business.id }, { isSandbox })), isSandbox ? 'Sandbox edildi' : 'Real biznes edildi');
  }

  async remove(business: BusinessDto, reason: string): Promise<void> {
    await this.run(business, async () => {
      await firstValueFrom(this.api.delete({ id: business.id, reason }));
      await this.list.load();
      return null;
    }, 'Silindi');
  }

  async restore(business: BusinessDto): Promise<void> {
    await this.run(business, async () => {
      await firstValueFrom(this.api.restore({ id: business.id }));
      await this.list.load();
      return null;
    }, 'Bərpa olundu');
  }

  private async run(business: BusinessDto, call: () => Promise<BusinessDto | null>, notice: string): Promise<void> {
    this.busyId.set(business.id);
    this.actionError.set(null);
    this.notice.set(null);
    try {
      const updated = await call();
      if (updated) this.list.replace((b) => b.id === updated.id, updated);
      this.notice.set(`${notice}: ${business.name}`);
    } catch (error) {
      this.actionError.set(errorMessage(error));
    } finally {
      this.busyId.set(null);
    }
  }
}
