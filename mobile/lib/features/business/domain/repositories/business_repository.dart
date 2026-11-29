import '../entities/business.dart';

abstract interface class BusinessRepository {
  /// Yaxınlıq sırası ilə (koordinat verilibsə), aktiv bizneslər.
  Future<List<BusinessSummary>> search(BusinessQuery query);

  /// `GET businesses/{idOrSlug}` — biznes + kataloq.
  Future<BusinessPage> page(String idOrSlug);

  /// Biznes müraciəti. Xətalar: `voen_already_registered`, `business_application_pending`, sahə xətaları.
  Future<void> apply(BusinessApplication application);
}
