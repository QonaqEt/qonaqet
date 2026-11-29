/// Təhvilin mənbəyi (backend `RedemptionSource`).
enum RedemptionSource { gift, networkVoucher, pool, remote, businessDaily, suspended }

/// Bir təhvil yazısı — yalnız məhsul, mənbə, dəyər və vaxt; alıcı/göndərən/ianəçi yoxdur.
final class DayRedemption {
  const DayRedemption({
    required this.id,
    required this.source,
    required this.title,
    required this.valueQepik,
    required this.isReversal,
    required this.byMe,
    required this.at,
  });

  final String id;
  final RedemptionSource source;
  final String title;
  final int valueQepik;
  final bool isReversal;

  /// Təhvili bu işçinin özü edib.
  final bool byMe;
  final DateTime at;
}

final class SourceTotal {
  const SourceTotal({required this.source, required this.count, required this.valueQepik});

  final RedemptionSource source;
  final int count;
  final int valueQepik;
}

/// `GET business/{id}/redemptions` — bir Bakı günü: say, dəyər, mənbəyə görə cəmlər və yazılar (ən yenilər əvvəl).
final class DayRedemptions {
  const DayRedemptions({
    required this.date,
    required this.count,
    required this.valueQepik,
    required this.totals,
    required this.items,
    required this.truncated,
  });

  /// `YYYY-MM-DD` (Bakı günü).
  final String date;
  final int count;
  final int valueQepik;
  final List<SourceTotal> totals;
  final List<DayRedemption> items;
  final bool truncated;

  /// Yazılar mənbəyə görə, backend-in cəm sırası ilə.
  Map<RedemptionSource, List<DayRedemption>> get bySource => {
    for (final t in totals) t.source: [for (final i in items) if (i.source == t.source) i],
  };
}
