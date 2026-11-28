import 'package:go_router/go_router.dart';

import '../features/auth/presentation/pages/code_page.dart';
import '../features/auth/presentation/pages/email_page.dart';
import '../features/auth/presentation/pages/name_page.dart';
import '../features/auth/presentation/providers/session_store.dart';
import '../features/gifts/presentation/pages/gift_details_page.dart';
import '../features/gifts/presentation/pages/gift_link_page.dart';
import 'pages/home_placeholder_page.dart';
import 'pages/not_found_page.dart';
import 'pages/splash_page.dart';

/// Marşrutlar (E14-T08). Feature ekranları E15/E16-da bura əlavə olunur.
abstract final class Routes {
  static const splash = '/splash';
  static const home = '/';
  static const authEmail = '/auth/email';
  static const authCode = '/auth/code';
  static const authName = '/auth/name';

  /// Public hədiyyə linki — tətbiq quraşdırılıbsa `{PublicBaseUrl}/g/:token` buraya açılır.
  static const giftLink = '/g/:token';
  static const giftDetails = '/gifts/:id';

  /// Girişsiz açılan yollar.
  static final publicPrefixes = <String>['/g/'];
}

/// Auth guard-ları — saf funksiya, router-siz test olunur.
///
/// - sessiya yoxlanarkən hər şey splash-a
/// - girişsiz: yalnız `/auth/email`, `/auth/code` və public yollar; qalanı email-ə (sonra geri qayıtmaq üçün `from`)
/// - ad addımı qalıbsa: yalnız `/auth/name`
/// - daxil olubsa: auth/splash ekranları `from`-a və ya ana səhifəyə
String? authRedirect(SessionStatus status, Uri location) {
  final path = location.path;
  final isPublic = Routes.publicPrefixes.any(path.startsWith);
  final isAuth = path == Routes.authEmail || path == Routes.authCode;

  switch (status) {
    case SessionStatus.unknown:
      return path == Routes.splash || isPublic
          ? null
          : Uri(path: Routes.splash, queryParameters: _from(location)).toString();
    case SessionStatus.signedOut:
      if (isAuth || isPublic) {
        return null;
      }
      return Uri(path: Routes.authEmail, queryParameters: _from(location)).toString();
    case SessionStatus.needsProfile:
      return path == Routes.authName ? null : Routes.authName;
    case SessionStatus.signedIn:
      if (isAuth || path == Routes.authName || path == Routes.splash) {
        final from = location.queryParameters['from'];
        return from != null && from.startsWith('/') && !from.startsWith('/auth') ? from : Routes.home;
      }
      return null;
  }
}

Map<String, String>? _from(Uri location) {
  final existing = location.queryParameters['from'];
  if (existing != null) {
    return {'from': existing};
  }
  final path = location.path;
  return path == Routes.home || path == Routes.splash || path.startsWith('/auth') ? null : {'from': location.toString()};
}

GoRouter createRouter(SessionStore session, {String initialLocation = Routes.home}) => GoRouter(
      initialLocation: initialLocation,
      refreshListenable: session,
      redirect: (context, state) => authRedirect(session.status, state.uri),
      routes: [
        GoRoute(path: Routes.splash, builder: (_, _) => const SplashPage()),
        GoRoute(path: Routes.home, builder: (_, _) => const HomePlaceholderPage()),
        GoRoute(path: Routes.authEmail, builder: (_, _) => const EmailPage()),
        GoRoute(
          path: Routes.authCode,
          builder: (_, state) => CodePage(email: state.uri.queryParameters['email'] ?? ''),
        ),
        GoRoute(path: Routes.authName, builder: (_, _) => const NamePage()),
        GoRoute(
          path: Routes.giftLink,
          builder: (_, state) => GiftLinkPage(token: state.pathParameters['token']!),
        ),
        GoRoute(
          path: Routes.giftDetails,
          builder: (_, state) => GiftDetailsPage(giftId: state.pathParameters['id']!),
        ),
      ],
      errorBuilder: (_, _) => const NotFoundPage(),
    );

