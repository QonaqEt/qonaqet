import { Injectable, inject, signal } from '@angular/core';
import {
  AdminCategoriesApi,
  AdminPlusApi,
  type BrandDto,
  type BrandRequest,
  type CategoryDto,
  type CouponDto,
  type CreateCouponRequest,
  type UpdateCouponRequest,
} from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../errors';

/** QONAQET Plus: brendlər, brend istifadəçiləri, kuponlar və unikal kodların yüklənməsi. */
@Injectable()
export class PlusStore {
  private readonly api = inject(AdminPlusApi);
  private readonly categoriesApi = inject(AdminCategoriesApi);

  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly brands = signal<BrandDto[]>([]);
  readonly categories = signal<CategoryDto[]>([]);
  readonly selectedBrand = signal<BrandDto | null>(null);
  readonly coupons = signal<CouponDto[]>([]);
  readonly couponsState = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly formError = signal<string | null>(null);
  readonly busy = signal(false);

  async load(): Promise<void> {
    this.state.set('loading');
    this.error.set(null);
    try {
      const [brands, categories] = await Promise.all([
        firstValueFrom(this.api.listBrands()),
        firstValueFrom(this.categoriesApi.list({ page: 1, pageSize: 50 })),
      ]);
      this.brands.set(brands);
      this.categories.set(categories.items);
      this.state.set('ready');
    } catch (error) {
      this.error.set(errorMessage(error));
      this.state.set('error');
    }
  }

  async selectBrand(brand: BrandDto): Promise<void> {
    this.selectedBrand.set(brand);
    this.couponsState.set('loading');
    try {
      this.coupons.set(await firstValueFrom(this.api.listCoupons({ brandId: brand.id })));
      this.couponsState.set('ready');
    } catch (error) {
      this.error.set(errorMessage(error));
      this.couponsState.set('error');
    }
  }

  saveBrand(id: string | null, body: BrandRequest): Promise<boolean> {
    return this.run(async () => {
      const saved = await firstValueFrom(id ? this.api.updateBrand({ brandId: id }, body) : this.api.createBrand(body));
      this.brands.update((list) => (id ? list.map((b) => (b.id === saved.id ? saved : b)) : [...list, saved]));
      if (this.selectedBrand()?.id === saved.id) this.selectedBrand.set(saved);
      return `Saxlanıldı: ${saved.name}`;
    });
  }

  assignUser(brand: BrandDto, email: string): Promise<boolean> {
    return this.run(async () => {
      await firstValueFrom(this.api.assignBrandUser({ brandId: brand.id }, { email }));
      return `${email} ${brand.name} brendinə bağlandı.`;
    });
  }

  createCoupon(body: CreateCouponRequest): Promise<boolean> {
    return this.run(async () => {
      const created = await firstValueFrom(this.api.createCoupon(body));
      this.coupons.update((list) => [created, ...list]);
      return `Kupon yaradıldı: ${created.title}`;
    });
  }

  updateCoupon(coupon: CouponDto, body: UpdateCouponRequest): Promise<boolean> {
    return this.run(async () => {
      const updated = await firstValueFrom(this.api.updateCoupon({ couponId: coupon.id }, body));
      this.coupons.update((list) => list.map((c) => (c.id === updated.id ? updated : c)));
      return `Saxlanıldı: ${updated.title}`;
    });
  }

  addCodes(coupon: CouponDto, codes: string[]): Promise<boolean> {
    return this.run(async () => {
      const result = await firstValueFrom(this.api.addCodes({ couponId: coupon.id }, { codes }));
      const brand = this.selectedBrand();
      if (brand) this.coupons.set(await firstValueFrom(this.api.listCoupons({ brandId: brand.id })));
      return `${result.added} kod əlavə olundu${result.duplicates ? `, ${result.duplicates} təkrar kod atıldı` : ''}.`;
    });
  }

  clearFormError(): void {
    this.formError.set(null);
  }

  private async run(call: () => Promise<string>): Promise<boolean> {
    this.busy.set(true);
    this.formError.set(null);
    this.notice.set(null);
    try {
      this.notice.set(await call());
      return true;
    } catch (error) {
      this.formError.set(errorMessage(error));
      return false;
    } finally {
      this.busy.set(false);
    }
  }
}
