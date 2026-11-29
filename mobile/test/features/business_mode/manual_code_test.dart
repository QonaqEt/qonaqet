import 'package:code_scanner/code_scanner.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:qonaqet/features/business_mode/presentation/pages/manual_code_page.dart';

import '../../support/app_harness.dart';
import 'business_mode_fixtures.dart';

class _BrokenCamera extends CodeScanner {
  const _BrokenCamera();

  @override
  Future<ScanOutcome> scan() async => const ScanUnavailable('no_camera');
}

void main() {
  group('Əl ilə kod', () {
    test('qısa kod normallaşır, skanerin yazdığı QR payload-u olduğu kimi qalır, qalanı rədd edilir', () {
      expect(ManualCodePage.parse(' k7qm 2xrb '), 'K7QM2XRB');
      expect(ManualCodePage.parse('K7QM-2XRO'), 'K7QM2XR0');
      expect(ManualCodePage.parse('Yy5jbGFpbS0xMjM0NTY3ODkw'), 'Yy5jbGFpbS0xMjM0NTY3ODkw');
      expect(ManualCodePage.parse('K7QM'), isNull);
      expect(ManualCodePage.parse('salam dünya, bu kod deyil'), isNull);
    });

    testWidgets('kod daxil edilib yoxlanılır və təhvilə keçir', (tester) async {
      final codes = <Object?>[];
      final api = businessApi(
        routes: {
          'POST business/b1/redeem/preview': (_, body) {
            codes.add(body['code']);
            return claimPreview();
          },
        },
      );
      await pumpApp(tester, api, initialLocation: '/biz');
      await tapText(tester, 'Kodu əl ilə yaz və ya skanerlə oxut');

      await tester.enterText(find.byKey(const Key('manual-code')), 'K7QM');
      await tester.testTextInput.receiveAction(TextInputAction.go);
      await tester.pumpAndSettle();
      expect(find.text(ManualCodePage.invalidMessage), findsOneWidget);
      expect(codes, isEmpty);

      await tester.enterText(find.byKey(const Key('manual-code')), 'k7qm-2xrb');
      await tester.testTextInput.receiveAction(TextInputAction.go);
      await tester.pumpAndSettle();
      expect(codes, ['K7QM2XRB']);
      expect(find.text('Çay'), findsOneWidget);
    });

    for (final (code, title, hint) in [
      ('already_redeemed', 'Bu kod artıq istifadə olunub.', 'ikinci dəfə'),
      ('gift_expired', 'Hədiyyənin müddəti bitib.', 'müddəti bitib'),
      ('code_not_found', 'Kod tapılmadı.', 'başqa məkana'),
      ('network_voucher_not_accepted', 'Bu məkan QONAQET şəbəkə vauçerlərini qəbul etmir.', 'parametrlərində'),
    ]) {
      testWidgets('yanlış kod "$code" sabit kodla izah olunur', (tester) async {
        final api = businessApi(
          routes: {'POST business/b1/redeem/preview': (_, _) => FakeApi.problem(code, title, 409)},
        );
        await pumpApp(tester, api, initialLocation: '/biz/code?businessId=b1');
        await tester.enterText(find.byKey(const Key('manual-code')), 'K7QM2XRB');
        await tapText(tester, 'Yoxla');

        expect(find.text(title), findsOneWidget);
        expect(find.text('Xəta kodu: $code'), findsOneWidget);
        expect(find.textContaining(hint), findsWidgets);

        await tapText(tester, 'Yeni kod');
        expect(tester.widget<TextField>(find.byKey(const Key('manual-code'))).controller!.text, isEmpty);
      });
    }

    testWidgets('kamera işləmədikdə ana ekranda əl ilə giriş açıq qalır', (tester) async {
      final api = businessApi(routes: {'POST business/b1/redeem/preview': (_, _) => claimPreview()});
      await pumpApp(tester, api, initialLocation: '/biz', configure: (sl) => sl.override<CodeScanner>(const _BrokenCamera()));
      await tester.tap(find.text('QR kodu skan et'));
      await tester.pumpAndSettle();
      expect(find.textContaining('QR skaneri işləmir'), findsOneWidget);

      await tester.enterText(find.byType(TextField).first, 'K7QM2XRB');
      await tapText(tester, 'Təsdiqlə');
      expect(find.text('Çay'), findsOneWidget);
    });
  });
}
