import '../../../../core/network/json.dart';
import '../../../../core/widgets/qr/qr_matrix.dart';
import '../../domain/entities/campaign.dart';
import '../../domain/entities/claim.dart';
import '../../domain/entities/offer.dart';

abstract final class SocialDtos {
  static Campaign campaign(Json j) => Campaign(
    id: j.str('id'),
    title: j.str('title'),
    slug: j.strOrNull('slug') ?? '',
    description: j.strOrNull('description') ?? '',
    bannerFileId: j.strOrNull('bannerFileId'),
    categoryId: j.str('categoryId'),
    endsAt: j.date('endsAt'),
    goalQepik: j.intOrNull('goalQepik') ?? 0,
    raisedQepik: j.intOrNull('raisedQepik') ?? 0,
    progressPercent: j.intOrNull('progressPercent') ?? 0,
  );

  static Offer offer(Json j) => Offer(
    id: j.str('id'),
    businessId: j.str('businessId'),
    businessName: j.strOrNull('businessName') ?? '',
    type: j.enumValue('type', OfferType.values, OfferType.businessDaily),
    title: j.str('title'),
    categoryId: j.str('categoryId'),
    catalogItemId: j.strOrNull('catalogItemId'),
    donorText: j.strOrNull('donorText') ?? '',
    available: j.intOrNull('available') ?? 0,
    availableFrom: j.strOrNull('availableFrom'),
    availableTo: j.strOrNull('availableTo'),
  );

  static Claim claim(Json j) {
    final codes = j.objOrNull('codes');
    return Claim(
      id: j.str('id'),
      businessId: j.str('businessId'),
      businessName: j.strOrNull('businessName') ?? '',
      title: j.str('title'),
      status: j.enumValue('status', ClaimStatus.values, ClaimStatus.expired),
      donorDisplayText: j.strOrNull('donorDisplayText') ?? '',
      createdAt: j.date('createdAt'),
      expiresAt: j.date('expiresAt'),
      redeemedAt: j.dateOrNull('redeemedAt'),
      codes: codes == null ? null : redemptionCodes(codes),
    );
  }

  static RedemptionCodes redemptionCodes(Json j) =>
      RedemptionCodes(qr: QrMatrix.fromJson(j['qr']), shortCode: j.str('shortCode'));
}
