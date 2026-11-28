import 'dart:async';

import '../core/errors/api_exception.dart';
import '../core/network/api_client.dart';
import '../core/push/push_messaging.dart';
import '../features/auth/presentation/providers/session_store.dart';

/// Push-u sessiya ilə bağlayır (E14-T09):
/// - daxil olanda icazə soruşur və FCM token-i `POST me/fcm-token` ilə backend-ə yazır; token yenilənəndə təkrarlayır
/// - çıxışdan **əvvəl** token-i `DELETE me/fcm-token` ilə silir (sonra auth olmayacaq) və cihazdakı token-i ləğv edir
/// - ön plan bildirişini [showForeground]-a, toxunulan bildirişi (fon və ya bağlı tətbiq) [navigate]-ə ötürür
///
/// FCM token loglanmır.
class PushRegistrar {
  PushRegistrar({required this._push, required this._api, required this._session});

  final PushMessaging _push;
  final ApiClient _api;
  final SessionStore _session;
  final _subscriptions = <StreamSubscription<Object?>>[];

  String? _registered;
  bool _registering = false;
  String? _pendingRoute;
  void Function(String route)? _navigate;

  void Function(PushMessage message)? showForeground;

  /// Router hazır olanda qoşulur; bağlı tətbiqi açan bildirişin yolu gözləyirsə dərhal açılır.
  set navigate(void Function(String route)? value) {
    _navigate = value;
    final pending = _pendingRoute;
    if (value != null && pending != null) {
      _pendingRoute = null;
      value(pending);
    }
  }

  Future<bool> start() async {
    if (!await _push.start()) {
      return false;
    }
    _session
      ..beforeLogout = unregister
      ..addListener(_onSession);
    _subscriptions
      ..add(_push.registrations.listen(_onToken))
      ..add(_push.foreground.listen((m) => showForeground?.call(m)))
      ..add(_push.opened.listen(_open));
    final initial = await _push.initialMessage();
    if (initial != null) {
      _open(initial);
    }
    _onSession();
    return true;
  }

  Future<void> unregister() async {
    final token = _registered;
    _registered = null;
    if (token == null) {
      return;
    }
    try {
      await _api.delete('me/fcm-token', body: {'token': token});
    } on ApiException {
      // Backend etibarsız token-ləri ilk göndərişdə özü təmizləyir (PushSendResult.InvalidTokens).
    }
    await _push.unregister();
  }

  void _onSession() {
    if (_session.status == SessionStatus.signedIn && _registered == null && !_registering) {
      unawaited(_registerCurrent());
    }
    if (_session.status == SessionStatus.signedOut) {
      _registered = null;
      _registering = false;
    }
  }

  Future<void> _registerCurrent() async {
    _registering = true;
    await _push.requestPermission();
    await _push.register();
  }

  void _onToken(String token) {
    if (_session.status == SessionStatus.signedIn) {
      unawaited(_register(token));
    }
  }

  Future<void> _register(String token) async {
    try {
      await _api.post('me/fcm-token', body: {'token': token});
      _registered = token;
      _registering = false;
    } on ApiException {
      // Növbəti sessiya dəyişikliyində və ya token yenilənəndə yenidən cəhd olunur.
      _registering = false;
    }
  }

  void _open(PushMessage message) {
    final route = pushRoute(message.data);
    if (route == null) {
      return;
    }
    final navigate = _navigate;
    if (navigate == null) {
      _pendingRoute = route;
    } else {
      navigate(route);
    }
  }

  Future<void> dispose() async {
    _session.removeListener(_onSession);
    for (final s in _subscriptions) {
      await s.cancel();
    }
  }
}
