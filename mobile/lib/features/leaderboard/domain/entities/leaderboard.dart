/// Lövhə (backend `ScoreSubjectType`): İnsanlar · Bizneslər · Şirkətlər.
enum LeaderboardSubject {
  user('İnsanlar'),
  business('Bizneslər'),
  corporate('Şirkətlər');

  const LeaderboardSubject(this.label);

  final String label;
}

/// Dövr (backend `LeaderboardPeriodType`).
enum LeaderboardPeriod {
  week('Həftə'),
  month('Ay'),
  allTime('Bütün zamanlar');

  const LeaderboardPeriod(this.label);

  final String label;
}

final class LeaderboardItem {
  const LeaderboardItem({required this.rank, required this.displayName, required this.points, this.slug});

  final int rank;
  final String displayName;
  final int points;

  /// Bizneslər üçün səhifə linki.
  final String? slug;
}

/// Lövhə + "Sizin yeriniz" (backend `LeaderboardDto`). Sensitiv kateqoriyalar və nə üçün ısmarlandığı heç vaxt yoxdur.
final class Leaderboard {
  const Leaderboard({
    required this.subject,
    required this.period,
    required this.periodKey,
    required this.items,
    this.myRank,
    this.myPoints,
  });

  final LeaderboardSubject subject;
  final LeaderboardPeriod period;
  final String periodKey;
  final List<LeaderboardItem> items;
  final int? myRank;
  final int? myPoints;
}
