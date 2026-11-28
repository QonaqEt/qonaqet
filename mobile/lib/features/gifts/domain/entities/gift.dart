import '../../../../core/widgets/qr/qr_matrix.dart';

enum GiftKind { items, voucher }

enum GiftScope { business, network }

/// Tema (backend `GiftTheme`); `corporate` yalnız korporativ sifarişlər üçündür.
enum GiftTheme {
  birthday('Ad günü', '🎂'),
  love('Sevgi', '❤️'),
  thanks('Təşəkkür', '🙏'),
  family('Ailə', '🏡'),
  congrats('Təbrik', '🎉'),
  justBecause('Elə belə', '🎁'),
  corporate('Korporativ', '🏢');

  const GiftTheme(this.label, this.emoji);

  final String label;
  final String emoji;

  static List<GiftTheme> get personal => values.where((t) => t != corporate).toList();
}

enum SenderDisplay { named, anonymous }

enum GiftExpiryAction { refundToPayer, donateToPool }

enum GiftStatus {
  awaitingPayment('Ödəniş gözlənilir'),
  scheduled('Planlanıb'),
  delivered('Çatdırılıb'),
  opened('Baxılıb'),
  partiallyRedeemed('Qismən istifadə olunub'),
  redeemed('İstifadə olunub'),
  expired('Vaxtı keçib'),
  refunded('Geri qaytarılıb'),
  cancelled('Ləğv edilib');

  const GiftStatus(this.label);

  final String label;
}

/// Hədiyyənin bir sətri (backend `GiftItemDto`).
final class GiftLine {
  const GiftLine({required this.catalogItemId, required this.title, required this.unitPriceQepik, required this.qty, required this.remainingQty});

  final String catalogItemId;
  final String title;
  final int unitPriceQepik;
  final int qty;
  final int remainingQty;
}

/// Hədiyyəni istifadə etmək mümkün olan biznes (xəritə üçün).
final class GiftBusiness {
  const GiftBusiness({required this.id, required this.name, required this.slug, required this.address, required this.latitude, required this.longitude});

  final String id;
  final String name;
  final String slug;
  final String address;
  final double latitude;
  final double longitude;
}

final class GiftCodes {
  const GiftCodes({required this.qr, required this.shortCode});

  final QrMatrix qr;
  final String shortCode;
}

/// Yaradılmış hədiyyə + başlanmış ödəniş (backend `GiftStartedDto`). Məbləğ serverdə hesablanıb.
final class GiftStarted {
  const GiftStarted({required this.giftId, required this.paymentId, required this.paymentUrl, required this.amountQepik, required this.deliverAt, required this.expiresAt});

  final String giftId;
  final String paymentId;
  final Uri paymentUrl;
  final int amountQepik;
  final DateTime deliverAt;
  final DateTime expiresAt;
}
