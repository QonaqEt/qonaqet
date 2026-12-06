import { Injectable, inject, signal } from '@angular/core';
import { BrandCouponsApi, type CouponDto, type CouponValidationDto } from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../errors';

export type ValidationResult = { ok: true; value: CouponValidationDto } | { ok: false; message: string };

/** Brend istifadəçisi: kupon statistikası və müştərinin kodunu yoxlama (unikal kod istifadə olunmuş kimi işarələnir). */
@Injectable()
export class BrandStore {
  private readonly api = inject(BrandCouponsApi);

  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly coupons = signal<CouponDto[]>([]);
  readonly error = signal<string | null>(null);
  readonly validating = signal(false);
  readonly result = signal<ValidationResult | null>(null);

  async load(): Promise<void> {
    this.state.set('loading');
    this.error.set(null);
    try {
      this.coupons.set(await firstValueFrom(this.api.list()));
      this.state.set('ready');
    } catch (error) {
      this.error.set(errorMessage(error));
      this.state.set('error');
    }
  }

  async validate(code: string): Promise<boolean> {
    this.validating.set(true);
    this.result.set(null);
    try {
      const value = await firstValueFrom(this.api.validate({ code }));
      this.result.set({ ok: true, value });
      this.coupons.update((list) =>
        list.map((c) => (c.id === value.couponId && c.codes ? { ...c, codes: { ...c.codes, used: c.codes.used + 1 } } : c)),
      );
      return true;
    } catch (error) {
      this.result.set({ ok: false, message: errorMessage(error) });
      return false;
    } finally {
      this.validating.set(false);
    }
  }
}
