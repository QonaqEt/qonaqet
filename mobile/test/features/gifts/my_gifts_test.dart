import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:share_sheet/share_sheet.dart';

import '../../support/app_harness.dart';
import 'gift_sent_test.dart' show sentGift;

Map<String, Object?> publicGift({String kind = 'Voucher', int remaining = 750, bool claimed = false}) => {
  'theme': 'Birthday',
  'senderName': 'Leyla',
  'recipientName': 'Aysel',
  'message': 'Ad günün mübarək!',
  'kind': kind,
  'scope': 'Business',
  'items': kind == 'Items'
      ? [
          {'catalogItemId': 'i1', 'title': 'Latte', 'unitPriceQepik': 500, 'qty': 3, 'remainingQty': 2},
        ]
      : <Object>[],
  'amountQepik': 2000,
  'remainingQepik': remaining,
  'status': 'PartiallyRedeemed',
  'deliveredAt': '2026-11-20T10:00:00Z',
  'expiresAt': '2027-01-19T10:00:00Z',
  'isRedeemable': true,
  'isClaimedToAccount': claimed,
  'codes': {
    'qr': {
      'version': 1,
      'size': 21,
      'rows': [for (var y = 0; y < 21; y++) [for (var x = 0; x < 21; x++) (x + y).isEven ? '1' : '0'].join()],
    },
    'shortCode': 'K7QM2XRB',
  },
  'businesses': [
    {'id': 'b1', 'name': 'Çay Evi', 'slug': 'cay-evi', 'address': 'Nizami 10', 'latitude': 40.37, 'longitude': 49.83},
  ],
};

void main() {
  setUp(() {
    final messenger = TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
      ..setMockMethodCallHandler(ShareSheet.defaultChannel, (_) async => null);
    messenger.setMockMethodCallHandler(SystemChannels.platform, (_) async => null);
  });

  testWidgets('alınan və göndərilən hədiyyələr siyahısı', (tester) async {
    final api = FakeApi({
      'GET gifts/received': (_, _) => {
        'items': [
          {'id': 'g9', 'gift': publicGift()},
        ],
        'total': 1,
      },
      'GET gifts/sent': (_, _) => {
        'items': [sentGift()['sent']],
        'total': 1,
      },
    });
    await pumpApp(tester, api, initialLocation: '/gifts');

    expect(find.text('Leyla'), findsOneWidget);
    expect(find.text('Qalıq: 7,50 ₼'), findsOneWidget);

    await tester.tap(find.text('Göndərilənlər'));
    await tester.pumpAndSettle();
    expect(find.text('Aysel'), findsOneWidget);
  });

  testWidgets('alınan hədiyyə: qismən istifadə olunmuş vauçer qalığı, QR və qısa kod', (tester) async {
    final api = FakeApi({
      'GET gifts/g9': (_, _) => {
        'role': 'Recipient',
        'received': {'id': 'g9', 'gift': publicGift()},
      },
    });
    await pumpApp(tester, api, initialLocation: '/gifts/g9');

    expect(find.text('Leyla sənə hədiyyə göndərdi'), findsOneWidget);
    expect(find.text('Qalıq: 7,50 ₼ / 20 ₼'), findsOneWidget);
    expect(find.text('İstifadə olunub: 12,50 ₼'), findsOneWidget);
    expect(find.text('K7QM-2XRB'), findsOneWidget);
    expect(find.bySemanticsLabel('Hədiyyənin QR kodu'), findsOneWidget);
  });

  testWidgets('məhsul hədiyyəsində sətir üzrə qalıq', (tester) async {
    final api = FakeApi({
      'GET gifts/g9': (_, _) => {
        'role': 'Recipient',
        'received': {'id': 'g9', 'gift': publicGift(kind: 'Items')},
      },
    });
    await pumpApp(tester, api, initialLocation: '/gifts/g9');
    expect(find.text('3 × Latte'), findsOneWidget);
    expect(find.text('2 / 3 qalıb'), findsOneWidget);
  });

  testWidgets('göndərən: zaman xətti, təsdiqlə ləğv', (tester) async {
    var cancelled = false;
    final api = FakeApi({
      'GET gifts/g1': (_, _) => sentGift(),
      'POST gifts/g1/cancel': (_, _) {
        cancelled = true;
        return {...sentGift(status: 'Cancelled')['sent']! as Map<String, Object?>, 'canCancel': false, 'refundedQepik': 2000};
      },
    });
    await pumpApp(tester, api, initialLocation: '/gifts/g1');

    expect(find.text('Yaradıldı'), findsOneWidget);
    expect(find.textContaining('Çatdırılacaq:'), findsOneWidget);

    await tapText(tester, 'Hədiyyəni ləğv et');
    expect(find.text('Hədiyyə ləğv edilsin?'), findsOneWidget);
    await tester.tap(find.widgetWithText(FilledButton, 'Ləğv et'));
    await tester.pumpAndSettle();

    expect(cancelled, isTrue);
    expect(api.requests.last.headers['Idempotency-Key'], isNotNull);
    expect(find.text('Hədiyyəni ləğv et'), findsNothing);
    expect(find.text('Geri qaytarılıb: 20 ₼'), findsOneWidget);
  });

  testWidgets('göndərən linki yenidən verir', (tester) async {
    final api = FakeApi({
      'GET gifts/g1': (_, _) => sentGift(status: 'Delivered', canTakeLink: false),
      'POST gifts/g1/reissue-link': (_, _) => {'giftId': 'g1', 'shareUrl': 'https://qonaqet.az/g/NEW'},
    });
    await pumpApp(tester, api, initialLocation: '/gifts/g1');
    expect(find.text('Hədiyyəni ləğv et'), findsNothing);
    await tapText(tester, 'Linki yenidən ver');
    expect(find.text('https://qonaqet.az/g/NEW'), findsOneWidget);
  });

  testWidgets('/g/:token: link ilə açılır və hesaba əlavə edilir', (tester) async {
    final api = FakeApi({
      'GET public/gifts/TOK': (_, _) => publicGift(),
      'POST public/gifts/TOK/claim': (_, _) => {'id': 'g9', 'gift': publicGift(claimed: true)},
      'GET gifts/g9': (_, _) => {
        'role': 'Recipient',
        'received': {'id': 'g9', 'gift': publicGift(claimed: true)},
      },
    });
    await pumpApp(tester, api, initialLocation: '/g/TOK');

    expect(find.text('Leyla sənə hədiyyə göndərdi'), findsOneWidget);
    // Public sorğu token olmadan auth başlığı göndərmir.
    final open = api.requests.firstWhere((r) => r.url.path.endsWith('public/gifts/TOK'));
    expect(open.headers['Authorization'], isNull);

    await scrollTo(tester, find.text('Hesabıma əlavə et'));
    await tapText(tester, 'Hesabıma əlavə et');
    expect(api.calls, contains('POST public/gifts/TOK/claim'));
    expect(find.text('Hədiyyə hesabına əlavə olundu 🎉'), findsOneWidget);
    expect(api.calls.last, 'GET gifts/g9');
  });
}
