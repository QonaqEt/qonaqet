import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, inject, signal, viewChild } from '@angular/core';
import type { CouponDto } from '@qonaqet/api-client';
import { Button } from '@qonaqet/ui';
import { formatBakuDay, formatBakuTime } from '@qonaqet/util';
import { BrandStore } from './brand.store';

/** Brend kuponları (E17-T09): kodu yoxla (kassa ekranı kimi: sahə həmişə fokusda) və kupon statistikası. Rol: BrandUser. */
@Component({
  selector: 'qn-brand-page',
  imports: [Button],
  providers: [BrandStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './brand-page.html',
  styleUrls: ['../page.css', './brand-page.css'],
})
export class BrandPage {
  protected readonly store = inject(BrandStore);
  protected readonly formatDay = formatBakuDay;
  protected readonly formatTime = formatBakuTime;
  protected readonly code = signal('');
  protected readonly codeError = signal<string | null>(null);
  private readonly codeInput = viewChild<ElementRef<HTMLInputElement>>('codeInput');

  constructor() {
    void this.store.load();
    afterNextRender(() => this.codeInput()?.nativeElement.focus());
  }

  protected isRunning(coupon: CouponDto): boolean {
    const now = Date.now();
    return coupon.isActive && Date.parse(coupon.validFrom) <= now && now < Date.parse(coupon.validUntil);
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    const code = this.code().trim().toUpperCase();
    if (!code) {
      this.codeError.set('Müştərinin kodunu yazın və ya skan edin.');
      this.focus();
      return;
    }
    this.codeError.set(null);
    if (await this.store.validate(code)) {
      this.code.set('');
      // Bağlama dəyəri dəyişməmiş ola bilər (yazı ilə yeniləmə arasında render olmayıb): sahəni birbaşa təmizlə.
      const input = this.codeInput()?.nativeElement;
      if (input) input.value = '';
    }
    this.focus();
  }

  private focus(): void {
    setTimeout(() => this.codeInput()?.nativeElement.focus());
  }
}
