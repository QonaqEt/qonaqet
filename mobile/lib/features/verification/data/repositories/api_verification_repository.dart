import '../../../../core/network/api_client.dart';
import '../../../../core/network/json.dart';
import '../../domain/entities/my_verifications.dart';
import '../../domain/repositories/verification_repository.dart';
import '../dtos/verification_dtos.dart';

final class ApiVerificationRepository implements VerificationRepository {
  ApiVerificationRepository(this._api);

  final ApiClient _api;

  @override
  Future<MyVerifications> mine() async => VerificationDtos.mine(asJson(await _api.get('verification/me')));
}
