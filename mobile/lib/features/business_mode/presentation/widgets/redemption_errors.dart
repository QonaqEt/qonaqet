/// Təhvil/önizləmə xətalarının sabit kodları (backend `Application/Common/Errors`) → işçi üçün nə etməli olduğunu deyən izah.
/// Backend-in mesajı (`title`) yanında göstərilir; naməlum kodda izah yoxdur.
String? redemptionErrorHint(String code) => switch (code) {
  'code_not_found' => 'Kodu yenidən yoxlayın. Kod başqa məkana aid ola və ya səhv yazıla bilər.',
  'already_redeemed' => 'Bu kod artıq təhvil verilib. Eyni kodu ikinci dəfə təhvil vermək olmaz.',
  'gift_expired' => 'Hədiyyənin müddəti bitib, təhvil vermək olmaz. Qalıq göndərənə qaytarılır və ya bağışlanır.',
  'claim_expired' => 'Rezervin 30 dəqiqəlik müddəti bitib. Qonaq tətbiqdə yenidən götürə bilər.',
  'claim_cancelled' => 'Bu rezerv ləğv olunub. Qonaq tətbiqdə yenidən götürə bilər.',
  'gift_not_redeemable' => 'Hədiyyə hələ təhvilə hazır deyil (çatdırılmayıb, ləğv və ya geri qaytarılıb).',
  'gift_insufficient_balance' || 'gift_changed' => 'Hədiyyə elə indi dəyişib. Önizləməni yeniləyib yenidən seçin.',
  'gift_selection_invalid' => 'Təhvil üçün ən azı bir məhsul və ya düzgün məbləğ seçin.',
  'network_voucher_not_accepted' =>
    'Məkanınız QONAQET şəbəkə vauçerlərini qəbul etmir. Sahib bunu biznes parametrlərində aktiv edə bilər.',
  'business_not_active' => 'Biznes hazırda aktiv deyil. Təhvil verilə bilməz.',
  'business_access_denied' => 'Bu biznesdə təhvil üçün icazəniz yoxdur. Sahibdən sizi işçi kimi əlavə etməsini istəyin.',
  'too_many_requests' => 'Çox sayda cəhd edildi. Bir dəqiqə gözləyib yenidən yoxlayın.',
  _ => null,
};
