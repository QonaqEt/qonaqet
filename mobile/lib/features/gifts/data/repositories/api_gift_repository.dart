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
}
