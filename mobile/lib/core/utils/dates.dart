/// Tarixlər UTC saxlanılır, Bakı vaxtı ilə göstərilir (UTC+4, yay vaxtı yoxdur — CLAUDE.md → Asia/Baku).
abstract final class BakuTime {
  static const offset = Duration(hours: 4);

  static DateTime local(DateTime utc) => utc.toUtc().add(offset);

  /// Bakı vaxtı ilə verilmiş an → UTC.
  static DateTime toUtc(DateTime bakuWallClock) => DateTime.utc(
    bakuWallClock.year,
    bakuWallClock.month,
    bakuWallClock.day,
    bakuWallClock.hour,
    bakuWallClock.minute,
  ).subtract(offset);

  static const _months = [
    'yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avqust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr', //
  ];

  /// `12 mart 2027`
  static String date(DateTime utc) {
    final d = local(utc);
    return '${d.day} ${_months[d.month - 1]} ${d.year}';
  }

  /// `12 mart, 14:05`
  static String dateTime(DateTime utc) {
    final d = local(utc);
    return '${d.day} ${_months[d.month - 1]}, ${_two(d.hour)}:${_two(d.minute)}';
  }

  /// Geri sayım: `29:59`, saatdan çox olanda `1:05:09`.
  static String countdown(Duration left) {
    if (left.isNegative) {
      return '0:00';
    }
    final h = left.inHours;
    final m = left.inMinutes % 60;
    final s = left.inSeconds % 60;
    return h > 0 ? '$h:${_two(m)}:${_two(s)}' : '${left.inMinutes}:${_two(s)}';
  }

  static String _two(int v) => v.toString().padLeft(2, '0');
}
