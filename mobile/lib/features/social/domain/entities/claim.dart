import '../../../../core/widgets/qr/qr_matrix.dart';

enum ClaimStatus { reserved, redeemed, expired, cancelled }

/// Redemption kodları: təkrar istifadə olunmayan QR + qısa kod (yalnız `Reserved` ikən).
final class RedemptionCodes {
  const RedemptionCodes({required this.qr, required this.shortCode});

  final QrMatrix qr;
  final String shortCode;
}

/// Sosial claim (backend `ClaimDto`). Donor alıcıya yalnız `donorDisplayText` ilə görünür.
final class Claim {
  const Claim({
    required this.id,
    required this.businessId,
    required this.businessName,
    required this.title,
    required this.status,
    required this.donorDisplayText,
    required this.createdAt,
    required this.expiresAt,
    this.redeemedAt,
    this.codes,
  });

  final String id;
  final String businessId;
  final String businessName;
  final String title;
  final ClaimStatus status;
  final String donorDisplayText;
  final DateTime createdAt;
  final DateTime expiresAt;
  final DateTime? redeemedAt;
  final RedemptionCodes? codes;

  bool get isActive => status == ClaimStatus.reserved;

  String get statusLabel => switch (status) {
    ClaimStatus.reserved => 'Rezerv olunub',
    ClaimStatus.redeemed => 'Təhvil alınıb',
    ClaimStatus.expired => 'Vaxtı keçib',
    ClaimStatus.cancelled => 'Ləğv edilib',
  };
}
