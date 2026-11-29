import '../entities/coupon.dart';

abstract interface class PlusRepository {
  /// `GET coupons`
  Future<List<Coupon>> coupons();

  /// `POST coupons/{id}/reveal`. Xətalar: `limit_reached`, `coupon_sold_out`.
  Future<RevealedCoupon> reveal(String couponId);
}
