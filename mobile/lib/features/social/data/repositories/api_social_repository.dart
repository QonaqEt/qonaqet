import '../../../../core/network/api_client.dart';
import '../../../../core/network/json.dart';
import '../../domain/entities/campaign.dart';
import '../../domain/entities/claim.dart';
import '../../domain/entities/offer.dart';
import '../../domain/repositories/social_repository.dart';
import '../dtos/social_dtos.dart';

final class ApiSocialRepository implements SocialRepository {
  ApiSocialRepository(this._api);

  final ApiClient _api;

  @override
  Future<List<Campaign>> activeCampaigns() async =>
      asItems(await _api.get('campaigns/active', auth: false), SocialDtos.campaign);

  @override
  Future<List<Offer>> offers({String? categoryId, String? businessId}) async => asItems(
    await _api.get('offers', query: {'categoryId': ?categoryId, 'businessId': ?businessId}),
    SocialDtos.offer,
  );

  @override
  Future<Claim> claimFromPool({required String businessId, required String catalogItemId}) async => SocialDtos.claim(
    asJson(await _api.post('pool-claims', body: {'businessId': businessId, 'catalogItemId': catalogItemId})),
  );
}
