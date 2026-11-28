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

  static GiftLine line(Json j) => GiftLine(
    catalogItemId: j.str('catalogItemId'),
    title: j.strOrNull('title') ?? '',
    unitPriceQepik: j.intOrNull('unitPriceQepik') ?? 0,
    qty: j.intOrNull('qty') ?? 0,
    remainingQty: j.intOrNull('remainingQty') ?? 0,
  );

  static SentGift sent(Json j) => SentGift(
    id: j.str('id'),
    kind: j.enumValue('kind', GiftKind.values, GiftKind.voucher),
    scope: j.enumValue('scope', GiftScope.values, GiftScope.business),
    businessId: j.strOrNull('businessId'),
    items: j.list('items', line),
    amountQepik: j.intOrNull('amountQepik') ?? 0,
    remainingQepik: j.intOrNull('remainingQepik') ?? 0,
    status: j.enumValue('status', GiftStatus.values, GiftStatus.awaitingPayment),
    theme: j.enumValue('theme', GiftTheme.values, GiftTheme.justBecause),
    message: j.strOrNull('message'),
    senderDisplay: j.enumValue('senderDisplay', SenderDisplay.values, SenderDisplay.named),
    recipientName: j.strOrNull('recipientName') ?? '',
    recipientEmail: j.strOrNull('recipientEmail'),
    createdAt: j.date('createdAt'),
    paidAt: j.dateOrNull('paidAt'),
    deliverAt: j.date('deliverAt'),
    deliveredAt: j.dateOrNull('deliveredAt'),
    openedAt: j.dateOrNull('openedAt'),
    expiresAt: j.date('expiresAt'),
    expiryAction: j.enumValue('expiryAction', GiftExpiryAction.values, GiftExpiryAction.refundToPayer),
    refundedQepik: j.intOrNull('refundedQepik') ?? 0,
    canCancel: j.flag('canCancel'),
    canTakeLink: j.flag('canTakeLink'),
    canReissueLink: j.flag('canReissueLink'),
  );
}
