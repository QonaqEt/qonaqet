import '../entities/gift.dart';
import '../entities/gift_draft.dart';

abstract interface class GiftRepository {
  /// Hədiyyəni yaradır və ödənişi başladır. [idempotencyKey] eyni axının təkrar cəhdində eyni qalır.
  Future<GiftStarted> create(GiftDraft draft, {required String idempotencyKey});

  /// `GET gifts/{id}`: göndərən və ya alıcı kimi.
  Future<(SentGift?, ReceivedGift?)> details(String id);

  /// Göndərən görünüşü (yalnız göndərəndirsə).
  Future<SentGift?> sent(String id);

  Future<List<SentGift>> sentList();

  Future<List<ReceivedGift>> receivedList();

  /// Hələ çatdırılmamış hədiyyənin ləğvi; ödəniş tam refund olunur.
  Future<SentGift> cancel(String giftId);

  /// Yeni link verir, köhnəsi dərhal etibarsız olur.
  Future<Uri> reissueLink(String giftId);

  /// `GET public/gifts/{token}` — login tələb etmir. Token loglanmır.
  Future<PublicGift> openPublic(String token);

  /// "Hesabıma əlavə et".
  Future<ReceivedGift> claimToAccount(String token);

  /// Paylaşma linki — yalnız **bir dəfə** verilir (`gift_link_already_revealed`). Token loglanmır.
  Future<Uri> shareLink(String giftId);
}
