import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../support/app_harness.dart';

void main() {
  testWidgets('lövhə keçidləri, "Sizin yeriniz", səviyyə tərəqqisi və nişanlar', (tester) async {
    final api = FakeApi({
      'GET me/score': (_, _) => {
        'level': {'name': 'Qonaqpərvər', 'minPoints': 50},
        'nextLevel': {'name': 'Süfrə sahibi', 'minPoints': 200},
        'pointsToNextLevel': 80,
        'points': {'week': 6, 'month': 20, 'allTime': 120},
        'badges': [
          {'badge': 'MonthTop10', 'periodKey': '2026-10', 'rank': 4, 'awardedAt': '2026-11-01T00:00:00Z'},
        ],
        'history': <Object>[],
      },
      'GET leaderboard': (r, _) {
        final subject = r.url.queryParameters['subjectType'];
        final period = r.url.queryParameters['periodType'];
        return {
          'subjectType': subject,
          'periodType': period,
          'periodKey': 'k',
          'items': [
            {'rank': 1, 'displayName': '$subject-$period', 'points': 40, 'slug': subject == 'Business' ? 'cay-evi' : null},
          ],
          'me': subject == 'User' ? {'rank': 12, 'points': 20} : null,
        };
      },
    });
    await pumpApp(tester, api, initialLocation: '/reytinq');

    expect(find.text('Qonaqpərvər'), findsOneWidget);
    expect(find.text('Süfrə sahibi səviyyəsinə 80 xal qalıb'), findsOneWidget);
    final bar = tester.widget<LinearProgressIndicator>(find.byType(LinearProgressIndicator));
    expect(bar.value, closeTo((120 - 50) / 150, 0.001));
    expect(find.textContaining('Ayın top 10-u'), findsOneWidget);

    expect(find.text('Sizin yeriniz: #12'), findsOneWidget);
    expect(find.text('User-Month'), findsOneWidget);

    await tester.tap(find.text('Bizneslər'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Həftə'));
    await tester.pumpAndSettle();
    expect(find.text('Business-Week'), findsOneWidget);
    expect(find.byKey(const Key('my-rank')), findsNothing);

    await tester.tap(find.text('Şirkətlər'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Bütün zamanlar'));
    await tester.pumpAndSettle();
    expect(find.text('Corporate-AllTime'), findsOneWidget);
  });
}
