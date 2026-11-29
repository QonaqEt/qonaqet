import '../entities/day_redemptions.dart';
import '../entities/redemption.dart';
import '../entities/staff_business.dart';
import '../entities/suspended_entry.dart';

/// Biznes rejiminin (piştaxta) backend əməliyyatları. Bütün panel endpoint-ləri biznesi URL-də açıq tələb edir.
/// Kod bearer-dir: həmişə body-də göndərilir, URL-ə və loga düşmür.
abstract interface class BusinessModeRepository {
  /// `GET business/mine` — aktorun üzv olduğu bizneslər (şəbəkə üçün bir neçə).
  Future<List<StaffBusiness>> myBusinesses();

  /// `POST business/{id}/redeem/preview`. Xətalar: `code_not_found`, `network_voucher_not_accepted`, `business_access_denied`.
  Future<RedemptionPreview> preview(String businessId, String code);

  /// `POST business/{id}/redeem`. Xətalar: `already_redeemed`, `claim_expired`, `gift_expired`, `gift_insufficient_balance`,
  /// `gift_selection_invalid`, `gift_changed`. Eyni [idempotencyKey] təkrar cəhddə eyni təhvili göstərir.
  Future<RedemptionPreview> redeem(String businessId, String code, RedemptionSelection selection, {required String idempotencyKey});

  /// `GET business/{id}/redemptions` — bugünkü (Bakı günü) təhvillər və sürətli statistika; işçi də görür.
  Future<DayRedemptions> today(String businessId);

  /// `GET business/{id}/catalog` — işçi də görür.
  Future<List<CounterCatalogItem>> catalog(String businessId);

  /// `GET business/{id}/offers` — yalnız askıda təklifləri.
  Future<List<SuspendedOffer>> suspendedOffers(String businessId);

  /// `POST business/{id}/offers/suspended`. Əlavə edən işçi serverdə qeyd olunur. Xətalar: `donor_not_found`,
  /// `offer_catalog_item_invalid`, `category_inactive`, sahə xətaları.
  Future<SuspendedOffer> addSuspended(String businessId, SuspendedEntry entry);
}
