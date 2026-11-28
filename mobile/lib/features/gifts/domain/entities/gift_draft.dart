import 'gift.dart';

/// Seçilmiş məhsul və sayı.
final class GiftItemChoice {
  const GiftItemChoice(this.catalogItemId, this.qty);

  final String catalogItemId;
  final int qty;
}

/// "Hədiyyə et" axınında yığılan sorğu (`POST gifts`). Qiymət yoxdur: server hesablayır.
final class GiftDraft {
  const GiftDraft({
    required this.kind,
    required this.scope,
    required this.recipientName,
    required this.theme,
    required this.senderDisplay,
    required this.expiryAction,
    this.businessId,
    this.items = const [],
    this.amountQepik,
    this.recipientEmail,
    this.message,
    this.deliverAt,
  });

  final GiftKind kind;
  final GiftScope scope;
  final String? businessId;
  final List<GiftItemChoice> items;
  final int? amountQepik;
  final String recipientName;

  /// `null` → "Linki özüm göndərəcəm".
  final String? recipientEmail;
  final GiftTheme theme;
  final String? message;
  final SenderDisplay senderDisplay;

  /// `null` → indi.
  final DateTime? deliverAt;
  final GiftExpiryAction expiryAction;
}

/// Axının qaydaları (CLAUDE.md → Gifting). Server eyni yoxlamaları edir; bunlar yalnız erkən xəbərdarlıqdır.
abstract final class GiftRules {
  static const maxItems = 10;
  static const networkMinQepik = 200;
  static const networkMaxQepik = 20000;
  static const maxMessageLength = 500;
  static const maxScheduleAhead = Duration(days: 90);

  static final _email = RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$');

  static bool isEmail(String value) => _email.hasMatch(value.trim());
}
