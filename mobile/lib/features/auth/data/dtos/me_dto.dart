import '../../../../core/errors/api_exception.dart';
import '../../domain/entities/current_user.dart';

/// `GET/PATCH me` cavabı → [CurrentUser] (əl ilə mapping; CLAUDE.md → own mapping).
abstract final class MeDto {
  static CurrentUser fromJson(Object? json) {
    if (json is! Map<String, Object?> || json['id'] is! String || json['email'] is! String) {
      throw const UnexpectedResponseException(200);
    }
    final roles = json['roles'];
    return CurrentUser(
      id: json['id']! as String,
      email: json['email']! as String,
      firstName: json['firstName'] as String?,
      lastName: json['lastName'] as String?,
      roles: {if (roles is List) ...roles.whereType<String>()},
    );
  }
}
