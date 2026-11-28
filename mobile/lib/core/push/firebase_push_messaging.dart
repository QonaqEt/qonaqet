import 'dart:async';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';

import 'push_messaging.dart';

/// FCM konfiqurasiyası `--dart-define`-dan (google-services.json / GoogleService-Info.plist repoya düşmür;
/// açarlar ictimaidir, amma flavor-a görə fərqlidir və CI/release mühitindən gəlir). Hər hansı biri boşdursa push söndürülür.
///
/// `--dart-define=FIREBASE_PROJECT_ID=… --dart-define=FIREBASE_SENDER_ID=…`
/// `--dart-define=FIREBASE_API_KEY_ANDROID=… --dart-define=FIREBASE_APP_ID_ANDROID=…`
/// `--dart-define=FIREBASE_API_KEY_IOS=… --dart-define=FIREBASE_APP_ID_IOS=…`
FirebaseOptions? firebaseOptionsFromEnvironment(TargetPlatform platform) {
  const projectId = String.fromEnvironment('FIREBASE_PROJECT_ID');
  const senderId = String.fromEnvironment('FIREBASE_SENDER_ID');
  final (apiKey, appId) = switch (platform) {
    TargetPlatform.android => (
        const String.fromEnvironment('FIREBASE_API_KEY_ANDROID'),
        const String.fromEnvironment('FIREBASE_APP_ID_ANDROID'),
      ),
    TargetPlatform.iOS => (
        const String.fromEnvironment('FIREBASE_API_KEY_IOS'),
        const String.fromEnvironment('FIREBASE_APP_ID_IOS'),
      ),
    _ => ('', ''),
  };
  if ([projectId, senderId, apiKey, appId].any((v) => v.isEmpty)) {
    return null;
  }
  return FirebaseOptions(apiKey: apiKey, appId: appId, messagingSenderId: senderId, projectId: projectId);
}

/// Fon/terminated rejimində gələn data mesajları. Bildiriş mesajlarını sistem özü göstərir; burada iş yoxdur,
/// amma FCM handler-in qeyd olunmasını tələb edir. `vm:entry-point` — ayrıca isolate-da çağırılır.
@pragma('vm:entry-point')
Future<void> firebaseBackgroundHandler(RemoteMessage message) async {}

final class FirebasePushMessaging implements PushMessaging {
  FirebasePushMessaging(this._options);

  final FirebaseOptions? _options;
  bool _started = false;

  FirebaseMessaging get _fm => FirebaseMessaging.instance;

  @override
  Future<bool> start() async {
    if (_started) {
      return true;
    }
    final options = _options;
    if (options == null) {
      return false;
    }
    await Firebase.initializeApp(options: options);
    FirebaseMessaging.onBackgroundMessage(firebaseBackgroundHandler);
    // iOS: ön planda da sistem banneri göstərilsin. Android-də ön plan bildirişini tətbiq göstərir.
    await _fm.setForegroundNotificationPresentationOptions(alert: true, badge: true, sound: true);
    return _started = true;
  }

  @override
  Future<bool> requestPermission() async {
    final settings = await _fm.requestPermission();
    return settings.authorizationStatus == AuthorizationStatus.authorized ||
        settings.authorizationStatus == AuthorizationStatus.provisional;
  }

  @override
  Future<void> register() => _fm.register();

  @override
  Stream<String> get registrations => _fm.onRegistered;

  @override
  Future<void> unregister() => _fm.unregister();

  @override
  Stream<PushMessage> get foreground => FirebaseMessaging.onMessage.map(_map);

  @override
  Stream<PushMessage> get opened => FirebaseMessaging.onMessageOpenedApp.map(_map);

  @override
  Future<PushMessage?> initialMessage() async {
    final message = await _fm.getInitialMessage();
    return message == null ? null : _map(message);
  }

  static PushMessage _map(RemoteMessage m) => PushMessage(
        title: m.notification?.title,
        body: m.notification?.body,
        data: {for (final e in m.data.entries) e.key: '${e.value}'},
      );
}
