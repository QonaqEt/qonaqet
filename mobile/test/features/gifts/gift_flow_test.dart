import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:qonaqet/features/gifts/presentation/providers/gift_flow_store.dart';

import '../../support/app_harness.dart';

Map<String, Object?> _page() => {
  'business': {
    'id': 'b1',
    'name': 'Çay Evi',
    'slug': 'cay-evi',
    'type': 'Cafe',
    'address': 'Nizami küç. 10',
    'latitude': 40.37,
    'longitude': 49.83,
    'acceptsPool': false,
    'acceptsNetworkVouchers': true,
    'voucherMinQepik': 500,
    'voucherMaxQepik': 10000,
  },
  'catalog': [
    {'id': 'i1', 'businessId': 'b1', 'title': 'Armudu çay', 'priceQepik': 150, 'isActive': true, 'isGiftable': true},
    {'id': 'i2', 'businessId': 'b1', 'title': 'Paxlava', 'priceQepik': 300, 'isActive': true, 'isGiftable': true},
    {'id': 'i3', 'businessId': 'b1', 'title': 'Qəlyan', 'priceQepik': 900, 'isActive': true, 'isGiftable': false},
  ],
};

class _Backend {
  final statuses = ['Pending', 'Paid'];
  Map<String, Object?>? giftBody;
  String? idempotencyKey;
  int creates = 0;

  FakeApi api() => FakeApi({
    'GET businesses/*': (_, _) => _page(),
    'POST gifts': (r, body) {
      creates++;
      giftBody = body;
      idempotencyKey = r.headers['Idempotency-Key'];
      return FakeApi.json({
        'giftId': 'g1',
        'paymentId': 'p1',
        'paymentUrl': 'https://pay.test/o/1',
        'amountQepik': 750,
        'deliverAt': '2026-11-28T12:00:00Z',
        'expiresAt': '2027-01-27T12:00:00Z',
      }, 201);
    },
    'GET payments/p1': (_, _) => {
      'id': 'p1',
      'status': statuses.length > 1 ? statuses.removeAt(0) : statuses.first,
      'purpose': 'Gift',
      'referenceId': 'g1',
      'amountQepik': 750,
      'refundedQepik': 0,
      'createdAt': '2026-11-28T12:00:00Z',
    },
  });
}

Future<void> _next(WidgetTester tester) async {
  await tester.tap(find.text('Davam et'));
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('6 addım: məhsullar → link ilə → anonim → indi → bağışla → xülasə → ödəniş → uğur', (tester) async {
    final backend = _Backend();
    await pumpApp(tester, backend.api(), initialLocation: '/send?businessId=b1&theme=Thanks');

    expect(find.text('Hədiyyə et · 1/6'), findsOneWidget);
    expect(find.text('Çay Evi'), findsOneWidget);
    expect(find.text('Qəlyan'), findsNothing, reason: 'hədiyyə edilə bilməyən məhsul göstərilmir');

    await _next(tester);
    expect(find.text('Ən azı bir məhsul seç.'), findsOneWidget);

    await tester.tap(find.byTooltip('Armudu çay artır'));
    await tester.tap(find.byTooltip('Armudu çay artır'));
    await tester.tap(find.byTooltip('Paxlava artır'));
    await tester.pump();
    expect(find.text('Seçilib: 3/10'), findsOneWidget);
    await _next(tester);

    // 2. Kimə: ad məcburi; link rejimində email tələb olunmur.
    expect(find.text('Hədiyyə et · 2/6'), findsOneWidget);
    await _next(tester);
    expect(find.text('Alıcının adını yaz.'), findsOneWidget);
    await tester.enterText(find.byKey(const Key('recipientName')), 'Ana');
    await _next(tester);
    expect(find.textContaining('Düzgün email yaz'), findsOneWidget);
    await tester.tap(find.text('Linki özüm göndərəcəm'));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('recipientEmail')), findsNothing);
    await _next(tester);

    // 3. Tema (sürətli əməliyyatdan "Təşəkkür"), mesaj, anonim.
    expect(find.text('🙏 Təşəkkür'), findsOneWidget);
    await tester.tap(find.text('🏡 Ailə'));
    await tester.enterText(find.byKey(const Key('message')), 'Nuş olsun!');
    await tester.tap(find.text('Anonim'));
    await tester.pumpAndSettle();
    expect(find.text('Alıcı "Anonim dost" görəcək.'), findsOneWidget);
    await _next(tester);

    // 4. Nə vaxt: indi.
    expect(find.text('İndi göndər'), findsOneWidget);
    await _next(tester);

    // 5. Müddət seçimi.
    await tester.tap(find.text('İstifadə olunmasa, ehtiyacı olanlara bağışla'));
    await tester.pumpAndSettle();
    await _next(tester);

    // 6. Xülasə: cəm hesablanmır.
    expect(find.text('Hədiyyə et · 6/6'), findsOneWidget);
    expect(find.text('2 × Armudu çay, 1 × Paxlava'), findsOneWidget);
    expect(find.text('Ana · link ilə'), findsOneWidget);
    expect(find.text('7,50 ₼'), findsNothing, reason: 'qiymət klientdə hesablanmır');

    await tester.tap(find.text('Ödənişə keç'));
    await tester.pumpAndSettle();

    final body = backend.giftBody!;
    expect(body['kind'], 'Items');
    expect(body['scope'], 'Business');
    expect(body['businessId'], 'b1');
    expect(body['items'], [
      {'catalogItemId': 'i1', 'qty': 2},
      {'catalogItemId': 'i2', 'qty': 1},
    ]);
    expect(body.containsKey('recipientEmail'), isFalse);
    expect(body['recipientName'], 'Ana');
    expect(body['theme'], 'Family');
    expect(body['senderDisplay'], 'Anonymous');
    expect(body['expiryAction'], 'DonateToPool');
    expect(body.containsKey('deliverAt'), isFalse);
    expect(body['message'], 'Nuş olsun!');
    expect(backend.idempotencyKey, isNotEmpty);

    // Ödəniş: serverin məbləği, webview, status poll.
    expect(find.text('Ödəniş · 7,50 ₼'), findsOneWidget);
    expect(find.text('web: https://pay.test/o/1'), findsOneWidget);
    await tester.pump(const Duration(seconds: 3));
    await tester.pumpAndSettle();
    expect(find.text('web: https://pay.test/o/1'), findsOneWidget, reason: 'hələ Pending');
    await tester.pump(const Duration(seconds: 3));
    await tester.pumpAndSettle();
    expect(find.text('Ödəniş · 7,50 ₼'), findsNothing);
    expect(find.text('Hədiyyə et · 6/6'), findsNothing);
  });

  testWidgets('şəbəkə vauçeri: məbləğ 2–200 ₼, email ilə', (tester) async {
    final backend = _Backend();
    final api = backend.api()..on('GET businesses', (_, _) => {'items': <Object>[], 'total': 0});
    await pumpApp(tester, api, initialLocation: '/send');

    await tester.tap(find.text('Şəbəkə vauçeri'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('amount')), '250');
    await _next(tester);
    expect(find.textContaining('2 ₼ – 200 ₼'), findsWidgets);
    await tester.enterText(find.byKey(const Key('amount')), '25,5');
    await _next(tester);

    await tester.enterText(find.byKey(const Key('recipientName')), 'Murad');
    await tester.enterText(find.byKey(const Key('recipientEmail')), 'Murad@Example.az');
    await _next(tester);
    await _next(tester);
    await _next(tester);
    await _next(tester);
    await tester.tap(find.text('Ödənişə keç'));
    await tester.pumpAndSettle();

    expect(backend.giftBody, containsPair('scope', 'Network'));
    expect(backend.giftBody, containsPair('kind', 'Voucher'));
    expect(backend.giftBody, containsPair('amountQepik', 2550));
    expect(backend.giftBody, containsPair('recipientEmail', 'murad@example.az'));
    expect(backend.giftBody!.containsKey('businessId'), isFalse);
    expect(backend.giftBody, containsPair('expiryAction', 'RefundToPayer'));
  });

  testWidgets('ödəniş bağlananda eyni sorğu eyni Idempotency-Key ilə təkrarlanır', (tester) async {
    final backend = _Backend();
    await pumpApp(tester, backend.api(), initialLocation: '/send?businessId=b1');
    await tester.tap(find.byTooltip('Paxlava artır'));
    await _next(tester);
    await tester.enterText(find.byKey(const Key('recipientName')), 'Ana');
    await tester.tap(find.text('Linki özüm göndərəcəm'));
    await tester.pumpAndSettle();
    for (var i = 0; i < 4; i++) {
      await _next(tester);
    }
    await tester.tap(find.text('Ödənişə keç'));
    await tester.pumpAndSettle();
    final first = backend.idempotencyKey;

    await tester.tap(find.byTooltip('Bağla'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Ödəniş tamamlanmadı'), findsOneWidget);

    await tester.tap(find.text('Ödənişə keç'));
    await tester.pumpAndSettle();
    expect(backend.creates, 2);
    expect(backend.idempotencyKey, first);
  });

  test('planlı vaxt: keçmiş və 90 gündən sonrası qəbul olunmur', () {
    final now = DateTime.utc(2026, 11, 28, 12);
    final store = GiftFlowStore(clock: () => now)..deliverAt = now.subtract(const Duration(minutes: 1));
    expect(store.errorFor(3), 'Gələcək bir vaxt seç.');
    store.deliverAt = now.add(const Duration(days: 91));
    expect(store.errorFor(3), contains('90 gün'));
    store.deliverAt = now.add(const Duration(days: 3));
    expect(store.errorFor(3), isNull);
  });
}
