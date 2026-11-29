import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../support/app_harness.dart';
import 'business_mode_fixtures.dart';

Map<String, Object?> _category(String id, String name, {String privacy = 'Public', int sortOrder = 1}) => {
  'id': id,
  'code': id,
  'name': name,
  'description': null,
  'color': '#16B89B',
  'sortOrder': sortOrder,
  'isActive': true,
  'isOpen': privacy == 'Public' && id == 'cat-e',
  'privacyLevel': privacy,
  'verification': {'requiresFin': false, 'minFiles': 0, 'maxFiles': 0},
  'limits': {'perDay': 1, 'perMonth': 15, 'poolAccess': false, 'poolSpendPerDayQepik': 0},
};

Map<String, Object?> _offer({String id = 'o1', String title = 'Kofe', int total = 3, int remaining = 2, String label = 'Hamı', String display = 'Anonymous', String? donorName}) => {
  'id': id,
  'businessId': 'b1',
  'type': 'Suspended',
  'title': title,
  'categoryId': 'cat-x',
  'categoryLabel': label,
  'catalogItemId': null,
  'donorDisplay': display,
  'donorName': donorName,
  'isActive': true,
  'dailyQuota': 0,
  'availableToday': remaining,
  'totalQuantity': total,
  'remaining': remaining,
  'createdAt': '2026-11-29T08:00:00Z',
};

FakeApi _api({List<Map<String, Object?>>? offers, Handler? post}) => businessApi(
  routes: {
    'GET categories': (_, _) => [
      _category('cat-e', 'Hamı'),
      _category('cat-s', 'Tələbələr', sortOrder: 2),
      _category('cat-v', 'Qazi və şəhid ailələri', privacy: 'Sensitive', sortOrder: 3),
    ],
    'GET business/b1/catalog': (_, _) => [
      {'id': 'latte', 'businessId': 'b1', 'title': 'Latte', 'priceQepik': 500, 'isActive': true, 'isGiftable': true, 'group': 'İsti içkilər'},
      {'id': 'old', 'businessId': 'b1', 'title': 'Köhnə', 'priceQepik': 500, 'isActive': false, 'isGiftable': false},
    ],
    'GET business/b1/offers': (_, _) => offers ?? [
      _offer(label: 'Qonaq'),
      {..._offer(id: 'd1', title: 'Çay'), 'type': 'BusinessDaily'},
    ],
    'POST business/b1/offers/suspended': post ?? (_, body) => _offer(id: 'o2', title: body['title']! as String, total: body['quantity']! as int),
  },
);

void main() {
  group('Askıda girişi', () {
    testWidgets('həssas kateqoriya göstərilmir; mövcud askıda neytral etiketlə', (tester) async {
      await pumpApp(tester, _api(), initialLocation: '/biz/suspended?businessId=b1');

      expect(find.text('Kofe'), findsOneWidget);
      expect(find.textContaining('Qonaq · Anonim'), findsOneWidget);
      expect(find.text('2/3'), findsOneWidget);
      expect(find.text('Çay'), findsNothing);

      await tester.tap(find.byKey(const Key('suspended-category')));
      await tester.pumpAndSettle();
      expect(find.text('Tələbələr'), findsWidgets);
      expect(find.text('Qazi və şəhid ailələri'), findsNothing);
    });

    testWidgets('kataloqdan məhsul, say, kateqoriya və adlı donor ilə əlavə edir', (tester) async {
      Map<String, Object?>? sent;
      final api = _api(
        post: (_, body) {
          sent = body;
          return _offer(id: 'o2', title: 'Latte', total: 3, remaining: 3, display: 'Named', donorName: 'Leyla');
        },
      );
      await pumpApp(tester, api, initialLocation: '/biz/suspended?businessId=b1');

      await tester.tap(find.byKey(const Key('suspended-item')));
      await tester.pumpAndSettle();
      expect(find.text('Köhnə'), findsNothing);
      await tester.tap(find.text('Latte').last);
      await tester.pumpAndSettle();
      expect(tester.widget<TextField>(find.byKey(const Key('suspended-title'))).controller!.text, 'Latte');

      await tester.tap(find.byTooltip('Artır'));
      await tester.tap(find.byTooltip('Artır'));
      await tester.pumpAndSettle();
      expect(tester.widget<Text>(find.byKey(const Key('suspended-qty'))).data, '3');

      await tester.tap(find.byKey(const Key('suspended-category')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Tələbələr').last);
      await tester.pumpAndSettle();

      await tapText(tester, 'Adlı');
      await tester.ensureVisible(find.byKey(const Key('suspended-submit')));
      await tester.tap(find.byKey(const Key('suspended-submit')));
      await tester.pumpAndSettle();
      expect(find.text('Adlı göstərmək üçün donorun adını yazın.'), findsOneWidget);
      expect(sent, isNull);

      await tester.enterText(find.byKey(const Key('suspended-donor-name')), 'Leyla');
      await tester.enterText(find.byKey(const Key('suspended-donor-email')), 'Leyla@Example.az');
      await tester.ensureVisible(find.byKey(const Key('suspended-submit')));
      await tester.tap(find.byKey(const Key('suspended-submit')));
      await tester.pumpAndSettle();

      expect(sent, {
        'categoryId': 'cat-s',
        'title': 'Latte',
        'catalogItemId': 'latte',
        'quantity': 3,
        'donorDisplay': 'Named',
        'donorName': 'Leyla',
        'donorEmail': 'leyla@example.az',
      });
      expect(find.text('Askıda əlavə olundu: 3 × Latte'), findsOneWidget);
      // Siyahı yenidən yükləndi.
      expect(api.calls.where((c) => c == 'GET business/b1/offers').length, 2);
    });

    testWidgets('anonim, kataloqsuz əlavə və tanınmayan donor email-i', (tester) async {
      Map<String, Object?>? sent;
      final api = _api(
        post: (_, body) {
          sent = body;
          return body['donorEmail'] == null
              ? _offer(id: 'o3', title: 'Simit', total: 1, remaining: 1)
              : FakeApi.problem('donor_not_found', 'Bu email ilə QONAQET hesabı yoxdur.', 404);
        },
      );
      await pumpApp(tester, api, initialLocation: '/biz/suspended?businessId=b1');

      await tester.enterText(find.byKey(const Key('suspended-title')), 'Simit');
      await tester.enterText(find.byKey(const Key('suspended-donor-email')), 'yox@example.az');
      await tester.ensureVisible(find.byKey(const Key('suspended-submit')));
      await tester.tap(find.byKey(const Key('suspended-submit')));
      await tester.pumpAndSettle();
      expect(find.text('Bu email ilə QONAQET hesabı yoxdur.'), findsOneWidget);

      await tester.enterText(find.byKey(const Key('suspended-donor-email')), '');
      await tester.ensureVisible(find.byKey(const Key('suspended-submit')));
      await tester.tap(find.byKey(const Key('suspended-submit')));
      await tester.pumpAndSettle();
      expect(sent!['donorDisplay'], 'Anonymous');
      expect(sent!['donorName'], isNull);
      expect(sent!['catalogItemId'], isNull);
      expect(sent!['categoryId'], 'cat-e');
    });

    testWidgets('ana ekrandan askıda səhifəsi açılır', (tester) async {
      await pumpApp(tester, _api(), initialLocation: '/biz');
      await tapText(tester, 'Askıda əlavə et');
      expect(find.text('Askıdakılar'), findsOneWidget);
    });
  });
}
