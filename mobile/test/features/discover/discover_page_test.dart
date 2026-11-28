import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:qonaqet/core/platform/device_location.dart';

import '../../support/app_harness.dart';
import '../../support/fakes.dart';

Map<String, Object?> _business(String id, String name, String type, {bool pool = false, bool network = false}) => {
  'id': id,
  'name': name,
  'slug': id,
  'type': type,
  'address': 'Bakı',
  'latitude': 40.4,
  'longitude': 49.8,
  'acceptsPool': pool,
  'acceptsNetworkVouchers': network,
  'voucherMinQepik': 500,
  'voucherMaxQepik': 10000,
  'distanceMeters': 1200.0,
};

FakeApi _api() => FakeApi({
  'GET categories': (_, _) => [
    {
      'id': 'cat-student',
      'code': 'student',
      'name': 'Tələbələr',
      'color': '#16B89B',
      'sortOrder': 2,
      'isActive': true,
      'isOpen': false,
      'privacyLevel': 'Public',
      'verification': {'requiresFin': true, 'minFiles': 1, 'maxFiles': 3},
      'limits': {'perDay': 2, 'perMonth': 40, 'poolAccess': true, 'poolSpendPerDayQepik': 500},
    },
  ],
  'GET businesses': (r, _) => {
    'items': [
      if (r.url.queryParameters['type'] == null || r.url.queryParameters['type'] == 'Cafe')
        _business('b1', 'Çay Evi', 'Cafe', network: true),
      if (r.url.queryParameters['type'] == null) _business('b2', 'Kitab Dünyası', 'Bookstore', pool: true),
    ],
    'total': 2,
  },
  'GET offers': (r, _) => [
    if (r.url.queryParameters['categoryId'] == 'cat-student')
      {
        'id': 'o1',
        'businessId': 'b2',
        'businessName': 'Kitab Dünyası',
        'type': 'BusinessDaily',
        'title': 'Dəftər',
        'categoryId': 'cat-student',
        'donorText': 'Kitab Dünyası',
        'available': 3,
      },
  ],
});

void main() {
  testWidgets('icazə yoxdursa Bakı mərkəzi ilə siyahı və bunu deyən qeyd', (tester) async {
    final api = _api();
    await pumpApp(tester, api, initialLocation: '/discover');

    expect(find.text('Çay Evi'), findsOneWidget);
    expect(find.text('Kitab Dünyası'), findsOneWidget);
    expect(find.textContaining('Bakı mərkəzinə görə'), findsOneWidget);
    expect(api.calls.last, allOf(contains('lat=40.37'), contains('lng=49.835'), contains('radiusKm=20')));
  });

  testWidgets('icazə varsa həqiqi yerləşmə, qeyd yoxdur', (tester) async {
    final api = _api();
    await pumpApp(
      tester,
      api,
      initialLocation: '/discover',
      location: const FixedLocation(LocationFix(GeoPoint(40.41, 49.87), precise: true)),
    );
    expect(find.textContaining('Bakı mərkəzinə görə'), findsNothing);
    expect(api.calls.last, contains('lat=40.41'));
  });

  testWidgets('filtrlər: şəbəkə vauçeri, tip, kateqoriya təklifləri', (tester) async {
    final api = _api();
    await pumpApp(tester, api, initialLocation: '/discover');

    await tester.tap(find.text('Şəbəkə vauçeri'));
    await tester.pumpAndSettle();
    expect(api.calls.last, contains('acceptsNetworkVouchers=true'));
    await tester.tap(find.text('Şəbəkə vauçeri'));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Bütün tiplər'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Kafe').last);
    await tester.pumpAndSettle();
    expect(api.calls.last, contains('type=Cafe'));
    expect(find.text('Kitab Dünyası'), findsNothing);

    await tester.tap(find.text('Kafe').first);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Bütün tiplər').last);
    await tester.pumpAndSettle();

    await tapText(tester, 'Tələbələr');
    expect(api.calls, contains('GET offers?categoryId=cat-student'));
    expect(find.text('Kitab Dünyası'), findsOneWidget);
    expect(find.text('Çay Evi'), findsNothing, reason: 'bu kateqoriyaya təklifi yoxdur');
  });

  testWidgets('siyahı ↔ xəritə keçidi, pin biznes səhifəsini açır', (tester) async {
    await pumpApp(tester, _api(), initialLocation: '/discover');
    await tester.tap(find.byTooltip('Xəritə'));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('fake-map')), findsOneWidget);
    expect(find.text('Xəritə 40.37,49.835'), findsOneWidget);

    await tester.tap(find.text('📍 Çay Evi'));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('fake-map')), findsNothing);

    await tester.pageBack();
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Siyahı'));
    await tester.pumpAndSettle();
    expect(find.text('Çay Evi'), findsOneWidget);
  });
}
