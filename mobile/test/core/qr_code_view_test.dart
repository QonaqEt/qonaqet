import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:qonaqet/app/theme/app_theme.dart';
import 'package:qonaqet/core/errors/api_exception.dart';
import 'package:qonaqet/core/platform/screen_brightness.dart';
import 'package:qonaqet/core/widgets/qr/qr_code_view.dart';
import 'package:qonaqet/core/widgets/qr/qr_matrix.dart';

/// 21×21 (version 1) test matrisi: finder pattern-lər + şahmat taxtası məlumat sahəsi.
Map<String, Object?> _json() {
  bool finder(int x, int y) {
    for (final (ox, oy) in [(0, 0), (14, 0), (0, 14)]) {
      final dx = x - ox;
      final dy = y - oy;
      if (dx >= 0 && dx < 7 && dy >= 0 && dy < 7) {
        final ring = [dx, dy, 6 - dx, 6 - dy].reduce((a, b) => a < b ? a : b);
        return ring != 1;
      }
    }
    return (x + y).isEven && x > 7 && y > 7;
  }

  return {
    'version': 1,
    'size': 21,
    'rows': [for (var y = 0; y < 21; y++) [for (var x = 0; x < 21; x++) finder(x, y) ? '1' : '0'].join()],
  };
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('QrMatrix.fromJson', () {
    test('düzgün matris', () {
      final m = QrMatrix.fromJson(_json());
      expect(m.size, 21);
      expect(m.isDark(0, 0), isTrue);
      expect(m.isDark(1, 1), isFalse);
    });

    test('yanlış ölçü, sətir və simvol rədd olunur', () {
      final bad = <Map<String, Object?>>[
        {..._json(), 'size': 22},
        {..._json(), 'version': 2},
        {..._json(), 'rows': (_json()['rows']! as List).sublist(1)},
        {..._json(), 'rows': ['2' * 21, ...(_json()['rows']! as List).skip(1)]},
      ];
      for (final json in bad) {
        expect(() => QrMatrix.fromJson(json), throwsA(isA<UnexpectedResponseException>()));
      }
    });
  });

  testWidgets('hər modul matrisdəki rənglə, quiet zone ilə çəkilir', (tester) async {
    final matrix = QrMatrix.fromJson(_json());
    final key = GlobalKey();
    final theme = AppTheme.light();
    await tester.pumpWidget(MaterialApp(
      theme: theme,
      home: Center(
        child: RepaintBoundary(
          key: key,
          child: SizedBox.square(dimension: 290, child: QrCodeView(matrix: matrix, boostBrightness: false)),
        ),
      ),
    ));

    final image = await tester.runAsync(() async {
      final boundary = key.currentContext!.findRenderObject()! as RenderRepaintBoundary;
      final img = await boundary.toImage();
      return (img.width, (await img.toByteData(format: ui.ImageByteFormat.rawRgba))!);
    });
    final (width, bytes) = image!;
    const module = 10; // 290 / (21 + 8) = 10
    Color at(int px, int py) {
      final i = (py * width + px) * 4;
      return Color.fromARGB(bytes.getUint8(i + 3), bytes.getUint8(i), bytes.getUint8(i + 1), bytes.getUint8(i + 2));
    }

    final dark = theme.colorScheme.onSurface;
    final light = theme.colorScheme.surface;
    // quiet zone
    expect(at(5, 5), light);
    expect(at(39, 145), light);
    for (var y = 0; y < 21; y++) {
      for (var x = 0; x < 21; x++) {
        final c = at((x + 4) * module + module ~/ 2, (y + 4) * module + module ~/ 2);
        expect(c, matrix.isDark(x, y) ? dark : light, reason: '($x,$y)');
      }
    }
  });

  group('ekran parlaqlığı', () {
    final messenger = TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
    final calls = <String>[];
    setUp(() {
      calls.clear();
      messenger.setMockMethodCallHandler(ScreenBrightness.defaultChannel, (call) async {
        calls.add(call.method);
        return null;
      });
    });
    tearDown(() => messenger.setMockMethodCallHandler(ScreenBrightness.defaultChannel, null));

    testWidgets('QR göstəriləndə artırılır, bağlananda bərpa olunur (iki QR → bir cüt çağırış)', (tester) async {
      final brightness = ScreenBrightness();
      final matrix = QrMatrix.fromJson(_json());
      Widget page(int count) => MaterialApp(
            home: Column(children: [
              for (var i = 0; i < count; i++)
                SizedBox.square(dimension: 100, child: QrCodeView(matrix: matrix, brightness: brightness)),
            ]),
          );

      await tester.pumpWidget(page(2));
      await tester.pump();
      expect(calls, ['boost']);

      await tester.pumpWidget(page(1));
      await tester.pump();
      expect(calls, ['boost']);

      await tester.pumpWidget(page(0));
      await tester.pump();
      expect(calls, ['boost', 'restore']);
    });
  });

  test('klientdə QR kitabxanası yoxdur', () {
    final lock = File('pubspec.lock').readAsStringSync();
    final qrPackages = RegExp(r'^  ([a-z_]*qr[a-z_]*):', multiLine: true).allMatches(lock).map((m) => m[1]);
    expect(qrPackages, isEmpty);
  });
}
