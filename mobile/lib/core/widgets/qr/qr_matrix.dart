import '../../errors/api_exception.dart';

/// Serverin QR modul matrisi (backend `QrMatrix`: `{version, size, rows: ["0101…"]}`; quiet zone daxil deyil).
/// Klientdə QR kitabxanası yoxdur — server kodlayır, biz yalnız çəkirik (CLAUDE.md → QR).
final class QrMatrix {
  QrMatrix._(this.version, this.size, this._dark);

  factory QrMatrix.fromJson(Object? json) {
    if (json is! Map<String, Object?>) {
      throw const UnexpectedResponseException(200);
    }
    final size = json['size'];
    final rows = json['rows'];
    final version = json['version'];
    if (size is! int || version is! int || rows is! List || size < 21 || size > 177 || size != 17 + 4 * version) {
      throw const UnexpectedResponseException(200);
    }
    final dark = List<bool>.filled(size * size, false);
    if (rows.length != size) {
      throw const UnexpectedResponseException(200);
    }
    for (var y = 0; y < size; y++) {
      final row = rows[y];
      if (row is! String || row.length != size) {
        throw const UnexpectedResponseException(200);
      }
      for (var x = 0; x < size; x++) {
        switch (row.codeUnitAt(x)) {
          case 0x31: // '1'
            dark[y * size + x] = true;
          case 0x30: // '0'
            break;
          default:
            throw const UnexpectedResponseException(200);
        }
      }
    }
    return QrMatrix._(version, size, dark);
  }

  /// ISO/IEC 18004-ə görə quiet zone: hər tərəfdən 4 modul.
  static const quietZone = 4;

  final int version;
  final int size;
  final List<bool> _dark;

  bool isDark(int x, int y) => _dark[y * size + x];
}
