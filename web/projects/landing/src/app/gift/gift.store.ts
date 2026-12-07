import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { PublicGiftsApi, type PublicGiftDto, type PublicGiftPreviewDto } from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';

export type GiftViewState = 'loading' | 'content' | 'not-found' | 'error';

/** ProblemDetails `code` → mətn (hədiyyə səhifəsi). */
export function giftErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const code = (error.error as { code?: string } | null)?.code;
    if (code === 'otp_invalid') return 'Kod yanlışdır və ya vaxtı bitib.';
    if (code === 'otp_send_limit') return 'Çox sayda kod istənilib. Bir az sonra yenidən cəhd edin.';
    if (code === 'gift_already_claimed') return 'Bu hədiyyə artıq başqa hesaba əlavə olunub.';
    if (code === 'gift_changed') return 'Hədiyyə elə indi dəyişdi. Yenidən yoxlayın.';
    if (code === 'user_blocked') return 'Hesabınız bloklanıb.';
    if (error.status === 429) return 'Çox cəhd oldu. Bir az sonra yenidən yoxlayın.';
    if (error.status === 400) return 'Məlumatı yoxlayın.';
    if (error.status === 0) return 'Serverə qoşulmaq olmadı.';
  }
  return 'Xəta baş verdi. Yenidən cəhd edin.';
}

function isNotFound(error: unknown): boolean {
  return error instanceof HttpErrorResponse && error.status === 404;
}

/**
 * Hədiyyə səhifəsinin vəziyyəti. İki addım:
 * 1. `preview` (SSR-də də): yalnız tema və göndərən — link önizləməsi (WhatsApp, Telegram) hədiyyəni "baxıldı" etmir.
 * 2. `load` (yalnız brauzerdə): tam hədiyyə; ilk açılış göndərənə "Hədiyyənizə baxıldı" bildirişi göndərir.
 */
@Injectable()
export class GiftStore {
  private readonly api = inject(PublicGiftsApi);

  readonly preview = signal<PublicGiftPreviewDto | null>(null);
  readonly gift = signal<PublicGiftDto | null>(null);
  readonly state = signal<GiftViewState>('loading');
  readonly error = signal<string | null>(null);

  async loadPreview(token: string): Promise<void> {
    try {
      const preview = await firstValueFrom(this.api.preview({ token }));
      // Tam hədiyyə artıq gəlibsə, onun məlumatı üstündür.
      if (!this.gift()) this.preview.set(preview);
    } catch (error) {
      if (isNotFound(error)) this.state.set('not-found');
      // Digər xətalar: önizləmə məcburi deyil, tam yükləmə özü xətanı göstərəcək.
    }
  }

  async load(token: string): Promise<void> {
    this.state.set('loading');
    this.error.set(null);
    try {
      const gift = await firstValueFrom(this.api.get({ token }));
      this.gift.set(gift);
      this.preview.set({ theme: gift.theme, senderName: gift.senderName });
      this.state.set('content');
    } catch (error) {
      if (isNotFound(error)) {
        this.state.set('not-found');
        return;
      }
      this.error.set(giftErrorMessage(error));
      this.state.set('error');
    }
  }

  /** Hədiyyə hesaba əlavə olundu: səhifə yenidən yüklənmədən göstərilir. */
  markClaimed(): void {
    this.gift.update((gift) => (gift ? { ...gift, isClaimedToAccount: true } : gift));
  }
}
