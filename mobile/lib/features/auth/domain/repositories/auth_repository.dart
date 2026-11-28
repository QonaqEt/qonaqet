import '../entities/current_user.dart';

/// Email OTP ilə giriş (backend `auth/*`, `me`). Token-lərin saxlanması implementasiyanın işidir.
abstract interface class AuthRepository {
  /// Kod göndərir. Email-in qeydiyyatda olub-olmaması bilinmir (backend sezdirmir).
  Future<void> sendCode(String email);

  /// Kodu yoxlayır, sessiya açır və istifadəçini qaytarır (yeni hesab yaradıla bilər).
  Future<CurrentUser> verifyCode(String email, String code);

  /// Ad addımı (qeydiyyat: email → kod → ad).
  Future<CurrentUser> completeProfile(String firstName);

  /// Saxlanan sessiya varsa istifadəçini qaytarır, yoxdursa `null`.
  Future<CurrentUser?> restore();

  Future<void> logout();

  /// Sessiya serverdə bitəndə (refresh alınmadı) lokal təmizlik — server çağırışı yoxdur.
  Future<void> forget();
}
