import '../../../../core/network/api_client.dart';
import '../../../../core/network/json.dart';
import '../../domain/entities/campaign.dart';
import '../../domain/entities/claim.dart';
import '../../domain/entities/donation.dart';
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

  @override
  Future<Claim> claimOffer(String offerId) async =>
      SocialDtos.claim(asJson(await _api.post('offers/${Uri.encodeComponent(offerId)}/claim')));

  @override
  Future<List<Claim>> myClaims() async => asItems(await _api.get('me/claims'), SocialDtos.claim);

  @override
  Future<Claim> claim(String claimId) async =>
      SocialDtos.claim(asJson(await _api.get('me/claims/${Uri.encodeComponent(claimId)}')));

  @override
  Future<void> cancelClaim(String claimId) => _api.post('claims/${Uri.encodeComponent(claimId)}/cancel');

  @override
  Future<DonationStarted> donate(DonationDraft draft, {required String idempotencyKey}) async => SocialDtos.started(
    asJson(
      await _api.post(
        'donations/${draft.target.name}',
        body: SocialDtos.donation(draft),
        idempotencyKey: idempotencyKey,
      ),
    ),
  );

  @override
  Future<List<OfferDonationSummary>> myOfferDonations() async =>
      asItems(await _api.get('me/donations'), SocialDtos.offerDonation);

  @override
  Future<List<PoolDonationSummary>> myPoolDonations() async =>
      asItems(await _api.get('me/donations/pools'), SocialDtos.poolDonation);

  @override
  Future<List<PoolSummary>> poolsSummary() async => asItems(await _api.get('pools/summary'), SocialDtos.pool);
}
