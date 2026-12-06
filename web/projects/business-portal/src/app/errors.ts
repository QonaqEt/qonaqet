import { HttpErrorResponse } from '@angular/common/http';

/** ProblemDetails `code` → Azərbaycan mətni (portalda bir yer; UI guidelines → Feedback). */
const MESSAGES: Record<string, string> = {
  code_not_found: 'Kod tapılmadı. Kodu yoxlayıb yenidən yazın.',
  already_redeemed: 'Bu kod artıq istifadə olunub.',
  claim_expired: 'Bu kodun vaxtı bitib.',
  claim_cancelled: 'Bu kod ləğv olunub.',
  gift_expired: 'Hədiyyənin vaxtı bitib.',
  gift_not_redeemable: 'Bu hədiyyə hazırda təhvil verilə bilməz.',
  gift_insufficient_balance: 'Hədiyyədə bu qədər qalıq yoxdur.',
  gift_selection_invalid: 'Seçim düzgün deyil: miqdar və ya məbləği yoxlayın.',
  gift_changed: 'Hədiyyə bu arada dəyişdi. Kodu yenidən yoxlayın.',
  network_voucher_not_accepted: 'Bu biznes şəbəkə vauçeri qəbul etmir (Parametrlər).',
  business_not_active: 'Biznes aktiv deyil.',
  business_access_denied: 'Bu biznesə girişiniz yoxdur.',
  forbidden: 'Bu əməliyyata icazəniz yoxdur.',
  redemption_not_found: 'Təhvil tapılmadı (yalnız öz təhvilinizi geri ala bilərsiniz).',
  already_reversed: 'Bu təhvil artıq geri alınıb.',
  reverse_window_passed: 'Geri alma müddəti (15 dəqiqə) bitib.',
  reverse_conflict: 'Təhvil bu arada dəyişdi. Siyahını yeniləyin.',
  range_invalid: 'Tarix aralığı düzgün deyil: başlanğıc sondan əvvəl olmalı, ən çox 92 gün.',
  rate_limited: 'Çox sürətli sorğu. Bir az gözləyib yenidən cəhd edin.',
};

export function errorCode(error: unknown): string | null {
  if (!(error instanceof HttpErrorResponse)) return null;
  if (error.status === 429) return 'rate_limited';
  return (error.error as { code?: string } | null)?.code ?? null;
}

export function errorMessage(error: unknown): string {
  const code = errorCode(error);
  if (code && MESSAGES[code]) return MESSAGES[code];
  if (error instanceof HttpErrorResponse && error.status === 0) return 'Serverə qoşulmaq olmadı. İnterneti yoxlayın.';
  return 'Gözlənilməz xəta baş verdi. Yenidən cəhd edin.';
}
