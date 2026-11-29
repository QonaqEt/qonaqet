import '../../../../core/network/api_client.dart';
import '../../../../core/network/json.dart';
import '../../domain/entities/business.dart';
import '../../domain/repositories/business_repository.dart';
import '../dtos/business_dtos.dart';

final class ApiBusinessRepository implements BusinessRepository {
  ApiBusinessRepository(this._api);

  final ApiClient _api;

  @override
  Future<List<BusinessSummary>> search(BusinessQuery query) async {
    final json = await _api.get(
      'businesses',
      auth: false,
      query: {
        if (query.latitude case final lat?) 'lat': '$lat',
        if (query.longitude case final lng?) 'lng': '$lng',
        if (query.radiusKm case final r?) 'radiusKm': '$r',
        if (query.type case final t?) 'type': enumWire(t),
        if (query.acceptsPool case final p?) 'acceptsPool': '$p',
        if (query.acceptsNetworkVouchers case final n?) 'acceptsNetworkVouchers': '$n',
        'pageSize': '${query.pageSize}',
      },
    );
    return asItems(json, BusinessDtos.summary);
  }

  @override
  Future<BusinessPage> page(String idOrSlug) async =>
      BusinessDtos.page(asJson(await _api.get('businesses/${Uri.encodeComponent(idOrSlug)}', auth: false)));

  static const _days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  @override
  Future<void> apply(BusinessApplication a) => _api.post(
    'businesses/apply',
    body: {
      'name': a.name.trim(),
      'type': enumWire(a.type),
      'voen': a.voen.trim(),
      'address': a.address.trim(),
      'latitude': a.latitude,
      'longitude': a.longitude,
      'phone': a.phone,
      'email': a.email.trim(),
      'iban': a.iban,
      'workingHours': [
        for (final h in a.workingHours) {'day': _days[h.day % 7], 'opens': h.opens, 'closes': h.closes},
      ],
    },
  );
}
