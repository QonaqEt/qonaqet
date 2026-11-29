import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:qonaqet/app/app.dart';
import 'package:qonaqet/app/config/app_config.dart';
import 'package:qonaqet/app/push_registrar.dart';
import 'package:qonaqet/core/di/app_scope.dart';
import 'package:qonaqet/core/di/service_locator.dart';
import 'package:qonaqet/core/network/api_client.dart';
import 'package:qonaqet/core/push/push_messaging.dart';
import 'package:qonaqet/core/storage/token_storage.dart';
import 'package:qonaqet/features/auth/domain/entities/current_user.dart';
import 'package:qonaqet/features/auth/domain/repositories/auth_repository.dart';
import 'package:qonaqet/features/auth/presentation/providers/session_store.dart';

class _FakePush implements PushMessaging {
  final registrations$ = StreamController<String>.broadcast();
  final foreground$ = StreamController<PushMessage>.broadcast();
  final opened$ = StreamController<PushMessage>.broadcast();
  PushMessage? initial;
  int registerCalls = 0;
  int unregisterCalls = 0;
  bool permissionAsked = false;

  @override
  Future<bool> start() async => true;
  @override
  Future<bool> requestPermission() async => permissionAsked = true;
  @override
  Future<void> register() async {
    registerCalls++;
    registrations$.add('fcm-$registerCalls');
  }

  @override
  Stream<String> get registrations => registrations$.stream;
  @override
  Future<void> unregister() async => unregisterCalls++;
  @override
  Stream<PushMessage> get foreground => foreground$.stream;
  @override
  Stream<PushMessage> get opened => opened$.stream;
  @override
  Future<PushMessage?> initialMessage() async => initial;

  Future<void> close() async {
    await registrations$.close();
    await foreground$.close();
    await opened$.close();
  }
}

class _FakeAuth implements AuthRepository {
  static const user = CurrentUser(id: 'u1', email: 'a@b.az', firstName: 'Leyla', roles: {'User'});
  bool loggedOut = false;
  @override
  Future<CurrentUser?> restore() async => user;
  @override
  Future<void> logout() async => loggedOut = true;
  @override
  Future<void> forget() async {}
  @override
  Future<void> sendCode(String email) async {}
  @override
  Future<CurrentUser> verifyCode(String email, String code) async => user;
  @override
  Future<CurrentUser> completeProfile(String firstName) async => user;
}

void main() {
  late _FakePush push;
  late SessionStore session;
  late PushRegistrar registrar;
  late List<String> calls;

  setUp(() async {
    push = _FakePush();
    session = SessionStore(_FakeAuth());
    calls = [];
    final api = ApiClient(
      baseUrl: Uri.parse('https://api.test'),
      tokens: InMemoryTokenStorage(SessionTokens(
        accessToken: 'a',
        accessTokenExpiresAt: DateTime.now().toUtc().add(const Duration(hours: 1)),
        refreshToken: 'r',
        refreshTokenExpiresAt: DateTime.now().toUtc().add(const Duration(days: 1)),
      )),
      httpClient: MockClient((r) async {
        calls.add('${r.method} ${r.url.path} ${r.body}');
        return http.Response('', 204);
      }),
    );
    registrar = PushRegistrar(push: push, api: api, session: session);
  });

  tearDown(() async {
    await registrar.dispose();
    await push.close();
  });

  test('pushRoute: gift → /gifts/:id, link yalnız tətbiqdaxili yol', () {
    expect(pushRoute({'type': 'gift', 'giftId': 'g1'}), '/gifts/g1');
    expect(pushRoute({'type': 'score'}), '/reytinq');
    expect(pushRoute({'link': '/g/abc'}), '/g/abc');
    expect(pushRoute({'link': '//evil.example/x'}), isNull);
    expect(pushRoute({'link': 'https://evil.example'}), isNull);
    expect(pushRoute({'type': 'verification'}), isNull);
  });

  test('daxil olanda icazə soruşulur və FCM token backend-ə yazılır; çıxışdan əvvəl silinir', () async {
    await registrar.start();
    await session.restore();
    await pumpEventQueue();

    expect(push.permissionAsked, isTrue);
    expect(calls, ['POST /api/v1/me/fcm-token ${jsonEncode({'token': 'fcm-1'})}']);

    // token yenilənməsi
    push.registrations$.add('fcm-new');
    await pumpEventQueue();
    expect(calls.last, 'POST /api/v1/me/fcm-token ${jsonEncode({'token': 'fcm-new'})}');

    await session.logout();
    expect(calls.last, 'DELETE /api/v1/me/fcm-token ${jsonEncode({'token': 'fcm-new'})}');
    expect(push.unregisterCalls, 1);
  });

  test('girişsiz token göndərilmir', () async {
    await registrar.start();
    push.registrations$.add('fcm-x');
    await pumpEventQueue();
    expect(calls, isEmpty);
  });

  testWidgets('bağlı tətbiqi açan bildiriş, fon bildirişi və ön plan banneri', (tester) async {
    push.initial = const PushMessage(data: {'type': 'gift', 'giftId': 'g1'});
    await tester.runAsync(() async {
      await registrar.start();
      await session.restore();
    });
    await tester.pumpWidget(AppScope(
      locator: ServiceLocator(),
      child: QonaqetApp(config: AppConfig.dev(), session: session, push: registrar),
    ));
    await tester.pumpAndSettle();
    expect(find.widgetWithText(AppBar, 'Hədiyyə'), findsOneWidget, reason: 'terminated → /gifts/g1');

    push.foreground$.add(const PushMessage(title: 'Sizə hədiyyə gəldi 🎁', body: 'Leyla sizə hədiyyə göndərdi.', data: {'type': 'gift', 'giftId': 'g2'}));
    await tester.pumpAndSettle();
    expect(find.textContaining('Sizə hədiyyə gəldi'), findsOneWidget);
    expect(find.text('Bax'), findsOneWidget);

    push.opened$.add(const PushMessage(data: {'link': '/g/tok123'}));
    await tester.pumpAndSettle();
    expect(find.text('Sənə hədiyyə var 🎁'), findsOneWidget);
  });

  testWidgets('deep link /g/:token girişsiz açılır və token ekranda göstərilmir', (tester) async {
    final signedOut = SessionStore(_SignedOutAuth());
    await tester.runAsync(signedOut.restore);
    await tester.pumpWidget(AppScope(
      locator: ServiceLocator(),
      child: QonaqetApp(config: AppConfig.dev(), session: signedOut, initialLocation: '/g/s3cr3t-T0ken'),
    ));
    await tester.pumpAndSettle();

    expect(find.text('Sənə hədiyyə var 🎁'), findsOneWidget);
    expect(find.textContaining('s3cr3t'), findsNothing);
  });
}

class _SignedOutAuth extends _FakeAuth {
  @override
  Future<CurrentUser?> restore() async => null;
}
