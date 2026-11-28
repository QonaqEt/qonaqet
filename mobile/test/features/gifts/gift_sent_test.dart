import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:share_sheet/share_sheet.dart';

import '../../support/app_harness.dart';

Map<String, Object?> sentGift({String status = 'Scheduled', String? email, bool canTakeLink = true}) => {
  'role': 'Sender',
  'sent': {
    'id': 'g1',
    'kind': 'Voucher',
    'scope': 'Network',
    'items': <Object>[],
    'amountQepik': 2000,
    'remainingQepik': 2000,
    'status': status,
    'theme': 'Love',
    'senderDisplay': 'Named',
    'recipientName': 'Aysel',
    'recipientEmail': email,
    'createdAt': '2026-11-28T10:00:00Z',
    'deliverAt': '2026-11-28T10:00:00Z',
    'expiresAt': '2027-01-27T10:00:00Z',
    'expiryAction': 'RefundToPayer',
    'refundedQepik': 0,
    'canCancel': status == 'Scheduled',
    'canTakeLink': canTakeLink,
    'canReissueLink': true,
  },
};

void main() {
  late List<MethodCall> shares;
  String? clipboard;

  setUp(() {
    shares = [];
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(ShareSheet.defaultChannel, (
      call,
    ) async {
      shares.add(call);
      return null;
    });
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, (
      call,
    ) async {
      if (call.method == 'Clipboard.setData') {
        clipboard = (call.arguments as Map)['text'] as String?;
      }
      return null;
    });
  });

  testWidgets('ödəniş təsdiqlənənə qədər gözləyir, linki bir dəfə alır, paylaşır və kopyalayır', (tester) async {
    final statuses = ['AwaitingPayment', 'Scheduled'];
    var reveals = 0;
    final api = FakeApi({
      'GET gifts/g1': (_, _) => sentGift(status: statuses.length > 1 ? statuses.removeAt(0) : statuses.first),
      'POST gifts/g1/share-link': (_, _) {
        reveals++;
        return {'giftId': 'g1', 'shareUrl': 'https://qonaqet.az/g/TOKEN123'};
      },
    });
    await pumpApp(tester, api, initialLocation: '/gifts/g1/sent');
    expect(find.text('Hədiyyən hazırdır! 🎉'), findsOneWidget);
    await tester.pump(const Duration(seconds: 2));
    await tester.pumpAndSettle();

    expect(find.text('https://qonaqet.az/g/TOKEN123'), findsOneWidget);
    expect(reveals, 1);

    await tapText(tester, 'Paylaş');
    expect(shares.single.method, 'share');
    expect((shares.single.arguments as Map)['text'], contains('https://qonaqet.az/g/TOKEN123'));

    await tapText(tester, 'Kopyala');
    expect(find.text('Link kopyalandı'), findsOneWidget);
    expect(clipboard, 'https://qonaqet.az/g/TOKEN123');
  });

  testWidgets('link artıq alınıbsa izah edir', (tester) async {
    final api = FakeApi({
      'GET gifts/g1': (_, _) => sentGift(email: 'aysel@example.az'),
      'POST gifts/g1/share-link': (_, _) =>
          FakeApi.problem('gift_link_already_revealed', 'Link artıq verilib', 409),
    });
    await pumpApp(tester, api, initialLocation: '/gifts/g1/sent');
    await tester.pumpAndSettle();
    expect(find.textContaining('email ilə xəbər alacaq'), findsOneWidget);
    expect(find.textContaining('Link artıq göstərilib'), findsOneWidget);
    expect(find.text('Paylaş'), findsNothing);
  });

  testWidgets('hərəkəti azaltma seçilibsə animasiya gözlətmir', (tester) async {
    final api = FakeApi({'GET gifts/g1': (_, _) => sentGift(canTakeLink: false)});
    tester.platformDispatcher.accessibilityFeaturesTestValue = const FakeAccessibilityFeatures(disableAnimations: true);
    addTearDown(tester.platformDispatcher.clearAccessibilityFeaturesTestValue);
    await pumpApp(tester, api, initialLocation: '/gifts/g1/sent');
    expect(tester.hasRunningAnimations, isFalse);
    expect(find.text('Hədiyyən hazırdır! 🎉'), findsOneWidget);
  });
}
