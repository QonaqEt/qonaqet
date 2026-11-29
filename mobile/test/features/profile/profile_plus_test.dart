import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:qonaqet/core/platform/device_location.dart';
import 'package:qonaqet/features/business/domain/entities/business.dart';

import '../../support/app_harness.dart';
import '../../support/fakes.dart';

Map<String, Object?> _coupon({String id = 'c1', String codeType = 'Unique', List<String> codes = const [], bool canReveal = true}) => {
  'id': id,
  'brandName': 'Kitab Evi',
  'title': '20% endirim',
  'description': 'Bütün kitablara',
  'codeType': codeType,
  'perUserLimit': 2,
  'validUntil': '2026-12-31T19:59:59Z',
  'myCodes': codes,
  'canReveal': canReveal,
};

void main() {
  group('QONAQET Plus', () {
    testWidgets('kupon kodu açılır, limitə çatanda düymə gizlənir', (tester) async {
      var revealed = 0;
      final api = FakeApi({
        'GET coupons': (_, _) => {
          'items': [_coupon()],
          'total': 1,
        },
        'POST coupons/c1/reveal': (_, _) {
          revealed++;
          return {'couponId': 'c1', 'code': 'KITAB-$revealed', 'revealedCount': revealed, 'perUserLimit': 2};
        },
      });
      await pumpApp(tester, api, initialLocation: '/plus');

      expect(find.text('20% endirim'), findsOneWidget);
      await tapText(tester, 'Kodu göstər');
      expect(find.text('KITAB-1'), findsOneWidget);
      await tapText(tester, 'Kodu göstər');
      expect(find.text('KITAB-2'), findsOneWidget);
      expect(find.text('Kodu göstər'), findsNothing);
    });

    testWidgets('kupon yoxdursa boş qeyd göstərilir', (tester) async {
      final api = FakeApi({
        'GET coupons': (_, _) => {'items': <Object>[], 'total': 0},
      });
      await pumpApp(tester, api, initialLocation: '/plus');
      expect(find.textContaining('kupon yoxdur'), findsOneWidget);
    });
  });

  group('Profil', () {
    FakeApi profileApi(List<Map<String, Object?>> patches) {
      var state = <String, Object?>{'optIn': true, 'nickname': null, 'displayName': 'Leyla M.'};
      return FakeApi({
        'PATCH me/leaderboard': (_, body) {
          final b = body;
          patches.add(b);
          state = {
            'optIn': b['optIn'] ?? state['optIn'],
            'nickname': b['removeNickname'] == true ? null : (b['nickname'] ?? state['nickname']),
            'displayName': b['nickname'] ?? 'Leyla M.',
          };
          return state;
        },
        'DELETE me': (_, _) => null,
      });
    }

    testWidgets('reytinq opt-out və ləqəb', (tester) async {
      final patches = <Map<String, Object?>>[];
      await pumpApp(tester, profileApi(patches), initialLocation: '/profile');

      expect(find.text('Lövhədə: Leyla M.'), findsOneWidget);
      await tester.tap(find.byType(Switch));
      await tester.pumpAndSettle();
      expect(patches.last, {'optIn': false});
      expect(find.textContaining('Lövhədə görünmürsən'), findsOneWidget);

      await tapText(tester, 'Ləqəb');
      await tester.enterText(find.byKey(const Key('nickname')), '  Nar  ');
      await tapText(tester, 'Saxla');
      expect(patches.last, {'nickname': 'Nar'});
      expect(find.text('Nar'), findsOneWidget);
    });

    testWidgets('hesabın silinməsi təsdiqdən sonra DELETE me çağırır və login-ə qaytarır', (tester) async {
      final api = profileApi([]);
      await pumpApp(tester, api, initialLocation: '/profile');

      await scrollTo(tester, find.text('Hesabı sil'));
      await tapText(tester, 'Hesabı sil');
      await tester.enterText(find.byKey(const Key('delete-reason')), 'artıq lazım deyil');
      await tester.tap(find.widgetWithText(FilledButton, 'Hesabı sil'));
      await tester.pumpAndSettle();

      expect(api.calls, contains('DELETE me?reason=art%C4%B1q+laz%C4%B1m+deyil'));
      expect(find.text('Xoş gəldin!'), findsOneWidget);
    });
  });

  group('Biznes müraciəti', () {
    Future<void> fill(WidgetTester tester) async {
      await tester.enterText(find.byKey(const Key('biz-name')), 'Çay Evi');
      await tester.enterText(find.byKey(const Key('biz-voen')), '1234567890');
      await tester.enterText(find.byKey(const Key('biz-address')), 'Nizami küç. 10');
      await tester.enterText(find.byKey(const Key('biz-phone')), '050 123 45 67');
      await tester.enterText(find.byKey(const Key('biz-iban')), 'AZ21 NABZ 0000 0000 1370 1000 1944');
    }

    testWidgets('dəqiq yer olmadan göndərilmir; düzgün form POST businesses/apply edir', (tester) async {
      final api = FakeApi({'POST businesses/apply': (_, _) => {'id': 'b1', 'status': 'Pending'}});
      await pumpApp(
        tester,
        api,
        initialLocation: '/business/apply',
        location: const FixedLocation(LocationFix(GeoPoint(40.4093, 49.8671), precise: true)),
      );

      await fill(tester);
      await scrollTo(tester, find.text('Müraciət et'));
      await tapText(tester, 'Müraciət et');
      expect(find.textContaining('Yerimi götür'), findsWidgets);
      expect(api.calls.where((c) => c.startsWith('POST businesses/apply')), isEmpty);

      await scrollTo(tester, find.text('Yerimi götür'), delta: -150);
      await tapText(tester, 'Yerimi götür');
      await scrollTo(tester, find.text('Müraciət et'));
      await tapText(tester, 'Müraciət et');

      expect(find.text('Müraciətin qəbul olundu'), findsOneWidget);
      final body = jsonDecode(api.requests.last.body) as Map<String, Object?>;
      expect(body['voen'], '1234567890');
      expect(body['phone'], '+994501234567');
      expect(body['iban'], 'AZ21NABZ00000000137010001944');
      expect(body['type'], 'Cafe');
      expect(body['latitude'], 40.4093);
      expect((body['workingHours']! as List).first, {'day': 'Sunday', 'opens': '09:00', 'closes': '22:00'});
      expect((body['workingHours']! as List), hasLength(7));
    });

    test('VÖEN, telefon və IBAN qaydaları', () {
      expect(BusinessApplicationRules.isVoen('123456789'), isFalse);
      expect(BusinessApplicationRules.isVoen('1234567890'), isTrue);
      expect(BusinessApplicationRules.normalizePhone('+994 50 123 45 67'), '+994501234567');
      expect(BusinessApplicationRules.normalizePhone('12345'), isNull);
      expect(BusinessApplicationRules.normalizeIban('AZ21NABZ00000000137010001945'), isNull);
      expect(BusinessApplicationRules.isTime('24:00'), isFalse);
      expect(BusinessApplicationRules.isTime('08:30'), isTrue);
    });
  });

  testWidgets('biznes səhifəsindən şikayət göndərilir', (tester) async {
    final api = FakeApi({'POST reports': (_, _) => {'id': 'r1', 'status': 'Open'}});
    await pumpApp(tester, api, initialLocation: '/report?targetType=business&targetId=b1&name=%C3%87ay+Evi');

    expect(find.text('Çay Evi'), findsOneWidget);
    await tapText(tester, 'Göndər');
    expect(find.text('Səbəbi seç və ya qısaca yaz.'), findsOneWidget);

    await tapText(tester, 'Kobud davranış');
    await tester.enterText(find.byKey(const Key('report-details')), 'Kassada');
    await tapText(tester, 'Göndər');

    final body = jsonDecode(api.requests.last.body) as Map<String, Object?>;
    expect(body, {'targetType': 'Business', 'targetId': 'b1', 'reason': 'Kobud davranış. Kassada'});
  });
}
