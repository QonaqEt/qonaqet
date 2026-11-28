import '../entities/campaign.dart';
import '../entities/claim.dart';
import '../entities/offer.dart';

/// Sosial qonaqlıq ("İsmarla"): kampaniyalar, təkliflər, claim-lər, ianələr.
abstract interface class SocialRepository {
  Future<List<Campaign>> activeCampaigns();

  Future<List<Offer>> offers({String? categoryId, String? businessId});

  /// "Hovuzdan al": hovuz hesabına rezerv (30 dəq.). Xətalar: `pool_insufficient`, `limit_reached`, `category_not_eligible`.
  Future<Claim> claimFromPool({required String businessId, required String catalogItemId});
}
