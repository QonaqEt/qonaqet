import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:qonaqet/app/router.dart';
import 'package:qonaqet/features/auth/presentation/providers/session_store.dart';

import '../../support/app_harness.dart';
import 'business_mode_fixtures.dart';

void main() {
  group('Rejim keçidi', () {
    testWidgets('"Biznes rejiminə keç" yalnız biznes rolunda görünür', (tester) async {
      await pumpApp(tester, FakeApi(), initialLocation: '/profile');
      expect(find.text('Biznes rejiminə keç'), findsNothing);
    });

    testWidgets('işçi profildən biznes rejiminə keçir və geri qayıdır', (tester) async {
      final api = businessApi();
      await pumpApp(tester, api, initialLocation: '/profile');

      await tapText(tester, 'Biznes rejiminə keç');
      expect(find.text('Nar Kafe'), findsOneWidget);
      expect(find.text('İşçi'), findsOneWidget);
      // Tək biznes — dəyişdirici yoxdur.
      expect(find.byKey(const Key('business-switcher')), findsNothing);

      await tester.tap(find.byTooltip('İstifadəçi rejimi'));
      await tester.pumpAndSettle();
      expect(find.text('Biznes rejiminə keç'), findsOneWidget);
    });

    testWidgets('şəbəkə sahibi biznesi seçir; aktiv olmayan və rolsuz bizneslər siyahıda yoxdur', (tester) async {
      final api = businessApi(
        businesses: [
          staffBusiness(id: 'b1', name: 'Nar Kafe', role: 'Owner'),
          staffBusiness(id: 'b2', name: 'Nar Kafe — Nizami', role: 'Owner'),
          staffBusiness(id: 'b3', name: 'Dayandırılmış', role: 'Owner', status: 'Suspended'),
        ],
        applications: [staffBusiness(id: 'b4', name: 'Müraciət', role: null, status: 'Pending')],
      );
      await pumpApp(tester, api, initialLocation: '/biz');

      expect(find.text('Sahib'), findsOneWidget);
      await tester.tap(find.byKey(const Key('business-switcher')));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('business-b3')), findsNothing);
      expect(find.byKey(const Key('business-b4')), findsNothing);
      await tester.tap(find.byKey(const Key('business-b2')));
      await tester.pumpAndSettle();
      expect(find.text('Nar Kafe — Nizami'), findsOneWidget);
    });

    testWidgets('aktiv biznes yoxdursa izah göstərilir', (tester) async {
      final api = businessApi(businesses: [staffBusiness(status: 'Pending')]);
      await pumpApp(tester, api, initialLocation: '/biz');
      expect(find.textContaining('Aktiv biznesiniz yoxdur'), findsOneWidget);
    });
  });

  group('authRedirect — biznes rejimi', () {
    test('biznes rolu olmayan /biz-dən profilə yönləndirilir', () {
      expect(authRedirect(SessionStatus.signedIn, Uri.parse('/biz')), '/profile');
      expect(authRedirect(SessionStatus.signedIn, Uri.parse('/biz/today')), '/profile');
      expect(authRedirect(SessionStatus.signedIn, Uri.parse('/bizness')), isNull);
      expect(authRedirect(SessionStatus.signedIn, Uri.parse('/biz'), hasBusinessRole: true), isNull);
    });
  });
}
