import '../entities/campaign.dart';
import '../entities/offer.dart';

/// Sosial qonaqlıq ("İsmarla"): kampaniyalar, təkliflər, claim-lər, ianələr.
abstract interface class SocialRepository {
  Future<List<Campaign>> activeCampaigns();

  Future<List<Offer>> offers({String? categoryId, String? businessId});
}
