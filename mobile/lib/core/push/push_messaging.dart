/// Push bildirişi (backend `PushMessage`: başlıq, mətn, data — məs. `{type: gift, giftId}`).
final class PushMessage {
  const PushMessage({this.title, this.body, this.data = const {}});

  final String? title;
  final String? body;
  final Map<String, String> data;
}

/// Push nəqliyyatı (E14-T09). Real implementasiya FCM-dir ([FirebasePushMessaging]); testlər və Firebase
/// konfiqurasiyası olmayan qurulmalar [DisabledPushMessaging] işlədir.
abstract interface class PushMessaging {
  /// Push işə düşdümü (konfiqurasiya və platforma dəstəyi).
  Future<bool> start();

  /// Bildiriş icazəsi (iOS, Android 13+). İcazə verilibsə `true`.
  Future<bool> requestPermission();

  /// FCM-də qeydiyyat; nəticə (və sonrakı token yenilənmələri) [registrations] axınına gəlir.
  Future<void> register();

  /// Cari FCM token-i: qeydiyyatdan sonra və hər yenilənmədə.
  Stream<String> get registrations;

  /// Cihazın FCM qeydiyyatını ləğv edir (çıxışda).
  Future<void> unregister();

  /// Tətbiq ön plandaykən gələn bildirişlər (sistem göstərmir — tətbiq özü göstərir).
  Stream<PushMessage> get foreground;

  /// Fon rejimində bildirişə toxunulanda.
  Stream<PushMessage> get opened;

  /// Tətbiq bağlı ikən (terminated) bildirişə toxunulub açılıbsa.
  Future<PushMessage?> initialMessage();
}

final class DisabledPushMessaging implements PushMessaging {
  const DisabledPushMessaging();

  @override
  Future<bool> start() async => false;
  @override
  Future<bool> requestPermission() async => false;
  @override
  Future<void> register() async {}
  @override
  Stream<String> get registrations => const Stream.empty();
  @override
  Future<void> unregister() async {}
  @override
  Stream<PushMessage> get foreground => const Stream.empty();
  @override
  Stream<PushMessage> get opened => const Stream.empty();
  @override
  Future<PushMessage?> initialMessage() async => null;
}

/// Bildiriş data-sından tətbiqdaxili yol. Naməlum tip → `null` (ana səhifədə qalır).
String? pushRoute(Map<String, String> data) {
  final link = data['link'];
  if (link != null && link.startsWith('/') && !link.startsWith('//')) {
    return link;
  }
  return switch (data['type']) {
    'gift' when (data['giftId'] ?? '').isNotEmpty => '/gifts/${Uri.encodeComponent(data['giftId']!)}',
    // Təhvildən sonra qazanılan xal (backend `ScoreConsumer`).
    'score' => '/reytinq',
    _ => null,
  };
}
