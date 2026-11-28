import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:qonaqet/app/app.dart';
import 'package:qonaqet/app/config/app_config.dart';
import 'package:qonaqet/app/di.dart';
import 'package:qonaqet/core/di/app_scope.dart';
import 'package:qonaqet/core/di/service_locator.dart';
import 'package:qonaqet/core/network/api_client.dart';
import 'package:qonaqet/core/platform/device_location.dart';
import 'package:qonaqet/core/storage/token_storage.dart';
import 'package:qonaqet/features/auth/presentation/providers/session_store.dart';

import 'fakes.dart';

typedef Handler = Object? Function(http.Request request, Map<String, Object?> body);

/// Backend-in fake-i: `'GET businesses'` → JSON cavab (və ya [http.Response]). Qeydsiz yol → 404.
class FakeApi {
  FakeApi([Map<String, Handler>? routes]) : routes = {..._defaults, ...?routes};

  final Map<String, Handler> routes;
  final calls = <String>[];
  final requests = <http.Request>[];

  static final _defaults = <String, Handler>{
    'GET me': (_, _) => {'id': 'u1', 'email': 'leyla@example.az', 'firstName': 'Leyla', 'roles': ['User']},
  };

  void on(String route, Handler handler) => routes[route] = handler;

  Future<http.Response> handle(http.Request r) async {
    final path = r.url.path.replaceFirst('/api/v1/', '');
    final key = '${r.method} $path';
    calls.add(r.url.query.isEmpty ? key : '$key?${r.url.query}');
    requests.add(r);
    final handler = routes[key] ?? _match(r.method, path);
    if (handler == null) {
      return http.Response('', 404);
    }
    final body = r.body.isEmpty || !(r.headers['Content-Type'] ?? '').contains('json')
        ? const <String, Object?>{}
        : (jsonDecode(r.body) as Map<String, Object?>);
    final result = handler(r, body);
    if (result is http.Response) {
      return result;
    }
    return result == null ? http.Response('', 204) : json(result);
  }

  /// `GET gifts/{id}` kimi şablonlar: `GET gifts/*`.
  Handler? _match(String method, String path) {
    for (final entry in routes.entries) {
      final parts = entry.key.split(' ');
      if (parts.length != 2 || parts[0] != method || !parts[1].contains('*')) {
        continue;
      }
      final pattern = RegExp('^${RegExp.escape(parts[1]).replaceAll(r'\*', '[^/]+')}\$');
      if (pattern.hasMatch(path)) {
        return entry.value;
      }
    }
    return null;
  }

  static http.Response json(Object body, [int status = 200]) =>
      http.Response(jsonEncode(body), status, headers: {'content-type': 'application/json; charset=utf-8'});

  static http.Response problem(String code, String title, [int status = 422]) =>
      json({'code': code, 'title': title, 'status': status}, status);
}

/// Daxil olmuş istifadəçi ilə tətbiqi açır.
Future<ServiceLocator> pumpApp(
  WidgetTester tester,
  FakeApi api, {
  String initialLocation = '/',
  DeviceLocation location = const FixedLocation(),
  void Function(ServiceLocator sl)? configure,
}) async {
  final storage = InMemoryTokenStorage();
  final now = DateTime.now().toUtc();
  await storage.write(
    SessionTokens.fromJson({
      'accessToken': 'a1',
      'accessTokenExpiresAt': now.add(const Duration(minutes: 15)).toIso8601String(),
      'refreshToken': 'r1',
      'refreshTokenExpiresAt': now.add(const Duration(days: 30)).toIso8601String(),
    }),
  );
  final sl = configureDependencies(
    AppConfig.dev(),
    locator: ServiceLocator(),
    tokenStorage: storage,
    location: location,
    maps: const FakeMapRenderer(),
    web: const FakeWebRenderer(),
    apiClient: ApiClient(baseUrl: Uri.parse('https://api.test'), tokens: storage, httpClient: MockClient(api.handle)),
  );
  configure?.call(sl);
  final session = sl.get<SessionStore>();
  await tester.pumpWidget(
    AppScope(
      locator: sl,
      child: QonaqetApp(config: AppConfig.dev(), session: session, initialLocation: initialLocation),
    ),
  );
  await session.restore();
  await tester.pumpAndSettle();
  return sl;
}

/// Uzun səhifədə elementi görünən edib toxunur.
Future<void> tapText(WidgetTester tester, String text) async {
  final finder = find.text(text);
  await tester.ensureVisible(finder.first);
  await tester.pumpAndSettle();
  await tester.tap(finder.first);
  await tester.pumpAndSettle();
}

/// Səhifənin əsas (ən xarici) scroll-u ilə elementə qədər sürüşdürür.
Future<void> scrollTo(WidgetTester tester, Finder finder, {double delta = 150}) async {
  await tester.scrollUntilVisible(finder, delta, scrollable: find.byType(Scrollable).first);
  await tester.pumpAndSettle();
}
