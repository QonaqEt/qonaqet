/// Pul həmişə `long` qəpikdir və serverdə hesablanır (CLAUDE.md → Money). Klient yalnız göstərir.
abstract final class Money {
  /// `1250` → `12,50 ₼`, `500` → `5 ₼`.
  static String format(int qepik) {
    final negative = qepik < 0;
    final abs = qepik.abs();
    final manat = abs ~/ 100;
    final rest = abs % 100;
    final whole = _group(manat);
    final text = rest == 0 ? whole : '$whole,${rest.toString().padLeft(2, '0')}';
    return '${negative ? '−' : ''}$text ₼';
  }

  /// İstifadəçinin yazdığı məbləğ (`12`, `12,5`, `12.50`) → qəpik; yanlışdırsa `null`.
  static int? parse(String input) {
    final text = input.trim().replaceAll(' ', '').replaceAll('₼', '').replaceAll(',', '.');
    final match = RegExp(r'^(\d{1,6})(?:\.(\d{1,2}))?$').firstMatch(text);
    if (match == null) {
      return null;
    }
    final cents = (match.group(2) ?? '').padRight(2, '0');
    return int.parse(match.group(1)!) * 100 + int.parse(cents);
  }

  static String _group(int value) {
    final digits = value.toString();
    final out = StringBuffer();
    for (var i = 0; i < digits.length; i++) {
      if (i > 0 && (digits.length - i) % 3 == 0) {
        out.write(' ');
      }
      out.write(digits[i]);
    }
    return out.toString();
  }
}
