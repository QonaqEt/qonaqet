import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../support/app_harness.dart';

Map<String, Object?> _page({bool acceptsPool = true}) => {
  'business': {
    'id': 'b1',
    'name': 'Çay Evi',
    'slug': 'cay-evi',
    'type': 'Cafe',
    'address': 'Nizami küç. 10',
    'latitude': 40.37,
    'longitude': 49.83,
    'phone': '+994501234567',
    'acceptsPool': acceptsPool,
    'acceptsNetworkVouchers': true,
    'voucherMinQepik': 500,
    'voucherMaxQepik': 10000,
    'workingHours': [
      {'day': 'Monday', 'opens': '09:00', 'closes': '22:00'},
    ],
  },
  'catalog': [
    {'id': 'i1', 'businessId': 'b1', 'title': 'Armudu çay', 'priceQepik': 150, 'group': 'İsti içkilər', 'isActive': true, 'isGiftable': true},
    {'id': 'i2', 'businessId': 'b1', 'title': 'Paxlava', 'priceQepik': 300, 'group': 'Şirniyyat', 'isActive': true, 'isGiftable': true},
    {'id': 'i3', 'businessId': 'b1', 'title': 'Kofe', 'priceQepik': 450, 'group': 'İsti içkilər', 'isActive': true, 'isGiftable': false},
  ],
};

Map<String, Object?> _category(String id, {required bool open, required bool pool}) => {
  'id': id,
  'code': id,
  'name': id,
  'color': '#16B89B',
  'sortOrder': 1,
  'isActive': true,
  'isOpen': open,
  'privacyLevel': 'Public',
  'verification': {'requiresFin': false, 'minFiles': 0, 'maxFiles': 0},
  'limits': {'perDay': 1, 'perMonth': 10, 'poolAccess': pool, 'poolSpendPerDayQepik': 500},
};

FakeApi _api({String topSlug = 'cay-evi', bool verifiedStudent = true}) => FakeApi({
  'GET businesses/*': (_, _) => _page(),
  'GET leaderboard': (_, _) => {
    'periodKey': '2026-11',
    'items': [
      {'rank': 1, 'displayName': 'X', 'points': 10, 'slug': topSlug},
    ],
  },
  'GET categories': (_, _) => [_category('everyone', open: true, pool: false), _category('student', open: false, pool: true)],
  'GET verification/me': (_, _) => {
    'verified': [
      if (verifiedStudent) {'categoryId': 'student', 'isValid': true, 'verifiedAt': '2026-10-01T00:00:00Z'},
    ],
    'requests': <Object>[],
  },
  'POST pool-claims': (_, body) => {
    'id': 'cl1',
    'businessId': body['businessId'],
    'businessName': 'Çay Evi',
    'title': 'Armudu çay',
    'status': 'Reserved',
    'donorDisplayText': 'Bir xeyirxah insan sizə ısmarladı 💚',
    'createdAt': '2026-11-28T10:00:00Z',
    'expiresAt': '2026-11-28T10:30:00Z',
  },
});

void main() {
  testWidgets('kataloq qruplarla, düymələr və ayın ən qonaqpərvəri nişanı', (tester) async {
    await pumpApp(tester, _api(), initialLocation: '/businesses/cay-evi');

    expect(find.text('Çay Evi'), findsOneWidget);
    expect(find.text('Bu ayın ən qonaqpərvər biznesi'), findsOneWidget);
    expect(find.text('Hədiyyə et'), findsOneWidget);
    expect(find.text('İsmarla'), findsOneWidget);
    expect(find.text('Hovuzdan al'), findsOneWidget);

    await scrollTo(tester, find.text('Paxlava'));
    final hot = tester.getTopLeft(find.text('İsti içkilər')).dy;
    final sweets = tester.getTopLeft(find.text('Şirniyyat')).dy;
    expect(tester.getTopLeft(find.text('Kofe')).dy, inExclusiveRange(hot, sweets), reason: 'eyni qrup bir yerdə');
    expect(find.text('1,50 ₼'), findsOneWidget);
  });

  testWidgets('nişan yalnız #1 bu biznes olanda; hovuz yalnız uyğun kateqoriya ilə', (tester) async {
    await pumpApp(tester, _api(topSlug: 'basqa', verifiedStudent: false), initialLocation: '/businesses/cay-evi');
    expect(find.text('Bu ayın ən qonaqpərvər biznesi'), findsNothing);
    expect(find.text('Hovuzdan al'), findsNothing, reason: 'açıq kateqoriyanın hovuza girişi yoxdur, tələbə təsdiqi yoxdur');
  });

  testWidgets('"Hovuzdan al" məhsul seçir, claim yaradır və onu açır', (tester) async {
    final api = _api();
    await pumpApp(tester, api, initialLocation: '/businesses/cay-evi');
    await tester.tap(find.text('Hovuzdan al'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Armudu çay').last);
    await tester.pumpAndSettle();

    final post = api.requests.lastWhere((r) => r.url.path.endsWith('pool-claims'));
    expect(post.body, contains('"catalogItemId":"i1"'));
    expect(find.byType(NavigationBar), findsNothing);
  });

  testWidgets('"Hədiyyə et" axını bu biznesi seçərək açır', (tester) async {
    await pumpApp(tester, _api(), initialLocation: '/businesses/cay-evi');
    await tester.tap(find.text('Hədiyyə et'));
    await tester.pumpAndSettle();
    expect(find.text('Hədiyyə et · 1/6'), findsOneWidget);
    expect(find.text('Çay Evi'), findsOneWidget);
    expect(find.text('Dəyiş'), findsNothing, reason: 'biznes səhifəsindən gələndə biznes sabitdir');
  });
}
