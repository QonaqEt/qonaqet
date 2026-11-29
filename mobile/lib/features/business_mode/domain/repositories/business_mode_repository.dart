import '../entities/staff_business.dart';

/// Biznes rejiminin (piştaxta) backend əməliyyatları. Bütün panel endpoint-ləri biznesi URL-də açıq tələb edir.
abstract interface class BusinessModeRepository {
  /// `GET business/mine` — aktorun üzv olduğu bizneslər (şəbəkə üçün bir neçə).
  Future<List<StaffBusiness>> myBusinesses();
}
