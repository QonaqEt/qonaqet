import { HttpErrorResponse } from '@angular/common/http';

/** ProblemDetails `code` → Azərbaycan mətni (portalda bir yer; UI guidelines → Feedback). */
const MESSAGES: Record<string, string> = {
  category_not_found: 'Kateqoriya tapılmadı.',
  category_code_taken: 'Bu kodla kateqoriya artıq var.',
  category_code_in_use: 'Kateqoriya istifadədədir: kodu dəyişmək olmaz.',
  category_in_use: 'Kateqoriya istifadədədir: silmək olmaz, yalnız deaktiv etmək olar.',
  category_icon_invalid: 'İkon faylı tapılmadı və ya ikon təyinatlı şəkil deyil.',
  color_invalid: 'Rəng #RRGGBB formatında olmalıdır.',
  verification_not_found: 'Təsdiq sorğusu tapılmadı.',
  verification_already_reviewed: 'Bu sorğuya artıq baxılıb. Siyahını yeniləyin.',
  verification_not_approved: 'Müddət yalnız təsdiqlənmiş sorğuda dəyişdirilir.',
  identity_already_used: 'Bu FIN ilə bu kateqoriyada artıq başqa hesab təsdiqlənib.',
  user_not_found: 'İstifadəçi tapılmadı.',
  user_not_deleted: 'Hesab silinməyib: bərpa lazım deyil.',
  email_taken: 'Bu email ilə artıq başqa aktiv hesab var: köhnə hesabı bərpa etmək olmaz.',
  cannot_block_self: 'Öz hesabınızı bloklaya bilməzsiniz.',
  business_not_found: 'Biznes tapılmadı.',
  gift_not_found: 'Hədiyyə tapılmadı.',
  gift_changed: 'Hədiyyə bu arada dəyişdi. Səhifəni yeniləyin.',
  gift_email_not_resendable: 'Email yalnız çatdırılmış, aktiv və email ünvanı olan hədiyyə üçün yenidən göndərilir.',
  gift_not_refundable: 'Bu hədiyyə refund oluna bilməz: aktiv deyil, qalıq yoxdur və ya kartla ödənilməyib.',
  corporate_not_found: 'Şirkət tapılmadı.',
  corporate_invalid: 'Şirkətin adı, VÖEN-i (10 rəqəm), email-i və brend rəngi düzgün olmalıdır.',
  corporate_voen_taken: 'Bu VÖEN ilə şirkət artıq var.',
  corporate_order_not_found: 'Sifariş tapılmadı.',
  corporate_order_not_awaiting_bank_transfer: 'Sifariş bank köçürməsi gözləmir: artıq təsdiqlənib və ya ləğv edilib. Siyahını yeniləyin.',
  campaign_invalid: 'Kampaniya sahələri düzgün deyil (başlıq, slug, tarixlər, məqsəd).',
  campaign_not_found: 'Kampaniya tapılmadı.',
  campaign_slug_taken: 'Bu slug artıq başqa kampaniyadadır.',
  campaign_not_editable: 'Bu kampaniya bu vəziyyətdə dəyişdirilə bilməz.',
  campaign_not_active: 'Kampaniya aktiv deyil: bitmiş kampaniyanın hovuzuna depozit yazılmır.',
  category_inactive: 'Kateqoriya aktiv deyil.',
  pool_not_found: 'Hovuz tapılmadı.',
  payment_not_found: 'Ödəniş tapılmadı.',
  payment_not_confirmed: 'Ödəniş təsdiqlənməyib: refund yalnız ödənilmiş ödənişə edilir.',
  payment_gateway_unavailable: 'Ödəniş sistemi hazırda cavab vermir. Bir azdan yenidən cəhd edin.',
  refund_exceeds_payment: 'Refund məbləği ödənişin qalan hissəsindən çoxdur.',
  refund_rejected: 'Ödəniş sistemi refund-u rədd etdi.',
  payout_exceeds_balance: 'Payout biznesin balansından çoxdur.',
  integration_client_invalid: 'Klientin sahələri düzgün deyil (ad, icazələr, limit).',
  integration_client_not_found: 'Klient tapılmadı.',
  brand_invalid: 'Brendin adı, email-i və saytı düzgün olmalıdır.',
  brand_not_found: 'Brend tapılmadı.',
  coupon_invalid: 'Kuponun sahələri düzgün deyil (başlıq, tarixlər, limit).',
  coupon_not_found: 'Kupon tapılmadı.',
  coupon_not_unique: 'Kod yalnız unikal kodlu kupona yüklənir.',
  coupon_codes_too_many: 'Bir dəfəyə çox kod göndərilib. Hissə-hissə yükləyin.',
  coupon_code_invalid: 'Kodlardan biri düzgün deyil.',
  report_not_found: 'Şikayət tapılmadı.',
  report_already_reviewed: 'Bu şikayətə artıq baxılıb. Siyahını yeniləyin.',
  period_key_invalid: 'Dövr açarı düzgün deyil.',
  points_out_of_range: 'Xal 0 ilə 100 arasında olmalıdır.',
  voucher_step_out_of_range: 'Vauçer addımı 1 ilə 100 AZN arasında olmalıdır.',
  corporate_access_denied: 'Hesabınız şirkətə bağlı deyil. Adminə müraciət edin.',
  corporate_order_not_editable: 'Sifariş artıq ödənişə göndərilib və dəyişdirilə bilməz.',
  corporate_recipients_required: 'Əvvəlcə alıcı siyahısını yükləyin.',
  corporate_csv_invalid: 'CSV faylı oxuna bilmədi: başlıq name,email olmalıdır (ən çox 5 MB).',
  corporate_bank_transfer_requires_donation: 'Bank köçürməsində istifadə olunmayan dəyər yalnız hovuza bağışlana bilər.',
  corporate_order_not_cancellable: 'Ödənilmiş sifariş ləğv edilə bilməz.',
  corporate_report_not_found: 'Hesabat tapılmadı.',
  corporate_report_not_ready: 'Hesabat hələ hazırlanır.',
  gift_scope_invalid: 'Şəbəkə hədiyyəsi yalnız vauçer ola bilər.',
  gift_items_invalid: 'Bir biznesdən 1–10 məhsul seçin.',
  gift_item_unavailable: 'Seçilmiş məhsul hədiyyə üçün mövcud deyil.',
  gift_amount_out_of_range: 'Vauçerin məbləği icazə verilən aralıqda deyil.',
  gift_business_unavailable: 'Bu biznes hazırda hədiyyə qəbul etmir.',
  gift_deliver_at_out_of_range: 'Çatdırılma ən çox 90 gün irəli planlana bilər.',
  gift_expiry_pool_unavailable: 'Bağışlama üçün hovuz tapılmadı.',
  idempotency_key_reused: 'Bu əməliyyat artıq başqa məlumatla göndərilib. Səhifəni yeniləyin.',
  file_not_found: 'Fayl tapılmadı.',
  forbidden: 'Bu əməliyyata icazəniz yoxdur.',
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
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'Serverə qoşulmaq olmadı. İnterneti yoxlayın.';
    if (error.status === 403) return MESSAGES['forbidden'];
    // Backend ProblemDetails mətnləri (title, errors[].message) artıq Azərbaycan dilindədir: validasiya xətaları üçün.
    const problem = error.error as { title?: string; errors?: { message?: string }[] } | null;
    const fields = (Array.isArray(problem?.errors) ? problem.errors : []).map((e) => e.message).filter(Boolean);
    if (fields.length) return fields.join(' ');
    if (code && problem?.title) return problem.title;
  }
  return 'Gözlənilməz xəta baş verdi. Yenidən cəhd edin.';
}
