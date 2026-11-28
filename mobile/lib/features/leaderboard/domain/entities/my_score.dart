/// Səviyyə (Qonaq → Səxavət ustası), ümumi xala görə.
final class ScoreLevel {
  const ScoreLevel(this.name, this.minPoints);

  final String name;
  final int minPoints;
}

enum BadgeType {
  weekTop3('Həftənin top 3-ü', '🥉'),
  monthTop10('Ayın top 10-u', '🏅');

  const BadgeType(this.label, this.emoji);

  final String label;
  final String emoji;
}

final class EarnedBadge {
  const EarnedBadge({required this.type, required this.periodKey, required this.rank, required this.awardedAt});

  final BadgeType type;
  final String periodKey;
  final int rank;
  final DateTime awardedAt;
}

/// Xal tarixçəsi: yalnız növ, xal və vaxt — nə ısmarlandığı və kimə, heç vaxt.
final class ScoreHistoryItem {
  const ScoreHistoryItem({required this.kind, required this.points, required this.at});

  /// `Gift`, `Treat`, `Correction`.
  final String kind;
  final int points;
  final DateTime at;

  String get label => switch (kind) {
    'Gift' => 'Hədiyyə istifadə olundu',
    'Treat' => 'Ismarladığın təhvil alındı',
    'Correction' => 'Düzəliş',
    _ => 'Xal',
  };
}

/// `GET me/score`.
final class MyScore {
  const MyScore({
    required this.level,
    required this.pointsToNextLevel,
    required this.week,
    required this.month,
    required this.allTime,
    required this.badges,
    required this.history,
    this.nextLevel,
  });

  final ScoreLevel level;
  final ScoreLevel? nextLevel;
  final int pointsToNextLevel;
  final int week;
  final int month;
  final int allTime;
  final List<EarnedBadge> badges;
  final List<ScoreHistoryItem> history;

  /// Növbəti səviyyəyə tərəqqi 0..1 (son səviyyədə 1).
  double get progress {
    final next = nextLevel;
    if (next == null) {
      return 1;
    }
    final span = next.minPoints - level.minPoints;
    return span <= 0 ? 1 : ((allTime - level.minPoints) / span).clamp(0, 1).toDouble();
  }
}
