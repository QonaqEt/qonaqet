import 'package:flutter/foundation.dart';

import '../../../../core/errors/api_exception.dart';
import '../../domain/entities/current_user.dart';
import '../../domain/repositories/auth_repository.dart';

enum SessionStatus {
  /// Tətbiq açılır, saxlanan sessiya yoxlanır.
  unknown,
  signedOut,

  /// Kod təsdiqləndi, ad addımı qalıb.
  needsProfile,
  signedIn,
}

/// Sessiya vəziyyəti — router bunu `refreshListenable` kimi dinləyir (auth guard-lar).
class SessionStore extends ChangeNotifier {
  SessionStore(this._auth);

  final AuthRepository _auth;

  SessionStatus _status = SessionStatus.unknown;
  CurrentUser? _user;

  /// Sessiya serverdə bitəndə (refresh alınmadı) login ekranında göstərilir.
  String? expiredMessage;

  SessionStatus get status => _status;
  CurrentUser? get user => _user;

  Future<void> restore() async {
    try {
      _set(await _auth.restore());
    } on ApiException {
      // Offline və s.: sessiya saxlanılıb, amma istifadəçi məlumatı alınmadı — girişə yönləndir, token-ə toxunma.
      _status = SessionStatus.signedOut;
      notifyListeners();
    }
  }

  void signedIn(CurrentUser user) {
    expiredMessage = null;
    _set(user);
  }

  /// Çıxışdan əvvəl, sessiya hələ etibarlıyken (məs. push token-in backend-dən silinməsi).
  Future<void> Function()? beforeLogout;

  Future<void> logout() async {
    await beforeLogout?.call();
    await _auth.logout();
    _set(null);
  }

  /// ApiClient-in `onSessionExpired`-i: token-lər artıq silinib.
  void expired(SessionExpiredException reason) {
    if (_status == SessionStatus.signedOut) {
      return;
    }
    expiredMessage = reason.userMessage;
    _set(null);
  }

  void _set(CurrentUser? user) {
    _user = user;
    _status = switch (user) {
      null => SessionStatus.signedOut,
      CurrentUser(profileCompleted: false) => SessionStatus.needsProfile,
      _ => SessionStatus.signedIn,
    };
    notifyListeners();
  }
}
