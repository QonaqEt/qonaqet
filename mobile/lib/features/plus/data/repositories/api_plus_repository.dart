import '../../../../core/network/api_client.dart';
import '../../../../core/network/json.dart';
import '../../domain/entities/coupon.dart';
import '../../domain/repositories/plus_repository.dart';

final class ApiPlusRepository implements PlusRepository {
  ApiPlusRepository(this._api);

  final ApiClient _api;

  @override
  Future<List<Coupon>> coupons() async => asItems(
    await _api.get('coupons'),
    (j) => Coupon(
      id: j.str('id'),
      brandName: j.strOrNull('brandName') ?? '',
      title: j.str('title'),
      description: j.strOrNull('description'),
      codeType: j.enumValue('codeType', CouponCodeType.values, CouponCodeType.shared),
      perUserLimit: j.intOrNull('perUserLimit') ?? 1,
      validUntil: j.date('validUntil'),
      myCodes: j.strings('myCodes'),
      canReveal: j.flag('canReveal'),
    ),
  );

  @override
  Future<RevealedCoupon> reveal(String couponId) async {
    final j = asJson(await _api.post('coupons/${Uri.encodeComponent(couponId)}/reveal'));
    return RevealedCoupon(
      couponId: j.str('couponId'),
      code: j.str('code'),
      revealedCount: j.intOrNull('revealedCount') ?? 1,
      perUserLimit: j.intOrNull('perUserLimit') ?? 1,
    );
  }
}
