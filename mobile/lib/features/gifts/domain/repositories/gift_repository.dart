import '../entities/gift.dart';
import '../entities/gift_draft.dart';

abstract interface class GiftRepository {
  /// Hədiyyəni yaradır və ödənişi başladır. [idempotencyKey] eyni axının təkrar cəhdində eyni qalır.
  Future<GiftStarted> create(GiftDraft draft, {required String idempotencyKey});
}
