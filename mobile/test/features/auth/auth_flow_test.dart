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
import 'package:qonaqet/core/storage/token_storage.dart';
import 'package:qonaqet/features/auth/presentation/providers/session_store.dart';

import '../../support/fakes.dart';

/// Backend-in auth hissəsini təqlid edən fake server.
class _FakeBackend {
  String? firstName;
  bool refreshRejected = false;
  final calls = <String>[];
  final now = DateTime.now().toUtc();

  Map<String, Object?> tokens(String access) => {
        'accessToken': access,
        'accessTokenExpiresAt': now.add(const Duration(minutes: 15)).toIso8601String(),
        'refreshToken': 'r-$access',
        'refreshTokenExpiresAt': now.add(const Duration(days: 30)).toIso8601String(),
      };

  Map<String, Object?> me() => {
        'id': 'u1',
        'email': 'leyla@example.az',
        'firstName': firstName,
        'roles': ['User'],
        'profileCompleted': firstName != null,
      };

  Future<http.Response> handle(http.Request r) async {
    final path = r.url.path.replaceFirst('/api/v1/', '');
    calls.add('${r.method} $path');
    final body = r.body.isEmpty ? const <String, Object?>{} : jsonDecode(r.body) as Map<String, Object?>;
    switch ('${r.method} $path') {
      case 'POST auth/otp/send':
        return http.Response('', 204);
      case 'POST auth/otp/verify':
        if (body['code'] != '123456') {
          return _json({'code': 'otp_invalid', 'title': 'Kod yanlışdır və ya vaxtı keçib.'}, 422);
        }
        return _json({'userId': 'u1', 'isNewUser': true, 'profileCompleted': false, 'tokens': tokens('a1')});
      case 'POST auth/refresh':
        return refreshRejected
            ? _json({'code': 'refresh_token_invalid', 'title': 'Sessiya etibarsızdır.'}, 401)
            : _json(tokens('a2'));
      case 'GET me':
        return r.headers['Authorization'] == 'Bearer revoked' ? http.Response('', 401) : _json(me());
      case 'PATCH me':
        firstName = body['firstName'] as String?;
        return _json(me());
      case 'POST auth/logout':
        return http.Response('', 204);
    }
    return http.Response('', 404);
  }

  static http.Response _json(Object body, [int status = 200]) =>
      http.Response(jsonEncode(body), status, headers: {'content-type': 'application/json; charset=utf-8'});
}

void main() {
  late _FakeBackend backend;
  late InMemoryTokenStorage storage;
  late ServiceLocator sl;

  Future<void> start(WidgetTester tester) async {
    sl = configureDependencies(
      AppConfig.dev(),
      locator: ServiceLocator(),
      tokenStorage: storage,
      location: const FixedLocation(),
      apiClient: ApiClient(
        baseUrl: Uri.parse('https://api.test'),
        tokens: storage,
        httpClient: MockClient(backend.handle),
      ),
    );
    final session = sl.get<SessionStore>();
    await tester.pumpWidget(AppScope(locator: sl, child: QonaqetApp(config: AppConfig.dev(), session: session)));
    await session.restore();
    await tester.pumpAndSettle();
  }

  setUp(() {
    backend = _FakeBackend();
    storage = InMemoryTokenStorage();
  });

  testWidgets('email → 6 rəqəmli kod → ad → ana səhifə', (tester) async {
    await start(tester);
    expect(find.text('Xoş gəldin!'), findsOneWidget);

    await tester.enterText(find.byKey(const Key('email')), 'Leyla@Example.az ');
    await tester.tap(find.text('Kod göndər'));
    await tester.pumpAndSettle();
    expect(find.text('Kodu daxil et'), findsOneWidget);

    await tester.enterText(find.byKey(const Key('code')), '000000');
    await tester.tap(find.text('Təsdiqlə'));
    await tester.pumpAndSettle();
    expect(find.text('Kod yanlışdır və ya vaxtı keçib.'), findsOneWidget);

    await tester.enterText(find.byKey(const Key('code')), '123456');
    await tester.tap(find.text('Təsdiqlə'));
    await tester.pumpAndSettle();
    expect(find.text('Sənə necə müraciət edək?'), findsOneWidget);
    expect((await storage.read())!.accessToken, 'a1');

    await tester.enterText(find.byKey(const Key('firstName')), 'Leyla');
    await tester.tap(find.text('Davam et'));
    await tester.pumpAndSettle();
    expect(find.text('Salam, Leyla!'), findsOneWidget);
    expect(backend.calls, contains('POST auth/otp/send'));
  });

  testWidgets('saxlanan sessiya ilə birbaşa ana səhifə; çıxış login-ə qaytarır', (tester) async {
    backend.firstName = 'Leyla';
    await storage.write(SessionTokens.fromJson(backend.tokens('a1')));
    await start(tester);
    expect(find.text('Salam, Leyla!'), findsOneWidget);

    await tester.tap(find.text('Profil'));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.text('Çıxış'), 150, scrollable: find.byType(Scrollable).last);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Çıxış'));
    await tester.pumpAndSettle();
    expect(find.text('Xoş gəldin!'), findsOneWidget);
    expect(await storage.read(), isNull);
    expect(backend.calls.last, 'POST auth/logout');
  });

  testWidgets('token bitəndə avtomatik refresh olur', (tester) async {
    backend.firstName = 'Leyla';
    await storage.write(SessionTokens.fromJson({...backend.tokens('revoked')}));
    await start(tester);

    expect(find.text('Salam, Leyla!'), findsOneWidget);
    expect(backend.calls, containsAllInOrder(['GET me', 'POST auth/refresh', 'GET me']));
    expect((await storage.read())!.accessToken, 'a2');
  });

  testWidgets('refresh uğursuzdursa login-ə mesajla qaytarır', (tester) async {
    backend.firstName = 'Leyla';
    await storage.write(SessionTokens.fromJson(backend.tokens('a1')));
    await start(tester);
    expect(find.text('Salam, Leyla!'), findsOneWidget);

    // Sessiya serverdə ləğv olunub: növbəti sorğu 401, refresh rədd.
    await storage.write(SessionTokens.fromJson(backend.tokens('revoked')));
    backend.refreshRejected = true;
    await expectLater(sl.get<ApiClient>().get('me'), throwsA(anything));
    await tester.pumpAndSettle();

    expect(find.text('Xoş gəldin!'), findsOneWidget);
    expect(find.text('Sessiyanın vaxtı bitib. Yenidən daxil olun.'), findsOneWidget);
    expect(await storage.read(), isNull);
  });
}
