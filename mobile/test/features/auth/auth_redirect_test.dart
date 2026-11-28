import 'package:flutter_test/flutter_test.dart';
import 'package:qonaqet/app/router.dart';
import 'package:qonaqet/features/auth/presentation/providers/session_store.dart';

void main() {
  String? go(SessionStatus s, String location) => authRedirect(s, Uri.parse(location));

  test('sessiya yoxlanarkən splash; public yol açıq qalır', () {
    expect(go(SessionStatus.unknown, '/'), '/splash');
    expect(go(SessionStatus.unknown, '/gifts/1'), '/splash?from=%2Fgifts%2F1');
    expect(go(SessionStatus.unknown, '/splash'), isNull);
    expect(go(SessionStatus.unknown, '/g/abc'), isNull);
  });

  test('girişsiz: qorunan yollar email-ə, geri qayıtmaq üçün from saxlanılır', () {
    expect(go(SessionStatus.signedOut, '/'), '/auth/email');
    expect(go(SessionStatus.signedOut, '/gifts/1?tab=sent'), '/auth/email?from=%2Fgifts%2F1%3Ftab%3Dsent');
    expect(go(SessionStatus.signedOut, '/splash?from=%2Fgifts%2F1'), '/auth/email?from=%2Fgifts%2F1');
    expect(go(SessionStatus.signedOut, '/auth/email'), isNull);
    expect(go(SessionStatus.signedOut, '/auth/code?email=a%40b.az'), isNull);
    expect(go(SessionStatus.signedOut, '/auth/name'), '/auth/email');
    expect(go(SessionStatus.signedOut, '/g/abc'), isNull);
  });

  test('ad addımı qalıbsa yalnız /auth/name', () {
    expect(go(SessionStatus.needsProfile, '/'), '/auth/name');
    expect(go(SessionStatus.needsProfile, '/auth/code'), '/auth/name');
    expect(go(SessionStatus.needsProfile, '/auth/name'), isNull);
  });

  test('daxil olub: auth ekranlarından from-a və ya ana səhifəyə', () {
    expect(go(SessionStatus.signedIn, '/auth/email'), '/');
    expect(go(SessionStatus.signedIn, '/auth/email?from=%2Fgifts%2F1'), '/gifts/1');
    expect(go(SessionStatus.signedIn, '/splash?from=%2Fauth%2Fname'), '/', reason: 'auth yoluna qayıtmır');
    expect(go(SessionStatus.signedIn, '/splash?from=https%3A%2F%2Fevil.example'), '/', reason: 'xarici URL yox');
    expect(go(SessionStatus.signedIn, '/gifts/1'), isNull);
  });
}
