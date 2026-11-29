import '../../../../core/network/api_client.dart';
import '../../../../core/network/json.dart';
import '../../domain/entities/gift.dart';
import '../../domain/entities/gift_draft.dart';
import '../../domain/repositories/gift_repository.dart';
import '../dtos/gift_dtos.dart';

final class ApiGiftRepository implements GiftRepository {
  ApiGiftRepository(this._api);

  final ApiClient _api;

  @override
  Future<GiftStarted> create(GiftDraft draft, {required String idempotencyKey}) async =>
      GiftDtos.started(asJson(await _api.post('gifts', body: GiftDtos.draft(draft), idempotencyKey: idempotencyKey)));

  @override
  Future<(SentGift?, ReceivedGift?)> details(String id) async {
    final j = asJson(await _api.get('gifts/${Uri.encodeComponent(id)}'));
    return (
      j.objOrNull('sent') == null ? null : GiftDtos.sent(j.obj('sent')),
      j.objOrNull('received') == null ? null : GiftDtos.received(j.obj('received')),
    );
  }

  @override
  Future<SentGift?> sent(String id) async => (await details(id)).$1;

  @override
  Future<List<SentGift>> sentList() async => asItems(await _api.get('gifts/sent'), GiftDtos.sent);

  @override
  Future<List<ReceivedGift>> receivedList() async => asItems(await _api.get('gifts/received'), GiftDtos.received);

  @override
  Future<SentGift> cancel(String giftId) async =>
      GiftDtos.sent(asJson(await _api.post('gifts/${Uri.encodeComponent(giftId)}/cancel', idempotent: true)));

  @override
  Future<Uri> reissueLink(String giftId) async =>
      Uri.parse(asJson(await _api.post('gifts/${Uri.encodeComponent(giftId)}/reissue-link')).str('shareUrl'));

  @override
  Future<PublicGift> openPublic(String token) async =>
      GiftDtos.publicGift(asJson(await _api.get('public/gifts/${Uri.encodeComponent(token)}', auth: false)));

  @override
  Future<ReceivedGift> claimToAccount(String token) async =>
      GiftDtos.received(asJson(await _api.post('public/gifts/${Uri.encodeComponent(token)}/claim')));

  @override
  Future<Uri> shareLink(String giftId) async =>
      Uri.parse(asJson(await _api.post('gifts/${Uri.encodeComponent(giftId)}/share-link')).str('shareUrl'));
}
