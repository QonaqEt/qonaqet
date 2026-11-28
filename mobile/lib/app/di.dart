import 'package:flutter/foundation.dart';

import '../core/di/service_locator.dart';
import '../core/network/api_client.dart';
import '../core/push/firebase_push_messaging.dart';
import '../core/push/push_messaging.dart';
import '../core/storage/secure_token_storage.dart';
import '../core/storage/token_storage.dart';
import '../features/auth/data/repositories/api_auth_repository.dart';
import '../features/auth/domain/repositories/auth_repository.dart';
import '../features/auth/presentation/providers/session_store.dart';
import 'config/app_config.dart';
import 'push_registrar.dart';

/// Tətbiq səviyyəsində asılılıqların qeydiyyatı. Hər feature öz qeydiyyatını bura əlavə edir,
/// ardıcıllıq: core → data → domain → presentation.
ServiceLocator configureDependencies(
  AppConfig config, {
  ServiceLocator? locator,
  TokenStorage? tokenStorage,
  ApiClient? apiClient,
  PushMessaging? push,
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
    })
    // Firebase konfiqurasiyası --dart-define ilə verilməyibsə push söndürülür (E14-T09).
    ..registerSingleton<PushMessaging>(push ?? FirebasePushMessaging(firebaseOptionsFromEnvironment(defaultTargetPlatform)))
    ..registerLazySingleton<PushRegistrar>(
      () => PushRegistrar(push: sl.get<PushMessaging>(), api: sl.get<ApiClient>(), session: sl.get<SessionStore>()),
    );
  return sl;
}
