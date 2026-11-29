/// Kodun hədəfi (backend `RedemptionKind`).
enum RedemptionKind { claim, gift }

/// Hədiyyənin növü (backend `GiftKind`).
enum RedeemGiftKind { items, voucher }

/// Hədiyyənin əhatəsi (backend `GiftScope`): bir biznes və ya şəbəkə vauçeri.
enum RedeemGiftScope { business, network }

/// Hədiyyədə təhvil verilə bilən məhsul sətri.
final class RedeemableLine {
  const RedeemableLine({required this.catalogItemId, required this.title, required this.unitPriceQepik, required this.remainingQty});

  final String catalogItemId;
  final String title;
  final int unitPriceQepik;
  final int remainingQty;
}

/// Hədiyyənin təhvil görünüşü: qalan sətirlər (məhsulda) və ya qalan məbləğ (vauçerdə).
final class GiftRedemptionDetails {
  const GiftRedemptionDetails({
    required this.kind,
    required this.scope,
    required this.lines,
    required this.remainingQepik,
    this.redeemedNowQepik,
  });

  final RedeemGiftKind kind;
  final RedeemGiftScope scope;
  final List<RedeemableLine> lines;
  final int remainingQepik;

  /// Təhvildən sonra: indicə təhvil verilən dəyər.
  final int? redeemedNowQepik;

  bool get isItems => kind == RedeemGiftKind.items;
}

/// `POST business/{id}/redeem/preview` və `.../redeem` cavabı. İşçinin gördüyü yeganə məlumat: məhsul, status, məbləğ və neytral
/// etiket — alıcı, göndərən, ianəçi, mesaj və həssas kateqoriyanın adı heç vaxt gəlmir.
final class RedemptionPreview {
  const RedemptionPreview({
    required this.kind,
    required this.id,
    required this.title,
    required this.status,
    required this.label,
    required this.expiresAt,
    required this.canRedeem,
    this.amountQepik,
    this.redeemedAt,
    this.gift,
    this.redemptionId,
  });

  final RedemptionKind kind;
  final String id;
  final String title;

  /// Claim-də `Reserved`/`Redeemed`/`Expired`/`Cancelled`, hədiyyədə `Delivered`/`PartiallyRedeemed`/... (backend adı).
  final String status;

  /// Neytral etiket: açıq kateqoriyanın adı, həssasda "Qonaq", hədiyyədə "Hədiyyə".
  final String label;
  final DateTime expiresAt;
  final bool canRedeem;
  final int? amountQepik;
  final DateTime? redeemedAt;
  final GiftRedemptionDetails? gift;
  final String? redemptionId;
}

/// Hədiyyədə nəyin təhvil veriləcəyi: məhsul sətirləri (`catalogItemId → qty`) və ya məbləğ. Claim üçün boşdur.
final class RedemptionSelection {
  const RedemptionSelection.lines(this.lines) : amountQepik = null;
  const RedemptionSelection.amount(int this.amountQepik) : lines = null;
  const RedemptionSelection.none() : lines = null, amountQepik = null;

  final Map<String, int>? lines;
  final int? amountQepik;
}
