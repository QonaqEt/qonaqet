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
  catalog_item_not_found: 'Məhsul tapılmadı (silinmiş ola bilər).',
  catalog_image_invalid: 'Şəkil tapılmadı və ya bu biznesə aid deyil. Yenidən yükləyin.',
  file_too_large: 'Fayl çox böyükdür (ən çox 5 MB).',
  file_type_not_allowed: 'Yalnız JPG və ya PNG şəkil yükləmək olar.',
  file_empty: 'Fayl boşdur.',
  offer_not_found: 'Təklif tapılmadı (silinmiş ola bilər).',
  offer_not_editable: 'Bu təklif dəyişdirilə bilməz.',
  offer_catalog_item_invalid: 'Seçilmiş məhsul bu biznesin kataloqunda yoxdur.',
  category_inactive: 'Bu kateqoriya aktiv deyil.',
  category_not_found: 'Kateqoriya tapılmadı.',
  staff_account_not_found: 'Bu email ilə QONAQET hesabı yoxdur. İşçi əvvəlcə tətbiqdə qeydiyyatdan keçməlidir.',
  staff_already_member: 'Bu istifadəçi artıq biznesin üzvüdür.',
  staff_member_not_found: 'Belə işçi tapılmadı (artıq çıxarılmış ola bilər).',
  cannot_remove_owner: 'Biznes sahibini çıxarmaq olmaz.',
  voucher_limit_invalid: 'Vauçer həddi 1 ilə 1000 AZN arasında olmalıdır.',
  voucher_range_invalid: 'Minimum məbləğ maksimumdan böyük ola bilməz.',
  integration_client_not_found: 'Client tapılmadı (ləğv olunmuş ola bilər).',
  integration_client_invalid: 'Client sahələri düzgün deyil: ad, bizneslər və icazələri yoxlayın.',
  scope_not_allowed: 'Biznes client-i yalnız kod yoxlama, təhvil, menyu və webhook icazələrini ala bilər.',
  sandbox_mismatch: 'Sandbox client-i yalnız sandbox biznesləri ilə, real client yalnız real bizneslərlə işləyir.',
  webhook_url_invalid: 'Webhook URL-i https:// ilə olmalıdır (ən çox 500 simvol).',
  webhook_limit_reached: 'Client başına ən çox 10 webhook ola bilər.',
  webhook_not_found: 'Webhook tapılmadı (silinmiş ola bilər).',
  webhook_event_types_invalid: 'Ən azı bir hadisə seçin.',
  webhooks_scope_missing: 'Bu client-in webhook icazəsi yoxdur.',
  webhook_delivery_not_found: 'Çatdırılma tapılmadı.',
  webhook_delivery_busy: 'Çatdırılma elə indi göndərilir; bir az sonra yenidən cəhd edin.',
  certificate_period_invalid: 'Sertifikat yalnız cari və ya keçən ay üçün istənə bilər.',
  certificate_not_eligible: 'Sertifikat yalnız həmin ay biznes reytinqində 1-ci yerdə olan biznesə verilir.',
  certificate_not_found: 'Sertifikat tapılmadı.',
  certificate_not_ready: 'Sertifikat hələ hazırlanır.',
  coupon_code_invalid: 'Kod düzgün deyil. Yoxlayıb yenidən yazın.',
  coupon_code_not_found: 'Bu kod tapılmadı (və ya sizin brendinizə aid deyil).',
  coupon_expired: 'Bu kuponun müddəti bitib və ya hələ başlamayıb.',
  brand_access_denied: 'Hesabınız brendə bağlı deyil.',
  validation_failed: 'Sahələri yoxlayın: bəziləri düzgün doldurulmayıb.',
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
