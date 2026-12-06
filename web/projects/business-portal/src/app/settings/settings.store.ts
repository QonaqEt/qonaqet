import { Injectable, inject, signal } from '@angular/core';
import { BusinessPanelApi, type BusinessDto, type SettingsRequest } from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { BusinessContext } from '../business/business-context';
import { errorMessage } from '../errors';

/** Voucher hədləri (backend `Business.VoucherLimitFloorQepik` / `CeilingQepik`): 1–1000 AZN. */
export const VOUCHER_FLOOR_QEPIK = 100;
export const VOUCHER_CEILING_QEPIK = 100_000;

/** Biznes parametrləri: hovuz, şəbəkə vauçeri, voucher min/max. Yalnız sahib. */
@Injectable()
export class SettingsStore {
  private readonly api = inject(BusinessPanelApi);
  private readonly context = inject(BusinessContext);

  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly business = signal<BusinessDto | null>(null);
  readonly error = signal<string | null>(null);
  readonly saving = signal(false);
  readonly notice = signal<string | null>(null);

  async load(): Promise<void> {
    const businessId = this.context.businessId();
    if (!businessId) return;
    this.state.set('loading');
    this.error.set(null);
    try {
      this.business.set(await firstValueFrom(this.api.get({ businessId })));
      this.state.set('ready');
    } catch (error) {
      this.error.set(errorMessage(error));
      this.state.set('error');
    }
  }

  async save(request: SettingsRequest): Promise<boolean> {
    this.saving.set(true);
    this.error.set(null);
    this.notice.set(null);
    try {
      this.business.set(await firstValueFrom(this.api.changeSettings({ businessId: this.context.businessId()! }, request)));
      this.notice.set('Parametrlər yadda saxlandı.');
      return true;
    } catch (error) {
      this.error.set(errorMessage(error));
      return false;
    } finally {
      this.saving.set(false);
    }
  }
}
