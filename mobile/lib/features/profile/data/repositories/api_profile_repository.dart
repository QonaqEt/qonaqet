import '../../../../core/network/api_client.dart';
import '../../domain/repositories/profile_repository.dart';

final class ApiProfileRepository implements ProfileRepository {
  ApiProfileRepository(this._api);

  final ApiClient _api;

  @override
  Future<void> deleteAccount({String? reason}) =>
      _api.delete('me', query: {if (reason != null && reason.trim().isNotEmpty) 'reason': reason.trim()});
}
