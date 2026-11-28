import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:share_sheet/share_sheet.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  final messenger = TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
  final calls = <MethodCall>[];

  setUp(() {
    calls.clear();
    messenger.setMockMethodCallHandler(ShareSheet.defaultChannel, (call) async {
      calls.add(call);
      return null;
    });
  });
  tearDown(() => messenger.setMockMethodCallHandler(ShareSheet.defaultChannel, null));

  test('mətn və link bir mətndə, link sonda ayrıca sətirdə (WhatsApp/Telegram önizləməsi)', () async {
    await const ShareSheet().share(
      '  Leyla sənə kofe ısmarladı ☕  ',
      link: Uri.parse('https://qonaqet.az/g/abc_DEF-123'),
      subject: 'QONAQET hədiyyəsi',
      title: 'Linki göndər',
    );

    expect(calls.single.method, 'share');
    expect(calls.single.arguments, {
      'text': 'Leyla sənə kofe ısmarladı ☕\n\nhttps://qonaqet.az/g/abc_DEF-123',
      'subject': 'QONAQET hədiyyəsi',
      'title': 'Linki göndər',
    });
  });

  test('boş sahələr göndərilmir; yalnız link də paylaşıla bilər', () async {
    await const ShareSheet().share('', link: Uri.parse('https://qonaqet.az/g/x'));
    expect(calls.single.arguments, {'text': 'https://qonaqet.az/g/x'});
    expect(ShareSheet.compose('Salam', null), 'Salam');
  });
}
