import '../../../../core/network/api_client.dart';
import '../../../../core/network/json.dart';
import '../../domain/entities/staff_business.dart';
import '../../domain/repositories/business_mode_repository.dart';

final class ApiBusinessModeRepository implements BusinessModeRepository {
  ApiBusinessModeRepository(this._api);

  final ApiClient _api;

  @override
  Future<List<StaffBusiness>> myBusinesses() async {
    final j = asJson(await _api.get('business/mine'));
    return [
      for (final b in j.list('businesses', (b) => b))
        // Rolsuz yazı (baxılmamış müraciət) biznes rejimində iş deyil.
        if (b.strOrNull('role') != null)
          StaffBusiness(
            id: b.str('businessId'),
            name: b.str('name'),
            slug: b.strOrNull('slug') ?? '',
            type: b.strOrNull('type') ?? 'Other',
            status: b.enumValue('status', StaffBusinessStatus.values, StaffBusinessStatus.pending),
            role: b.enumValue('role', StaffRole.values, StaffRole.staff),
          ),
    ];
  }
}
