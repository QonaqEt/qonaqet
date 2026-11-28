import '../core/di/service_locator.dart';
import '../core/network/api_client.dart';
import '../core/storage/secure_token_storage.dart';
import '../core/storage/token_storage.dart';
import '../features/auth/data/repositories/api_auth_repository.dart';
import '../features/auth/domain/repositories/auth_repository.dart';
import '../features/auth/presentation/providers/session_store.dart';
import 'config/app_config.dart';

/// Tətbiq səviyyəsində asılılıqların qeydiyyatı. Hər feature öz qeydiyyatını bura əlavə edir,
/// ardıcıllıq: core → data → domain → presentation.
ServiceLocator configureDependencies(
  AppConfig config, {
  ServiceLocator? locator,
  TokenStorage? tokenStorage,
  ApiClient? apiClient,
}) {
  final sl = locator ?? ServiceLocator.instance;
  sl
    ..registerSingleton<AppConfig>(config)
    // Token-lər yalnız Keychain/Keystore-da (E14-T05); testlər yaddaş implementasiyası verir.
    ..registerSingleton<TokenStorage>(tokenStorage ?? const SecureTokenStorage())
    ..registerSingleton<ApiClient>(
      apiClient ?? ApiClient(baseUrl: config.apiBaseUrl, tokens: sl.get<TokenStorage>()),
    )
    ..registerLazySingleton<AuthRepository>(() => ApiAuthRepository(sl.get<ApiClient>(), sl.get<TokenStorage>()))
    ..registerLazySingleton<SessionStore>(() {
      final session = SessionStore(sl.get<AuthRepository>());
      // Refresh alınmayanda (token ləğv/bitib) login-ə qayıt.
      sl.get<ApiClient>().onSessionExpired = session.expired;
      return session;
    });
  return sl;
}
