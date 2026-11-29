enum CouponCodeType { shared, unique }

/// QONAQET Plus kuponu (backend `UserCouponDto`): yalnız istifadəçiyə uyğun olanlar gəlir.
final class Coupon {
  const Coupon({
    required this.id,
    required this.brandName,
    required this.title,
    required this.codeType,
    required this.perUserLimit,
    required this.validUntil,
    required this.myCodes,
    required this.canReveal,
    this.description,
  });

  final String id;
  final String brandName;
  final String title;
  final String? description;
  final CouponCodeType codeType;
  final int perUserLimit;
  final DateTime validUntil;
  final List<String> myCodes;
  final bool canReveal;
}

/// Açılmış kod.
final class RevealedCoupon {
  const RevealedCoupon({required this.couponId, required this.code, required this.revealedCount, required this.perUserLimit});

  final String couponId;
  final String code;
  final int revealedCount;
  final int perUserLimit;
}
