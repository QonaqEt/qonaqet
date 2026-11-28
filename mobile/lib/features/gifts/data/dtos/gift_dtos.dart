import '../../../../core/network/json.dart';
import '../../domain/entities/gift.dart';
import '../../domain/entities/gift_draft.dart';

abstract final class GiftDtos {
  static Json draft(GiftDraft d) => {
    'kind': enumWire(d.kind),
    'scope': enumWire(d.scope),
    'businessId': ?d.businessId,
    if (d.kind == GiftKind.items)
      'items': [
        for (final i in d.items) {'catalogItemId': i.catalogItemId, 'qty': i.qty},
      ],
    'amountQepik': ?d.amountQepik,
    'recipientName': d.recipientName.trim(),
    'recipientEmail': ?d.recipientEmail?.trim().toLowerCase(),
    'theme': enumWire(d.theme),
    if (d.message?.trim() case final m? when m.isNotEmpty) 'message': m,
    'senderDisplay': enumWire(d.senderDisplay),
    'deliverAt': ?d.deliverAt?.toUtc().toIso8601String(),
    'expiryAction': enumWire(d.expiryAction),
  };

  static GiftStarted started(Json j) => GiftStarted(
    giftId: j.str('giftId'),
    paymentId: j.str('paymentId'),
    paymentUrl: Uri.parse(j.str('paymentUrl')),
    amountQepik: j.integer('amountQepik'),
    deliverAt: j.date('deliverAt'),
    expiresAt: j.date('expiresAt'),
  );
}
