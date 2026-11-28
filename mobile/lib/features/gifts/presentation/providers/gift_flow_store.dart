import 'package:flutter/foundation.dart';

import '../../../../core/network/idempotency_key.dart';
import '../../../../core/utils/money.dart';
import '../../../business/domain/entities/business.dart';
import '../../domain/entities/gift.dart';
import '../../domain/entities/gift_draft.dart';

/// "Hədiyyə et" axınının vəziyyəti (6 addım): nə → kimə → tema/mesaj/adlı-anonim → nə vaxt → müddət seçimi → xülasə.
/// Qiymət burada hesablanmır: məbləğ `POST gifts` cavabından gəlir.
class GiftFlowStore extends ChangeNotifier {
  GiftFlowStore({GiftTheme? theme, DateTime Function()? clock})
    : theme = theme ?? GiftTheme.justBecause,
      _now = clock ?? DateTime.now;

  static const stepTitles = ['Nə hədiyyə edirsən?', 'Kimə?', 'Tema və mesaj', 'Nə vaxt?', 'İstifadə olunmasa', 'Xülasə'];

  final DateTime Function() _now;

  int step = 0;

  // 1. Nə
  GiftScope? scope;
  BusinessPage? business;
  GiftKind kind = GiftKind.items;
  final Map<String, int> quantities = {};
  String amountText = '';

  // 2. Kimə
  String recipientName = '';
  bool sendByEmail = true;
  String email = '';

  // 3. Tema
  GiftTheme theme;
  String message = '';
  SenderDisplay senderDisplay = SenderDisplay.named;

  // 4. Nə vaxt (Bakı divar saatı kimi seçilir)
  DateTime? deliverAt;

  // 5. Müddət
  GiftExpiryAction expiryAction = GiftExpiryAction.refundToPayer;

  String? _keyFor;
  String _key = newIdempotencyKey();

  void update(VoidCallback change) {
    change();
    notifyListeners();
  }

  void chooseNetwork() => update(() {
    scope = GiftScope.network;
    kind = GiftKind.voucher;
    business = null;
    quantities.clear();
  });

  void chooseBusiness(BusinessPage page) => update(() {
    scope = GiftScope.business;
    business = page;
    quantities.clear();
    kind = page.catalog.any((i) => i.isGiftable) ? GiftKind.items : GiftKind.voucher;
  });

  void resetWhat() => update(() {
    scope = null;
    business = null;
    quantities.clear();
  });

  int get totalQty => quantities.values.fold(0, (a, b) => a + b);

  void setQty(String itemId, int qty) => update(() {
    if (qty > (quantities[itemId] ?? 0) && totalQty >= GiftRules.maxItems) {
      return;
    }
    if (qty <= 0) {
      quantities.remove(itemId);
    } else {
      quantities[itemId] = qty;
    }
  });

  int? get amountQepik => Money.parse(amountText);

  (int, int) get voucherRange => switch (scope) {
    GiftScope.network => (GiftRules.networkMinQepik, GiftRules.networkMaxQepik),
    _ => (business?.business.voucherMinQepik ?? 0, business?.business.voucherMaxQepik ?? 0),
  };

  /// Addımın xətası (`null` → davam etmək olar).
  String? errorFor(int index) {
    switch (index) {
      case 0:
        if (scope == null) {
          return 'Biznes və ya şəbəkə vauçeri seç.';
        }
        if (kind == GiftKind.items) {
          if (totalQty == 0) {
            return 'Ən azı bir məhsul seç.';
          }
          if (totalQty > GiftRules.maxItems) {
            return 'Ən çox ${GiftRules.maxItems} məhsul seçmək olar.';
          }
          return null;
        }
        final amount = amountQepik;
        final (min, max) = voucherRange;
        if (amount == null || amount < min || amount > max) {
          return 'Məbləğ ${Money.format(min)} – ${Money.format(max)} arasında olmalıdır.';
        }
        return null;
      case 1:
        if (recipientName.trim().isEmpty) {
          return 'Alıcının adını yaz.';
        }
        if (sendByEmail && !GiftRules.isEmail(email)) {
          return 'Düzgün email yaz və ya "Linki özüm göndərəcəm" seç.';
        }
        return null;
      case 2:
        return message.length > GiftRules.maxMessageLength
            ? 'Mesaj ən çox ${GiftRules.maxMessageLength} simvol ola bilər.'
            : null;
      case 3:
        final at = deliverAt;
        if (at == null) {
          return null;
        }
        final now = _now();
        if (!at.isAfter(now)) {
          return 'Gələcək bir vaxt seç.';
        }
        if (at.isAfter(now.add(GiftRules.maxScheduleAhead))) {
          return 'Ən çox 90 gün sonrasını planlamaq olar.';
        }
        return null;
      default:
        return null;
    }
  }

  bool next() {
    if (errorFor(step) != null || step >= stepTitles.length - 1) {
      return false;
    }
    update(() => step++);
    return true;
  }

  bool back() {
    if (step == 0) {
      return false;
    }
    update(() => step--);
    return true;
  }

  List<(CatalogItem, int)> get chosenItems => [
    for (final item in business?.catalog ?? const <CatalogItem>[])
      if (quantities[item.id] case final qty? when qty > 0) (item, qty),
  ];

  GiftDraft draft() => GiftDraft(
    kind: kind,
    scope: scope ?? GiftScope.network,
    businessId: scope == GiftScope.business ? business?.business.id : null,
    items: kind == GiftKind.items ? [for (final (item, qty) in chosenItems) GiftItemChoice(item.id, qty)] : const [],
    amountQepik: kind == GiftKind.voucher ? amountQepik : null,
    recipientName: recipientName.trim(),
    recipientEmail: sendByEmail ? email.trim() : null,
    theme: theme,
    message: message.trim().isEmpty ? null : message.trim(),
    senderDisplay: senderDisplay,
    deliverAt: deliverAt,
    expiryAction: expiryAction,
  );

  /// Eyni sorğunun təkrarı eyni açarla gedir (ikiqat ödəniş yoxdur); sorğu dəyişibsə yeni açar.
  String idempotencyKey(GiftDraft d) {
    final snapshot = [
      d.kind, d.scope, d.businessId, for (final i in d.items) '${i.catalogItemId}x${i.qty}', d.amountQepik, //
      d.recipientName, d.recipientEmail, d.theme, d.message, d.senderDisplay, d.deliverAt, d.expiryAction,
    ].join('|');
    if (_keyFor != snapshot) {
      _keyFor = snapshot;
      _key = newIdempotencyKey();
    }
    return _key;
  }
}
