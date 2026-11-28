import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../support/app_harness.dart';

FakeApi _api() => FakeApi({
  'GET campaigns/active': (_, _) => [
    {
      'id': 'c1',
      'title': 'Novruz süfrəsi',
      'slug': 'novruz',
      'description': 'Bayram süfrəsini birlikdə quraq',
      'categoryId': 'cat-everyone',
      'endsAt': '2027-03-25T20:00:00Z',
      'goalQepik': 500000,
      'raisedQepik': 125000,
      'progressPercent': 25,
    },
  ],
  'GET businesses': (_, _) => {
    'items': [
      {
        'id': 'b1',
        'name': 'Çay Evi',
        'slug': 'cay-evi',
        'type': 'Cafe',
        'address': 'Nizami küç. 10',
        'latitude': 40.37,
        'longitude': 49.83,
        'acceptsPool': true,
        'acceptsNetworkVouchers': true,
        'voucherMinQepik': 500,
        'voucherMaxQepik': 10000,
        'distanceMeters': 350.0,
        'workingHours': <Object>[],
      },
    ],
    'total': 1,
  },
  'GET offers': (_, _) => [
    {
      'id': 'o1',
      'businessId': 'b1',
      'businessName': 'Çay Evi',
      'type': 'Suspended',
      'title': 'Askıda çay',
      'categoryId': 'cat-everyone',
      'donorText': 'Bir xeyirxah insan',
      'available': 4,
    },
  ],
  'GET leaderboard': (_, _) => {
    'subjectType': 'User',
    'periodType': 'Month',
    'periodKey': '2026-11',
    'items': [
      {'rank': 1, 'displayName': 'Leyla M.', 'points': 42},
      {'rank': 2, 'displayName': 'Murad', 'points': 30},
      {'rank': 3, 'displayName': 'Aysel K.', 'points': 12},
      {'rank': 4, 'displayName': 'Kənan', 'points': 5},
    ],
    'me': null,
  },
});

void main() {
  testWidgets('ana səhifə: sürətli əməliyyatlar, kampaniya, yaxın bizneslər, təkliflər, top-3', (tester) async {
    final api = _api();
    await pumpApp(tester, api);

    expect(find.text('Salam, Leyla!'), findsOneWidget);
    for (final label in ['Dostuna kofe', 'Ailənə yemək', 'Sevdiyinə sürpriz', 'Tələbəyə ısmarla']) {
      expect(find.text(label), findsOneWidget);
    }
    expect(find.text('Novruz süfrəsi'), findsOneWidget);

    expect(find.textContaining('1 250 ₼ / 5 000 ₼'), findsOneWidget);
    expect(find.text('Çay Evi'), findsOneWidget);
    expect(find.text('350 m'), findsOneWidget);
    // Yerləşmə icazəsi yoxdur → Bakı mərkəzi ilə axtarılır.
    expect(api.calls.where((c) => c.startsWith('GET businesses?')).single, contains('lat=40.37'));

    expect(find.text('Askıda çay'), findsOneWidget);
    expect(find.text('Leyla M.'), findsOneWidget);
    expect(find.text('Kənan'), findsNothing, reason: 'yalnız top-3');
  });

  testWidgets('5 alt tab; "Hədiyyə et" axını açır, tablar keçir', (tester) async {
    await pumpApp(tester, _api());
    for (final label in ['Ana səhifə', 'Kəşf et', 'Hədiyyə et', 'Hədiyyələrim', 'Profil']) {
      expect(find.descendant(of: find.byType(NavigationBar), matching: find.text(label)), findsOneWidget);
    }

    await tester.tap(find.descendant(of: find.byType(NavigationBar), matching: find.text('Hədiyyə et')));
    await tester.pumpAndSettle();
    expect(find.byType(NavigationBar), findsNothing, reason: 'axın tam ekrandır');
  });

  testWidgets('bölmə xətası digərlərini gizlətmir və yenidən cəhd edilir', (tester) async {
    final api = _api()..on('GET campaigns/active', (_, _) => FakeApi.problem('server_error', 'Serverdə problem', 500));
    await pumpApp(tester, api);
    expect(find.text('Serverdə problem'), findsOneWidget);
    await scrollTo(tester, find.text('350 m'));

    api.on('GET campaigns/active', (_, _) => <Object>[]);
    await scrollTo(tester, find.text('Yenidən cəhd et'), delta: -150);
    await tapText(tester, 'Yenidən cəhd et');
    expect(find.text('Hazırda aktiv kampaniya yoxdur.'), findsOneWidget);
  });
}
