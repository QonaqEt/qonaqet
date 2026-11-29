import '../entities/campaign.dart';
import '../entities/claim.dart';
import '../entities/donation.dart';
import '../entities/offer.dart';

/// Sosial qonaqlıq ("İsmarla"): kampaniyalar, təkliflər, claim-lər, ianələr.
abstract interface class SocialRepository {
  Future<List<Campaign>> activeCampaigns();

  Future<List<Offer>> offers({String? categoryId, String? businessId});

  /// "Hovuzdan al": hovuz hesabına rezerv (30 dəq.). Xətalar: `pool_insufficient`, `limit_reached`, `category_not_eligible`.
  Future<Claim> claimFromPool({required String businessId, required String catalogItemId});

  /// Təklifi götürmək (30 dəq. rezerv). Xətalar: `quota_exhausted`, `limit_reached`, `category_not_eligible`.
  Future<Claim> claimOffer(String offerId);

  /// "Aldıqlarım".
  Future<List<Claim>> myClaims();

  Future<Claim> claim(String claimId);

  /// Rezervi ləğv edir; vahid/məbləğ geri buraxılır.
  Future<void> cancelClaim(String claimId);

  /// Ianəni və ödənişi başladır (remote / hovuz / kampaniya).
  Future<DonationStarted> donate(DonationDraft draft, {required String idempotencyKey});

  Future<List<OfferDonationSummary>> myOfferDonations();

  Future<List<PoolDonationSummary>> myPoolDonations();

  Future<List<PoolSummary>> poolsSummary();
}
