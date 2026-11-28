import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:qonaqet/core/platform/document_picker.dart';

import '../../support/app_harness.dart';

Map<String, Object?> _student() => {
  'id': 'cat-s',
  'code': 'student',
  'name': 'Tələbələr',
  'color': '#16B89B',
  'sortOrder': 2,
  'isActive': true,
  'isOpen': false,
  'privacyLevel': 'Public',
  'verification': {
    'requiresFin': true,
    'minFiles': 1,
    'maxFiles': 2,
    'documentHint': 'e-gov.az arayışı və ya tələbə bileti',
    'subtypes': [
      {'code': 'bachelor', 'name': 'Bakalavr'},
      {'code': 'master', 'name': 'Magistr'},
    ],
    'fields': [
      {'key': 'university', 'label': 'Universitet', 'type': 'Select', 'required': true, 'options': ['BDU', 'ADA']},
    ],
    'validity': {'type': 'FixedDate', 'month': 9, 'day': 30},
  },
  'limits': {'perDay': 2, 'perMonth': 40, 'poolAccess': true, 'poolSpendPerDayQepik': 500},
};

Map<String, Object?> _everyone() => {
  'id': 'cat-e',
  'code': 'everyone',
  'name': 'Hamı',
  'color': '#16B89B',
  'sortOrder': 1,
  'isActive': true,
  'isOpen': true,
  'privacyLevel': 'Public',
  'verification': {'requiresFin': false, 'minFiles': 0, 'maxFiles': 0},
  'limits': {'perDay': 1, 'perMonth': 15, 'poolAccess': false, 'poolSpendPerDayQepik': 0},
};

void main() {
  late List<Map<Object?, Object?>> picks;

  setUp(() {
    picks = [];
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(DocumentPicker.defaultChannel, (
      call,
    ) async {
      picks.add(call.arguments as Map<Object?, Object?>);
      return [
        {'name': 'arayis.pdf', 'mimeType': 'application/pdf', 'size': 3, 'bytes': Uint8List.fromList([1, 2, 3])},
        {'name': 'boyuk.png', 'mimeType': 'image/png', 'size': 6 * 1024 * 1024, 'bytes': null},
        {'name': 'qeyd.docx', 'mimeType': 'application/msword', 'size': 10, 'bytes': Uint8List(10)},
      ];
    });
  });

  testWidgets('status siyahısı: açıq kateqoriya, rədd səbəbi və yenidən müraciət', (tester) async {
    final api = FakeApi({
      'GET categories': (_, _) => [_everyone(), _student()],
      'GET verification/me': (_, _) => {
        'verified': <Object>[],
        'requests': [
          {
            'id': 'r1',
            'categoryId': 'cat-s',
            'status': 'Rejected',
            'rejectReason': 'Sənəd oxunmur',
            'createdAt': '2026-11-01T10:00:00Z',
          },
        ],
      },
    });
    await pumpApp(tester, api, initialLocation: '/status');
    expect(find.text('Hamı üçün açıqdır'), findsOneWidget);
    expect(find.text('Rədd edilib'), findsOneWidget);
    expect(find.text('Səbəb: Sənəd oxunmur'), findsOneWidget);
    await tapText(tester, 'Yenidən müraciət et');
    expect(find.text('Statusu təsdiqlə'), findsOneWidget);
  });

  testWidgets('sihirbaz kateqoriya konfiqurasiyasından qurulur, faylları yoxlayır, FIN maskalanır', (tester) async {
    late String body;
    late String contentType;
    final api = FakeApi({
      'GET categories': (_, _) => [_everyone(), _student()],
      'POST verification': (r, _) {
        body = String.fromCharCodes(r.bodyBytes);
        contentType = r.headers['Content-Type']!;
        return FakeApi.json({
          'id': 'r2',
          'categoryId': 'cat-s',
          'fields': {'university': 'ADA'},
          'fileCount': 1,
          'status': 'Pending',
          'createdAt': '2026-11-28T10:00:00Z',
        }, 201);
      },
    });
    await pumpApp(tester, api, initialLocation: '/status/cat-s');

    // 1) alt növ (konfiqurasiyadan)
    expect(find.text('Addım 1/5'), findsOneWidget);
    await tapText(tester, 'Davam et');
    expect(find.text('Alt növü seç.'), findsOneWidget);
    await tapText(tester, 'Magistr');
    await tapText(tester, 'Davam et');

    // 2) sahələr: Select
    expect(find.text('Universitet *'), findsOneWidget);
    await tapText(tester, 'Davam et');
    expect(find.text('"Universitet" sahəsi məcburidir.'), findsOneWidget);
    await tester.tap(find.byKey(const Key('field-university')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('ADA').last);
    await tester.pumpAndSettle();
    await tapText(tester, 'Davam et');

    // 3) FIN: maskalanır, böyük hərfə çevrilir
    await tester.enterText(find.byKey(const Key('fin')), '5ab');
    await tester.pumpAndSettle();
    expect(tester.widget<EditableText>(find.byType(EditableText)).obscureText, isTrue);
    await tapText(tester, 'Davam et');
    expect(find.textContaining('FIN 7 simvoldan'), findsOneWidget);
    await tester.enterText(find.byKey(const Key('fin')), '5ab7k9x');
    await tester.pumpAndSettle();
    await tapText(tester, 'Davam et');

    // 4) sənədlər: tip və ölçü yoxlanılır
    expect(find.text('e-gov.az arayışı və ya tələbə bileti'), findsOneWidget);
    await tapText(tester, 'Fayl seç');
    expect(picks.single['mimeTypes'], ['application/pdf', 'image/jpeg', 'image/png']);
    expect(picks.single['maxBytes'], 5 * 1024 * 1024);
    expect(find.text('arayis.pdf'), findsOneWidget);
    expect(find.textContaining('boyuk.png: Fayl 5 MB-dan böyük olmamalıdır.'), findsOneWidget);
    expect(find.textContaining('qeyd.docx: Yalnız PDF, JPG və ya PNG'), findsOneWidget);
    await tapText(tester, 'Davam et');

    // 5) yoxla: FIN açıq göstərilmir
    expect(find.text('FIN: •••••••'), findsOneWidget);
    expect(find.textContaining('5AB7K9X'), findsNothing);
    await tapText(tester, 'Göndər');

    expect(contentType, startsWith('multipart/form-data; boundary='));
    expect(body, contains('name="categoryId"\r\n\r\ncat-s'));
    expect(body, contains('name="subtype"\r\n\r\nmaster'));
    expect(body, contains('name="fields"\r\n\r\n{"university":"ADA"}'));
    expect(body, contains('name="fin"\r\n\r\n5AB7K9X'));
    expect(body, contains('name="files"; filename="arayis.pdf"\r\nContent-Type: application/pdf'));
    expect(find.text('Müraciətin göndərildi'), findsOneWidget);
  });
}
