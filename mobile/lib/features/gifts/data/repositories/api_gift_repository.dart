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
  Future<SentGift?> sent(String id) async {
    final j = asJson(await _api.get('gifts/${Uri.encodeComponent(id)}'));
    return j.objOrNull('sent') == null ? null : GiftDtos.sent(j.obj('sent'));
  }

  @override
  Future<Uri> shareLink(String giftId) async =>
      Uri.parse(asJson(await _api.post('gifts/${Uri.encodeComponent(giftId)}/share-link')).str('shareUrl'));
}
