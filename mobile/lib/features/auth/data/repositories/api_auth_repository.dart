import '../../../../core/errors/api_exception.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/storage/token_storage.dart';
import '../../domain/entities/current_user.dart';
import '../../domain/repositories/auth_repository.dart';
import '../dtos/me_dto.dart';

final class ApiAuthRepository implements AuthRepository {
  ApiAuthRepository(this._api, this._tokens);

  final ApiClient _api;
  final TokenStorage _tokens;

  @override
  Future<void> sendCode(String email) =>
      _api.post('auth/otp/send', body: {'email': email.trim()}, auth: false);

  @override
  Future<CurrentUser> verifyCode(String email, String code) async {
    final json = await _api.post('auth/otp/verify', body: {'email': email.trim(), 'code': code}, auth: false);
    if (json is! Map<String, Object?> || json['tokens'] is! Map<String, Object?>) {
      throw const UnexpectedResponseException(200);
    }
    await _tokens.write(SessionTokens.fromJson(json['tokens']! as Map<String, Object?>));
    return _me();
  }

  @override
  Future<CurrentUser> completeProfile(String firstName) async =>
      MeDto.fromJson(await _api.patch('me', body: {'firstName': firstName.trim()}));

  @override
  Future<CurrentUser?> restore() async {
    if (await _tokens.read() == null) {
      return null;
    }
    try {
      return await _me();
    } on SessionExpiredException {
      return null;
    }
  }

  @override
  Future<void> logout() async {
    final session = await _tokens.read();
    await _tokens.clear();
    if (session != null) {
      try {
        await _api.post('auth/logout', body: {'refreshToken': session.refreshToken}, auth: false);
      } on ApiException {
        // Lokal çıxış artıq baş verib; server tərəfi token-in vaxtı bitəndə özü düşür.
      }
    }
  }

  @override
  Future<void> forget() => _tokens.clear();

  Future<CurrentUser> _me() async => MeDto.fromJson(await _api.get('me'));
}
