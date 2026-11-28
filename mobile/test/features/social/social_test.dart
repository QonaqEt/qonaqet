import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:qonaqet/features/social/presentation/widgets/reservation_countdown.dart';

import '../../support/app_harness.dart';

Map<String, Object?> _category(String id, {bool pool = true}) => {
  'id': id,
  'code': id,
  'name': id == 'student' ? 'Tələbələr' : 'Hamı',
  'color': '#16B89B',
  'sortOrder': 1,
  'isActive': true,
  'isOpen': id != 'student',
  'privacyLevel': 'Public',
  'verification': {'requiresFin': false, 'minFiles': 0, 'maxFiles': 0},
  'limits': {'perDay': 1, 'perMonth': 10, 'poolAccess': pool, 'poolSpendPerDayQepik': 500},
};

Map<String, Object?> _qr() => {
  'version': 1,
  'size': 21,
  'rows': [for (var y = 0; y < 21; y++) [for (var x = 0; x < 21; x++) (x * y).isEven ? '1' : '0'].join()],
};

Map<String, Object?> claim({String status = 'Reserved', DateTime? expiresAt}) => {
  'id': 'c1',
  'businessId': 'b1',
  'businessName': 'Çay Evi',
  'title': 'Armudu çay',
  'status': status,
  'donorDisplayText': 'Leyla sizə ısmarladı 💚',
  'createdAt': '2026-11-28T10:00:00Z',
  'expiresAt': (expiresAt ?? DateTime.now().toUtc().add(const Duration(minutes: 30))).toIso8601String(),
  'codes': status == 'Reserved' ? {'qrPayload': 'x', 'qr': _qr(), 'shortCode': 'AB12-CD34'} : null,
};

void main() {
  testWidgets('hovuza ısmarla: anonim/adlı seçimi, geri qaytarılmır xəbərdarlığı, ödəniş', (tester) async {
    Map<String, Object?>? body;
    String? key;
    final statuses = ['Pending', 'Paid'];
    final api = FakeApi({
      'GET categories': (_, _) => [_category('everyone', pool: false), _category('student')],
      'POST donations/pool': (r, b) {
        body = b;
        key = r.headers['Idempotency-Key'];
        return FakeApi.json({
          'donationId': 'd1',
          'paymentId': 'p1',
          'paymentUrl': 'https://pay.test/o/9',
          'amountQepik': 1000,
          'refundable': false,
          'notice': 'İanə ödənişdən sonra geri qaytarılmır.',
        }, 201);
      },
      'GET payments/p1': (_, _) => {
        'id': 'p1',
        'status': statuses.length > 1 ? statuses.removeAt(0) : statuses.first,
        'purpose': 'Pool',
        'referenceId': 'd1',
        'amountQepik': 1000,
        'refundedQepik': 0,
        'createdAt': '2026-11-28T12:00:00Z',
      },
    });
    await pumpApp(tester, api, initialLocation: '/social/treat?category=student');

    // Hovuzu olmayan kateqoriya hovuz ianəsində göstərilmir; slug ilə ön seçim.
    expect(find.text('Hamı'), findsNothing);
    expect(tester.widget<ChoiceChip>(find.widgetWithText(ChoiceChip, 'Tələbələr')).selected, isTrue);
    expect(find.byKey(const Key('non-refundable')), findsOneWidget);
    expect(find.textContaining('Bir xeyirxah insan'), findsOneWidget);

    await tester.tap(find.widgetWithText(ChoiceChip, '10 ₼'));
    await tester.tap(find.text('Adımla'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('donorName')), 'Leyla');
    await tester.pumpAndSettle();
    await tapText(tester, 'Ödə · 10 ₼');

    expect(body, {'categoryId': 'student', 'amountQepik': 1000, 'donorDisplay': 'Named', 'donorName': 'Leyla'});
    expect(key, isNotEmpty);
    expect(find.text('web: https://pay.test/o/9'), findsOneWidget);
    await tester.pump(const Duration(seconds: 3));
    await tester.pumpAndSettle();
    await tester.pump(const Duration(seconds: 3));
    await tester.pumpAndSettle();
    expect(find.text('Təşəkkür edirik!'), findsOneWidget);
  });

  testWidgets('biznesdə məhsul ısmarla (remote): say və kateqoriya, anonim', (tester) async {
    Map<String, Object?>? body;
    final api = FakeApi({
      'GET categories': (_, _) => [_category('everyone', pool: false), _category('student')],
      'GET businesses/*': (_, _) => {
        'business': {
          'id': 'b1',
          'name': 'Çay Evi',
          'slug': 'cay-evi',
          'type': 'Cafe',
          'address': 'Nizami 10',
          'latitude': 40.37,
          'longitude': 49.83,
          'acceptsPool': true,
          'acceptsNetworkVouchers': true,
          'workingHours': <Object>[],
        },
        'catalog': [
          {'id': 'i1', 'businessId': 'b1', 'title': 'Armudu çay', 'priceQepik': 150, 'isActive': true, 'isGiftable': true},
          {'id': 'i2', 'businessId': 'b1', 'title': 'Paxlava', 'priceQepik': 300, 'isActive': true, 'isGiftable': true},
        ],
      },
      'POST donations/remote': (_, b) {
        body = b;
        return FakeApi.problem('payment_unavailable', 'Ödəniş hazırda mümkün deyil');
      },
    });
    await pumpApp(tester, api, initialLocation: '/social/treat?businessId=b1');

    expect(find.text('Hamı'), findsOneWidget, reason: 'remote: bütün kateqoriyalar');
    await tester.tap(find.widgetWithText(ChoiceChip, 'Hamı'));
    await tester.tap(find.text('Paxlava'));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Artır'));
    await tester.tap(find.byTooltip('Artır'));
    await tester.pumpAndSettle();
    await tapText(tester, 'Ödə · 9 ₼');

    expect(body, {'businessId': 'b1', 'catalogItemId': 'i2', 'categoryId': 'everyone', 'quantity': 3, 'donorDisplay': 'Anonymous'});
    expect(find.text('Ödəniş hazırda mümkün deyil'), findsOneWidget);
  });

  testWidgets('təklifi götür → QR, qısa kod və 30 dəqiqəlik geri sayım', (tester) async {
    final expiresAt = DateTime.now().toUtc().add(const Duration(minutes: 30));
    final api = FakeApi({
      'GET offers': (_, _) => [
        {
          'id': 'o1',
          'businessId': 'b1',
          'businessName': 'Çay Evi',
          'type': 'BusinessDaily',
          'title': 'Armudu çay',
          'categoryId': 'everyone',
          'donorText': 'Çay Evi ısmarlayır',
          'available': 4,
        },
      ],
      'POST offers/o1/claim': (_, _) => FakeApi.json(claim(expiresAt: expiresAt), 201),
      'GET me/claims/c1': (_, _) => claim(expiresAt: expiresAt),
    });
    await pumpApp(tester, api, initialLocation: '/social/offers');
    await tester.tap(find.text('Götür'));
    await tester.pumpAndSettle();

    expect(find.text('Leyla sizə ısmarladı 💚'), findsOneWidget);
    expect(find.text('AB12-CD34'), findsOneWidget);
    expect(find.bySemanticsLabel('Claim QR kodu'), findsOneWidget);
    final first = tester.widget<Text>(find.byKey(const Key('countdown'))).data!;
    expect(first, anyOf('30:00', '29:59', '29:58'));
  });

  testWidgets('geri sayım hər saniyə azalır və bitəndə bir dəfə xəbər verir', (tester) async {
    var now = DateTime.utc(2026, 11, 28, 10);
    var expired = 0;
    await tester.pumpWidget(
      MaterialApp(
        home: ReservationCountdown(
          expiresAt: DateTime.utc(2026, 11, 28, 10, 0, 2),
          now: () => now,
          onExpired: () => expired++,
        ),
      ),
    );
    expect(find.text('0:02'), findsOneWidget);
    now = now.add(const Duration(seconds: 1));
    await tester.pump(const Duration(seconds: 1));
    expect(find.text('0:01'), findsOneWidget);
    now = now.add(const Duration(seconds: 2));
    await tester.pump(const Duration(seconds: 1));
    await tester.pump(const Duration(seconds: 1));
    expect(find.text('Rezervin vaxtı bitdi'), findsOneWidget);
    expect(expired, 1);
  });

  testWidgets('Aldıqlarım siyahısı və İsmarladıqlarım yalnız aqreqat göstərir', (tester) async {
    final api = FakeApi({
      'GET me/claims': (_, _) => [claim(), claim(status: 'Redeemed')..['id'] = 'c2'],
      'GET me/donations': (_, _) => [
        {
          'offerId': 'o9',
          'businessId': 'b1',
          'businessName': 'Çay Evi',
          'type': 'Remote',
          'title': 'Paxlava',
          'totalQuantity': 5,
          'remaining': 2,
          'redeemed': 3,
          'createdAt': '2026-11-20T10:00:00Z',
        },
      ],
      'GET me/donations/pools': (_, _) => [
        {
          'id': 'pd1',
          'poolId': 'pool1',
          'campaignId': null,
          'amountQepik': 2000,
          'usedQepik': 450,
          'status': 'Confirmed',
          'donorDisplay': 'Named',
          'createdAt': '2026-11-21T10:00:00Z',
        },
      ],
    });
    await pumpApp(tester, api, initialLocation: '/social/claims');
    expect(find.text('Rezerv olunub'), findsOneWidget);
    expect(find.text('Təhvil alınıb'), findsOneWidget);

    await tester.tap(find.text('İsmarladıqlarım'));
    await tester.pumpAndSettle();
    expect(find.text('3 nəfər qonaq olunub'), findsOneWidget);
    expect(find.text('3 verildi · 2 qalıb'), findsOneWidget);
    expect(find.text('İstifadə: 4,50 ₼'), findsOneWidget);
    // Alıcı haqqında heç bir məlumat (ad, email, kateqoriya) gəlmir və göstərilmir.
    final shown = [for (final t in tester.widgetList<Text>(find.byType(Text))) t.data ?? ''].join(' ');
    expect(shown.contains('@'), isFalse);
    expect(jsonEncode(api.calls), isNot(contains('recipient')));
  });
}
