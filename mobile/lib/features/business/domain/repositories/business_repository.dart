import '../entities/business.dart';

abstract interface class BusinessRepository {
  /// Yaxınlıq sırası ilə (koordinat verilibsə), aktiv bizneslər.
  Future<List<BusinessSummary>> search(BusinessQuery query);

  /// `GET businesses/{idOrSlug}` — biznes + kataloq.
  Future<BusinessPage> page(String idOrSlug);
}
