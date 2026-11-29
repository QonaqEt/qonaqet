import 'package:code_scanner/code_scanner.dart';
import 'package:flutter/foundation.dart';
import 'package:share_sheet/share_sheet.dart';

import '../core/di/service_locator.dart';
import '../core/network/api_client.dart';
import '../core/platform/device_location.dart';
import '../core/platform/document_picker.dart';
import '../core/push/firebase_push_messaging.dart';
import '../core/push/push_messaging.dart';
import '../core/storage/secure_token_storage.dart';
import '../core/storage/token_storage.dart';
import '../core/widgets/geo_map.dart';
import '../core/widgets/web_page_view.dart';
import '../features/auth/data/repositories/api_auth_repository.dart';
import '../features/auth/domain/repositories/auth_repository.dart';
import '../features/auth/presentation/providers/session_store.dart';
import '../features/business/data/repositories/api_business_repository.dart';
import '../features/business/domain/repositories/business_repository.dart';
import '../features/business_mode/data/repositories/api_business_mode_repository.dart';
import '../features/business_mode/domain/repositories/business_mode_repository.dart';
import '../features/business_mode/presentation/providers/business_mode_store.dart';
import '../features/gifts/data/repositories/api_gift_repository.dart';
import '../features/gifts/domain/repositories/gift_repository.dart';
import '../features/leaderboard/data/repositories/api_leaderboard_repository.dart';
import '../features/leaderboard/domain/repositories/leaderboard_repository.dart';
import '../features/moderation/data/repositories/api_report_repository.dart';
import '../features/moderation/domain/repositories/report_repository.dart';
import '../features/payments/data/repositories/api_payment_repository.dart';
import '../features/payments/domain/repositories/payment_repository.dart';
import '../features/plus/data/repositories/api_plus_repository.dart';
import '../features/plus/domain/repositories/plus_repository.dart';
import '../features/profile/data/repositories/api_profile_repository.dart';
import '../features/profile/domain/repositories/profile_repository.dart';
import '../features/social/data/repositories/api_social_repository.dart';
import '../features/social/domain/repositories/social_repository.dart';
import '../features/verification/data/repositories/api_category_repository.dart';
import '../features/verification/data/repositories/api_verification_repository.dart';
import '../features/verification/domain/repositories/category_repository.dart';
import '../features/verification/domain/repositories/verification_repository.dart';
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
  DeviceLocation? location,
  MapRenderer? maps,
  WebPageRenderer? web,
  DocumentPicker? documents,
  CodeScanner? scanner,
}) {
  final sl = locator ?? ServiceLocator.instance;
  sl
    ..registerSingleton<AppConfig>(config)
    // Token-lər yalnız Keychain/Keystore-da (E14-T05); testlər yaddaş implementasiyası verir.
    ..registerSingleton<TokenStorage>(tokenStorage ?? const SecureTokenStorage())
    ..registerSingleton<ApiClient>(
      apiClient ?? ApiClient(baseUrl: config.apiBaseUrl, tokens: sl.get<TokenStorage>()),
    )
    ..registerSingleton<DeviceLocation>(location ?? const DeviceLocation())
    ..registerSingleton<MapRenderer>(maps ?? const GoogleMapRenderer())
    ..registerSingleton<WebPageRenderer>(web ?? const WebViewRenderer())
    ..registerSingleton<ShareSheet>(const ShareSheet())
    ..registerSingleton<DocumentPicker>(documents ?? const DocumentPicker())
    ..registerSingleton<CodeScanner>(scanner ?? const CodeScanner())
    ..registerLazySingleton<PaymentRepository>(() => ApiPaymentRepository(sl.get<ApiClient>()))
    ..registerLazySingleton<GiftRepository>(() => ApiGiftRepository(sl.get<ApiClient>()))
    ..registerLazySingleton<CategoryRepository>(() => ApiCategoryRepository(sl.get<ApiClient>()))
    ..registerLazySingleton<VerificationRepository>(() => ApiVerificationRepository(sl.get<ApiClient>()))
    ..registerLazySingleton<BusinessRepository>(() => ApiBusinessRepository(sl.get<ApiClient>()))
    ..registerLazySingleton<SocialRepository>(() => ApiSocialRepository(sl.get<ApiClient>()))
    ..registerLazySingleton<LeaderboardRepository>(() => ApiLeaderboardRepository(sl.get<ApiClient>()))
    ..registerLazySingleton<PlusRepository>(() => ApiPlusRepository(sl.get<ApiClient>()))
    ..registerLazySingleton<ReportRepository>(() => ApiReportRepository(sl.get<ApiClient>()))
    ..registerLazySingleton<ProfileRepository>(() => ApiProfileRepository(sl.get<ApiClient>()))
    ..registerLazySingleton<BusinessModeRepository>(() => ApiBusinessModeRepository(sl.get<ApiClient>()))
    ..registerLazySingleton<AuthRepository>(() => ApiAuthRepository(sl.get<ApiClient>(), sl.get<TokenStorage>()))
    ..registerLazySingleton<SessionStore>(() {
      final session = SessionStore(sl.get<AuthRepository>());
      // Refresh alınmayanda (token ləğv/bitib) login-ə qayıt.
      sl.get<ApiClient>().onSessionExpired = session.expired;
      // Başqa hesabla girişdə əvvəlki biznes seçimi qalmasın.
      session.addListener(() {
        if (session.status != SessionStatus.signedIn && sl.isRegistered<BusinessModeStore>()) {
          sl.get<BusinessModeStore>().reset();
        }
      });
      return session;
    })
    ..registerLazySingleton<BusinessModeStore>(() => BusinessModeStore(sl.get<BusinessModeRepository>()))
    // Firebase konfiqurasiyası --dart-define ilə verilməyibsə push söndürülür (E14-T09).
    ..registerSingleton<PushMessaging>(push ?? FirebasePushMessaging(firebaseOptionsFromEnvironment(defaultTargetPlatform)))
    ..registerLazySingleton<PushRegistrar>(
      () => PushRegistrar(push: sl.get<PushMessaging>(), api: sl.get<ApiClient>(), session: sl.get<SessionStore>()),
    );
  return sl;
}
