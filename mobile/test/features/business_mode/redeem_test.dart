import 'dart:convert';

import 'package:code_scanner/code_scanner.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../support/app_harness.dart';
import 'business_mode_fixtures.dart';

class _Scanner extends CodeScanner {
  _Scanner(this.outcome);

  ScanOutcome outcome;

  @override
  Future<ScanOutcome> scan() async => outcome;
}

const _qr = 'Zy5naWZ0LXBheWxvYWQ';

Future<void> _scanAndOpen(WidgetTester tester, FakeApi api, {ScanOutcome outcome = const ScanSuccess(_qr)}) async {
  await pumpApp(tester, api, initialLocation: '/biz', configure: (sl) => sl.override<CodeScanner>(_Scanner(outcome)));
  await tester.tap(find.text('QR kodu skan et'));
  await tester.pumpAndSettle();
}

void main() {
  group('Skan → önizləmə → təhvil', () {
    testWidgets('vauçer: skan, bütün qalıq default, qismən məbləğ və nəticə', (tester) async {
      final bodies = <Map<String, Object?>>[];
      final keys = <String?>[];
      final api = businessApi(
        routes: {
          'POST business/b1/redeem/preview': (_, body) {
            bodies.add(body);
            return voucherPreview(remaining: 5000);
          },
          'POST business/b1/redeem': (r, body) {
            bodies.add(body);
            keys.add(r.headers['Idempotency-Key']);
            return voucherPreview(remaining: 3000, status: 'PartiallyRedeemed', redeemedNow: 2000);
          },
        },
      );
      await _scanAndOpen(tester, api);

      expect(find.text('Vauçer'), findsOneWidget);
      expect(find.text('Hədiyyə'), findsOneWidget);
      expect(find.text('Qalıq: 50 ₼'), findsOneWidget);
      expect(tester.widget<TextField>(find.byKey(const Key('redeem-amount'))).controller!.text, '50');

      await tester.enterText(find.byKey(const Key('redeem-amount')), '60');
      await tester.tap(find.byKey(const Key('redeem-confirm')));
      await tester.pumpAndSettle();
      expect(find.textContaining('qalıqdan'), findsOneWidget);
      expect(api.calls.where((c) => c == 'POST business/b1/redeem'), isEmpty);

      await tester.enterText(find.byKey(const Key('redeem-amount')), '20');
      await tester.tap(find.byKey(const Key('redeem-confirm')));
      await tester.pumpAndSettle();

      expect(find.text('Təhvil verildi'), findsOneWidget);
      expect(find.text('İndi: 20 ₼'), findsOneWidget);
      expect(find.text('Qalıq: 30 ₼'), findsOneWidget);
      expect(bodies.first, {'code': _qr});
      expect(bodies.last, {'code': _qr, 'amountQepik': 2000});
      expect(keys.single, isNotEmpty);

      // Kod URL-ə düşmür.
      expect(api.requests.every((r) => !r.url.toString().contains(_qr)), isTrue);

      await tapText(tester, 'Yeni kod');
      expect(find.text('Kod yoxla / Təhvil ver'), findsOneWidget);
    });

    testWidgets('məhsul hədiyyəsi: sətir-sətir miqdar, default hamısı', (tester) async {
      Map<String, Object?>? sent;
      final api = businessApi(
        routes: {
          'POST business/b1/redeem/preview': (_, _) => itemsPreview(),
          'POST business/b1/redeem': (_, body) {
            sent = body;
            return itemsPreview(status: 'PartiallyRedeemed');
          },
        },
      );
      await _scanAndOpen(tester, api);

      expect(find.text('2 × Latte, 1 × Paxlava'), findsOneWidget);
      expect(find.text('Qalıb: 2'), findsOneWidget);
      // Latte-ni 1-ə endir, paxlava qalır.
      await tester.tap(find.descendant(of: find.byKey(const Key('line-latte')), matching: find.byTooltip('Azalt')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('redeem-confirm')));
      await tester.pumpAndSettle();

      expect(find.text('Təhvil verildi'), findsOneWidget);
      expect(jsonEncode(sent), jsonEncode({
        'code': _qr,
        'lines': [
          {'catalogItemId': 'latte', 'qty': 1},
          {'catalogItemId': 'baklava', 'qty': 1},
        ],
      }));
    });

    testWidgets('claim: iki toxunuşda təhvil, etiket neytraldır', (tester) async {
      final api = businessApi(
        routes: {
          'POST business/b1/redeem/preview': (_, _) => claimPreview(),
          'POST business/b1/redeem': (_, _) => claimPreview(status: 'Redeemed', canRedeem: false),
        },
      );
      await _scanAndOpen(tester, api);
      expect(find.text('Qonaq'), findsOneWidget);
      expect(find.text('Təhvilə hazırdır'), findsOneWidget);
      await tester.tap(find.byKey(const Key('redeem-confirm')));
      await tester.pumpAndSettle();
      expect(find.text('Təhvil verildi'), findsOneWidget);
    });

    testWidgets('təhvil xətası sabit kodla göstərilir', (tester) async {
      final api = businessApi(
        routes: {
          'POST business/b1/redeem/preview': (_, _) => claimPreview(),
          'POST business/b1/redeem': (_, _) => FakeApi.problem('already_redeemed', 'Bu kod artıq istifadə olunub.', 409),
        },
      );
      await _scanAndOpen(tester, api);
      await tester.tap(find.byKey(const Key('redeem-confirm')));
      await tester.pumpAndSettle();
      expect(find.text('Bu kod artıq istifadə olunub.'), findsOneWidget);
      expect(find.text('Xəta kodu: already_redeemed'), findsOneWidget);
      expect(find.text('Yenidən cəhd et'), findsNothing);
    });

    testWidgets('istifadə olunmuş kodun önizləməsində təhvil düyməsi yoxdur', (tester) async {
      final api = businessApi(
        routes: {
          'POST business/b1/redeem/preview': (_, _) => claimPreview(status: 'Redeemed', canRedeem: false, redeemedAt: '2026-11-28T10:00:00Z'),
        },
      );
      await _scanAndOpen(tester, api);
      expect(find.text('İstifadə olunub'), findsOneWidget);
      expect(find.byKey(const Key('redeem-confirm')), findsNothing);
      expect(find.textContaining('28 noyabr, 14:00'), findsOneWidget);
    });
  });
}
