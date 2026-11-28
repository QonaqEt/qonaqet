/// Tətbiqdaxili yollar. Feature-lər bir-birinin ekranını import etmir (arxitektura testi) — yalnız bu yollarla keçir;
/// marşrutlar `app/router.dart`-dadır.
abstract final class AppPaths {
  static const home = '/';
  static const discover = '/discover';
  static const gifts = '/gifts';
  static const profile = '/profile';

  static String business(String idOrSlug) => '/businesses/${Uri.encodeComponent(idOrSlug)}';

  /// "Hədiyyə et" axını; [businessId] və ya [theme] (backend `GiftTheme` adı) əvvəlcədən seçilə bilər.
  static String sendGift({String? businessId, String? theme, String? itemId}) =>
      Uri(path: '/send', queryParameters: _q({'businessId': businessId, 'theme': theme, 'itemId': itemId})).toString();

  /// "İsmarla" axını: [category] kateqoriya kodu (yalnız əvvəlcədən seçim üçün), [campaign], [businessId], [itemId].
  static String treat({String? category, String? campaign, String? businessId, String? itemId}) => Uri(
    path: '/social/treat',
    queryParameters: _q({'category': category, 'campaign': campaign, 'businessId': businessId, 'itemId': itemId}),
  ).toString();

  /// Hədiyyə ödənildikdən sonra: uğur ekranı və paylaşım.
  static String giftSent(String id) => '/gifts/${Uri.encodeComponent(id)}/sent';

  /// Ödəniş səhifəsi; `extra` = `PaymentRequest`, nəticə `PaymentOutcome`.
  static const payment = '/payment';

  static const claims = '/social/claims';

  static String claim(String id) => '/social/claims/${Uri.encodeComponent(id)}';

  static String gift(String id) => '/gifts/${Uri.encodeComponent(id)}';

  static const leaderboard = '/reytinq';
  static const status = '/status';
  static const plus = '/plus';

  static Map<String, String>? _q(Map<String, String?> values) {
    final map = {
      for (final e in values.entries)
        if (e.value != null && e.value!.isNotEmpty) e.key: e.value!,
    };
    return map.isEmpty ? null : map;
  }
}
