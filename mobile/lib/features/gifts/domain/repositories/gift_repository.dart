import '../entities/gift.dart';
import '../entities/gift_draft.dart';

abstract interface class GiftRepository {
  /// Hədiyyəni yaradır və ödənişi başladır. [idempotencyKey] eyni axının təkrar cəhdində eyni qalır.
  Future<GiftStarted> create(GiftDraft draft, {required String idempotencyKey});

  /// `GET gifts/{id}` göndərən kimi (alıcı tərəfi T06-da).
  Future<SentGift?> sent(String id);

  /// Paylaşma linki — yalnız **bir dəfə** verilir (`gift_link_already_revealed`). Token loglanmır.
  Future<Uri> shareLink(String giftId);
}
