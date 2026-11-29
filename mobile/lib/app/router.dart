import 'package:flutter/widgets.dart';
import 'package:go_router/go_router.dart';

import '../core/navigation/app_paths.dart';
import '../core/state/notifier_scope.dart';
import '../features/auth/domain/entities/current_user.dart';
import '../features/auth/presentation/pages/code_page.dart';
import '../features/auth/presentation/pages/email_page.dart';
import '../features/auth/presentation/pages/name_page.dart';
import '../features/auth/presentation/providers/session_store.dart';
import '../features/business/presentation/pages/business_apply_page.dart';
import '../features/business/presentation/pages/business_page.dart';
import '../features/business_mode/presentation/pages/business_home_page.dart';
import '../features/business_mode/presentation/pages/manual_code_page.dart';
import '../features/business_mode/presentation/pages/redeem_page.dart';
import '../features/business_mode/presentation/pages/suspended_page.dart';
import '../features/business_mode/presentation/pages/today_page.dart';
import '../features/discover/presentation/pages/discover_page.dart';
import '../features/gifts/presentation/pages/gift_details_page.dart';
import '../features/gifts/presentation/pages/gift_flow_page.dart';
import '../features/gifts/presentation/pages/gift_link_page.dart';
import '../features/gifts/presentation/pages/gift_sent_page.dart';
import '../features/gifts/presentation/pages/my_gifts_page.dart';
import '../features/home/presentation/pages/home_page.dart';
import '../features/leaderboard/presentation/pages/leaderboard_page.dart';
import '../features/moderation/domain/entities/report.dart';
import '../features/moderation/presentation/pages/report_page.dart';
import '../features/payments/domain/entities/payment.dart';
import '../features/payments/presentation/pages/payment_page.dart';
import '../features/plus/presentation/pages/plus_page.dart';
import '../features/profile/presentation/pages/profile_page.dart';
import '../features/social/presentation/pages/claim_page.dart';
import '../features/social/presentation/pages/claims_page.dart';
import '../features/social/presentation/pages/offers_page.dart';
import '../features/social/presentation/pages/treat_page.dart';
import '../features/verification/presentation/pages/status_page.dart';
import '../features/verification/presentation/pages/verification_wizard_page.dart';
import 'pages/not_found_page.dart';
import 'pages/splash_page.dart';
import 'shell.dart';

/// Marşrutlar (E14-T08, E15). Feature-lər bir-birinə [AppPaths] ilə keçir.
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
/// - biznes rejimi (`/biz`) yalnız [hasBusinessRole] olanda; qalanları profilə
String? authRedirect(SessionStatus status, Uri location, {bool hasBusinessRole = false}) {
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
      if (_isBusinessMode(path) && !hasBusinessRole) {
        return AppPaths.profile;
      }
      return null;
  }
}

bool _isBusinessMode(String path) => path == AppPaths.businessMode || path.startsWith('${AppPaths.businessMode}/');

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
      redirect: (context, state) =>
          authRedirect(session.status, state.uri, hasBusinessRole: session.user?.hasBusinessRole ?? false),
      routes: [
        GoRoute(path: Routes.splash, builder: (_, _) => const SplashPage()),
        StatefulShellRoute.indexedStack(
          builder: (_, _, navigation) => AppShell(navigation: navigation),
          branches: [
            StatefulShellBranch(routes: [GoRoute(path: AppPaths.home, builder: (context, _) => HomePage(firstName: _user(context)?.firstName ?? ''))]),
            StatefulShellBranch(
              routes: [GoRoute(path: AppPaths.discover, builder: (_, _) => const DiscoverPage())],
            ),
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: AppPaths.gifts,
                  builder: (_, _) => const MyGiftsPage(),
                  routes: [
                    GoRoute(path: ':id', builder: (_, state) => GiftDetailsPage(giftId: state.pathParameters['id']!)),
                  ],
                ),
              ],
            ),
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: AppPaths.profile,
                  builder: (context, _) => ProfilePage(user: _user(context), onLogout: session.logout),
                ),
              ],
            ),
          ],
        ),
        GoRoute(path: Routes.authEmail, builder: (_, _) => const EmailPage()),
        GoRoute(
          path: Routes.authCode,
          builder: (_, state) => CodePage(email: state.uri.queryParameters['email'] ?? ''),
        ),
        GoRoute(path: Routes.authName, builder: (_, _) => const NamePage()),
        GoRoute(
          path: Routes.giftLink,
          builder: (context, state) => GiftLinkPage(
            token: state.pathParameters['token']!,
            signedIn: NotifierScope.of<SessionStore>(context).status == SessionStatus.signedIn,
            onSignIn: () => context.go(Uri(path: Routes.authEmail, queryParameters: {'from': state.uri.path}).toString()),
          ),
        ),
        GoRoute(
          path: '/businesses/:idOrSlug',
          builder: (_, state) => BusinessDetailsPage(idOrSlug: state.pathParameters['idOrSlug']!),
        ),
        GoRoute(
          path: '/send',
          builder: (_, state) => GiftFlowPage(
            businessId: state.uri.queryParameters['businessId'],
            theme: state.uri.queryParameters['theme'],
          ),
        ),
        GoRoute(
          path: AppPaths.payment,
          builder: (_, state) => switch (state.extra) {
            final PaymentRequest request => PaymentPage(request: request),
            _ => const NotFoundPage(),
          },
        ),
        GoRoute(path: '/gifts/:id/sent', builder: (_, state) => GiftSentPage(giftId: state.pathParameters['id']!)),
        GoRoute(
          path: '/social/treat',
          builder: (_, state) => TreatPage(
            category: state.uri.queryParameters['category'],
            campaign: state.uri.queryParameters['campaign'],
            businessId: state.uri.queryParameters['businessId'],
            itemId: state.uri.queryParameters['itemId'],
          ),
        ),
        GoRoute(
          path: AppPaths.claims,
          builder: (_, state) => ClaimsPage(showDonations: state.uri.queryParameters['tab'] == 'donations'),
          routes: [GoRoute(path: ':id', builder: (_, state) => ClaimPage(claimId: state.pathParameters['id']!))],
        ),
        GoRoute(
          path: '/social/offers',
          builder: (_, state) => OffersPage(businessId: state.uri.queryParameters['businessId']),
        ),
        GoRoute(
          path: AppPaths.status,
          builder: (_, _) => const StatusPage(),
          routes: [
            GoRoute(path: ':categoryId', builder: (_, state) => VerificationWizardPage(categoryId: state.pathParameters['categoryId']!)),
          ],
        ),
        GoRoute(path: AppPaths.leaderboard, builder: (_, _) => const LeaderboardPage()),
        GoRoute(path: AppPaths.plus, builder: (_, _) => const PlusPage()),
        GoRoute(path: AppPaths.businessMode, builder: (_, _) => const BusinessHomePage()),
        GoRoute(
          path: '/biz/suspended',
          builder: (_, state) => switch (state.uri.queryParameters['businessId']) {
            final String id when id.isNotEmpty => SuspendedPage(businessId: id),
            _ => const NotFoundPage(),
          },
        ),
        GoRoute(
          path: '/biz/today',
          builder: (_, state) => switch (state.uri.queryParameters['businessId']) {
            final String id when id.isNotEmpty => TodayPage(businessId: id),
            _ => const NotFoundPage(),
          },
        ),
        GoRoute(
          path: '/biz/code',
          builder: (_, state) => switch (state.uri.queryParameters['businessId']) {
            final String id when id.isNotEmpty => ManualCodePage(businessId: id),
            _ => const NotFoundPage(),
          },
        ),
        GoRoute(
          path: AppPaths.businessRedeem,
          builder: (_, state) => switch (state.extra) {
            final RedeemRequest request => RedeemPage(request: request),
            _ => const NotFoundPage(),
          },
        ),
        GoRoute(path: AppPaths.businessApply, builder: (context, _) => BusinessApplyPage(email: _user(context)?.email)),
        GoRoute(
          path: '/report',
          builder: (_, state) {
            final q = state.uri.queryParameters;
            final type = switch (q['targetType']) {
              'business' => ReportTargetType.business,
              'user' => ReportTargetType.user,
              _ => null,
            };
            final id = q['targetId'];
            if (type == null || id == null || id.isEmpty) return const NotFoundPage();
            return ReportPage(targetType: type, targetId: id, targetName: q['name']);
          },
        ),
      ],
      errorBuilder: (_, _) => const NotFoundPage(),
    );

/// Sessiya dəyişəndə səhifə yenidən qurulsun deyə `NotifierScope.of` (feature-lər SessionStore-u import etmir).
CurrentUser? _user(BuildContext context) => NotifierScope.of<SessionStore>(context).user;

