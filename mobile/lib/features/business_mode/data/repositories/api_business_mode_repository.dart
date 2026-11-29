import '../../../../core/network/api_client.dart';
import '../../../../core/network/json.dart';
import '../../domain/entities/redemption.dart';
import '../../domain/entities/staff_business.dart';
import '../../domain/repositories/business_mode_repository.dart';

final class ApiBusinessModeRepository implements BusinessModeRepository {
  ApiBusinessModeRepository(this._api);

  final ApiClient _api;

  @override
  Future<List<StaffBusiness>> myBusinesses() async {
    final j = asJson(await _api.get('business/mine'));
    return [
      for (final b in j.list('businesses', (b) => b))
        // Rolsuz yazı (baxılmamış müraciət) biznes rejimində iş deyil.
        if (b.strOrNull('role') != null)
          StaffBusiness(
            id: b.str('businessId'),
            name: b.str('name'),
            slug: b.strOrNull('slug') ?? '',
            type: b.strOrNull('type') ?? 'Other',
            status: b.enumValue('status', StaffBusinessStatus.values, StaffBusinessStatus.pending),
            role: b.enumValue('role', StaffRole.values, StaffRole.staff),
          ),
    ];
  }

  @override
  Future<RedemptionPreview> preview(String businessId, String code) async =>
      _preview(asJson(await _api.post('business/${Uri.encodeComponent(businessId)}/redeem/preview', body: {'code': code})));

  @override
  Future<RedemptionPreview> redeem(String businessId, String code, RedemptionSelection selection, {required String idempotencyKey}) async {
    final body = <String, Object?>{
      'code': code,
      if (selection.lines case final lines?)
        'lines': [
          for (final e in lines.entries)
            if (e.value > 0) {'catalogItemId': e.key, 'qty': e.value},
        ],
      if (selection.amountQepik case final amount?) 'amountQepik': amount,
    };
    return _preview(
      asJson(await _api.post('business/${Uri.encodeComponent(businessId)}/redeem', body: body, idempotencyKey: idempotencyKey)),
    );
  }

  static RedemptionPreview _preview(Json j) {
    final gift = j.objOrNull('gift');
    return RedemptionPreview(
      kind: j.enumValue('kind', RedemptionKind.values, RedemptionKind.claim),
      id: j.str('id'),
      title: j.str('title'),
      status: j.str('status'),
      label: j.strOrNull('label') ?? '',
      expiresAt: j.date('expiresAt'),
      canRedeem: j.flag('canRedeem'),
      amountQepik: j.intOrNull('amountQepik'),
      redeemedAt: j.dateOrNull('redeemedAt'),
      redemptionId: j.strOrNull('redemptionId'),
      gift: gift == null
          ? null
          : GiftRedemptionDetails(
              kind: gift.enumValue('kind', RedeemGiftKind.values, RedeemGiftKind.voucher),
              scope: gift.enumValue('scope', RedeemGiftScope.values, RedeemGiftScope.business),
              remainingQepik: gift.intOrNull('remainingQepik') ?? 0,
              redeemedNowQepik: gift.intOrNull('redeemedNowQepik'),
              lines: gift.list(
                'items',
                (i) => RedeemableLine(
                  catalogItemId: i.str('catalogItemId'),
                  title: i.str('title'),
                  unitPriceQepik: i.intOrNull('unitPriceQepik') ?? 0,
                  remainingQty: i.intOrNull('remainingQty') ?? 0,
                ),
              ),
            ),
    );
  }
}
