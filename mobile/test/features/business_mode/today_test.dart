import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../support/app_harness.dart';
import 'business_mode_fixtures.dart';

void main() {
  group('Bugünkü təhvillər', () {
    final items = [
      dayItem('Gift', '2 × Latte', value: 1000, byMe: true, at: '2026-11-29T09:00:00Z'),
      dayItem('NetworkVoucher', 'Şəbəkə vauçeri', value: 2000, at: '2026-11-29T08:30:00Z'),
      dayItem('Suspended', 'Kofe', at: '2026-11-29T08:00:00Z'),
      dayItem('BusinessDaily', 'Çay', byMe: true, at: '2026-11-29T07:45:00Z'),
      dayItem('BusinessDaily', 'Çay', at: '2026-11-29T07:00:00Z'),
    ];

    testWidgets('ana ekranda sürətli statistika: say və dəyər', (tester) async {
      final api = businessApi(routes: {'GET business/b1/redemptions': (_, _) => dayRedemptions(items: items)});
      await pumpApp(tester, api, initialLocation: '/biz');
      await scrollTo(tester, find.byKey(const Key('stats-count')));
      expect(tester.widget<Text>(find.byKey(const Key('stats-count'))).data, '5');
      expect(tester.widget<Text>(find.byKey(const Key('stats-value'))).data, '30 ₼');
    });

    testWidgets('siyahı mənbəyə görə qruplanır, şəxsi məlumat yoxdur', (tester) async {
      final api = businessApi(routes: {'GET business/b1/redemptions': (_, _) => dayRedemptions(items: items)});
      await pumpApp(tester, api, initialLocation: '/biz');
      await tapText(tester, 'Təhvillər');

      expect(find.text('Bugünkü təhvillər'), findsOneWidget);
      for (final label in ['Hədiyyələr', 'Şəbəkə vauçerləri', 'Askıda', 'Gündəlik təklif']) {
        expect(find.text(label), findsOneWidget, reason: label);
      }
      expect(find.text('Hovuzdan'), findsNothing);
      // Gündəlik təklif: 2 təhvil, pulsuz.
      expect(find.descendant(of: find.byKey(const Key('source-businessDaily')), matching: find.text('2')), findsOneWidget);
      expect(find.descendant(of: find.byKey(const Key('source-gift')), matching: find.text('1 · 10 ₼')), findsOneWidget);
      expect(find.text('13:00 · siz'), findsOneWidget);
      expect(find.text('2 × Latte'), findsOneWidget);
      expect(find.textContaining('@'), findsNothing);
    });

    testWidgets('təhvil yoxdursa boş qeyd', (tester) async {
      await pumpApp(tester, businessApi(), initialLocation: '/biz/today?businessId=b1');
      expect(find.text('Bu gün hələ təhvil yoxdur.'), findsOneWidget);
      expect(tester.widget<Text>(find.byKey(const Key('stats-count'))).data, '0');
    });

    testWidgets('geri alma yazısı mənfi göstərilir', (tester) async {
      final api = businessApi(
        routes: {
          'GET business/b1/redemptions': (_, _) => dayRedemptions(
            items: [
              dayItem('Gift', 'Vauçer', value: -500, reversal: true, at: '2026-11-29T09:10:00Z'),
              dayItem('Gift', 'Vauçer', value: 500, at: '2026-11-29T09:00:00Z'),
            ],
          ),
        },
      );
      await pumpApp(tester, api, initialLocation: '/biz/today?businessId=b1');
      expect(find.text('Geri alındı: Vauçer'), findsOneWidget);
      expect(find.text('−5 ₼'), findsOneWidget);
      expect(tester.widget<Text>(find.byKey(const Key('stats-count'))).data, '0');
    });
  });
}
