import '../../../../core/network/json.dart';
import '../../../../core/widgets/qr/qr_matrix.dart';
import '../../domain/entities/campaign.dart';
import '../../domain/entities/claim.dart';
import '../../domain/entities/donation.dart';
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

  static Map<String, Object?> donation(DonationDraft d) => switch (d.target) {
    DonationTarget.remote => {
      'businessId': d.businessId,
      'catalogItemId': d.catalogItemId,
      'categoryId': d.categoryId,
      'quantity': d.quantity,
      'donorDisplay': enumWire(d.donorDisplay),
      'donorName': ?d.donorName,
    },
    DonationTarget.pool => {
      'categoryId': d.categoryId,
      'amountQepik': d.amountQepik,
      'donorDisplay': enumWire(d.donorDisplay),
      'donorName': ?d.donorName,
    },
    DonationTarget.campaign => {
      'campaignId': d.campaignId,
      'amountQepik': d.amountQepik,
      'donorDisplay': enumWire(d.donorDisplay),
      'donorName': ?d.donorName,
    },
  };

  static DonationStarted started(Json j) => DonationStarted(
    donationId: j.str('donationId'),
    paymentId: j.str('paymentId'),
    paymentUrl: Uri.parse(j.str('paymentUrl')),
    amountQepik: j.integer('amountQepik'),
    refundable: j.flag('refundable'),
    notice: j.strOrNull('notice') ?? '',
  );

  static OfferDonationSummary offerDonation(Json j) => OfferDonationSummary(
    offerId: j.str('offerId'),
    businessName: j.strOrNull('businessName') ?? '',
    title: j.str('title'),
    totalQuantity: j.intOrNull('totalQuantity') ?? 0,
    remaining: j.intOrNull('remaining') ?? 0,
    redeemed: j.intOrNull('redeemed') ?? 0,
    createdAt: j.date('createdAt'),
  );

  static PoolDonationSummary poolDonation(Json j) => PoolDonationSummary(
    id: j.str('id'),
    campaignId: j.strOrNull('campaignId'),
    amountQepik: j.intOrNull('amountQepik') ?? 0,
    usedQepik: j.intOrNull('usedQepik') ?? 0,
    status: j.enumValue('status', PoolDonationStatus.values, PoolDonationStatus.pending),
    donorDisplay: j.enumValue('donorDisplay', DonorDisplay.values, DonorDisplay.anonymous),
    createdAt: j.date('createdAt'),
  );

  static PoolSummary pool(Json j) => PoolSummary(
    categoryId: j.str('categoryId'),
    categoryName: j.strOrNull('categoryName') ?? '',
    availableQepik: j.intOrNull('availableQepik') ?? 0,
    donatedQepik: j.intOrNull('donatedQepik') ?? 0,
    treatsFunded: j.intOrNull('treatsFunded') ?? 0,
  );
}
