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

  /// "Aldıqlarım" (claim-lər).
  static const claims = '/social/claims';

  /// Eyni ekranın "İsmarladıqlarım" tabı (donor aqreqatları).
  static const myDonations = '/social/claims?tab=donations';

  /// Aktiv sosial təkliflər (götürmək üçün); [businessId] ilə bir biznesin təklifləri.
  static String offers({String? businessId}) => Uri(path: '/social/offers', queryParameters: _q({'businessId': businessId})).toString();

  static String claim(String id) => '/social/claims/${Uri.encodeComponent(id)}';

  static String gift(String id) => '/gifts/${Uri.encodeComponent(id)}';

  static const leaderboard = '/reytinq';
  static const status = '/status';

  /// Kateqoriya üçün təsdiq sihirbazı.
  static String verification(String categoryId) => '/status/${Uri.encodeComponent(categoryId)}';
  static const plus = '/plus';

  /// Biznes müraciəti forması.
  static const businessApply = '/business/apply';

  /// Biznes rejimi (piştaxta) — yalnız biznes rollarında açılır.
  static const businessMode = '/biz';

  /// Önizləmə → təhvil; `extra` = `RedeemRequest` (kod URL-ə düşmür).
  static const businessRedeem = '/biz/redeem';

  /// Bugünkü təhvillər və statistika.
  static String businessToday(String businessId) =>
      Uri(path: '/biz/today', queryParameters: {'businessId': businessId}).toString();

  /// Askıda girişi.
  static String businessSuspended(String businessId) =>
      Uri(path: '/biz/suspended', queryParameters: {'businessId': businessId}).toString();

  /// Əl ilə kod girişi (kamera işləmədikdə, klaviatura kimi yazan skaner).
  static String businessManualCode(String businessId) =>
      Uri(path: '/biz/code', queryParameters: {'businessId': businessId}).toString();

  /// "Şikayət et" — [targetType] `business` və ya `user`.
  static String report({required String targetType, required String targetId, String? name}) => Uri(
    path: '/report',
    queryParameters: _q({'targetType': targetType, 'targetId': targetId, 'name': name}),
  ).toString();

  static Map<String, String>? _q(Map<String, String?> values) {
    final map = {
      for (final e in values.entries)
        if (e.value != null && e.value!.isNotEmpty) e.key: e.value!,
    };
    return map.isEmpty ? null : map;
  }
}
