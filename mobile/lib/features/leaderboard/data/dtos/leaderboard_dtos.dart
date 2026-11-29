import '../../../../core/network/json.dart';
import '../../domain/entities/leaderboard.dart';
import '../../domain/entities/my_score.dart';

abstract final class LeaderboardDtos {
  static Leaderboard board(Json j, LeaderboardSubject subject, LeaderboardPeriod period) {
    final me = j.objOrNull('me');
    return Leaderboard(
      subject: subject,
      period: period,
      periodKey: j.strOrNull('periodKey') ?? '',
      items: j.list(
        'items',
        (i) => LeaderboardItem(
          rank: i.integer('rank'),
          displayName: i.strOrNull('displayName') ?? '',
          points: i.intOrNull('points') ?? 0,
          slug: i.strOrNull('slug'),
        ),
      ),
      myRank: me?.intOrNull('rank'),
      myPoints: me?.intOrNull('points'),
    );
  }

  static ScoreLevel level(Json j) => ScoreLevel(j.strOrNull('name') ?? '', j.intOrNull('minPoints') ?? 0);

  static MyScore myScore(Json j) {
    final points = j.objOrNull('points');
    final next = j.objOrNull('nextLevel');
    return MyScore(
      level: level(j.obj('level')),
      nextLevel: next == null ? null : level(next),
      pointsToNextLevel: j.intOrNull('pointsToNextLevel') ?? 0,
      week: points?.intOrNull('week') ?? 0,
      month: points?.intOrNull('month') ?? 0,
      allTime: points?.intOrNull('allTime') ?? 0,
      badges: [
        for (final b in j.list('badges', (b) => b))
          if (BadgeType.values.where((t) => enumWire(t) == b.strOrNull('badge')).firstOrNull case final type?)
            EarnedBadge(type: type, periodKey: b.strOrNull('periodKey') ?? '', rank: b.intOrNull('rank') ?? 0, awardedAt: b.date('awardedAt')),
      ],
      history: j.list(
        'history',
        (h) => ScoreHistoryItem(kind: h.strOrNull('kind') ?? '', points: h.intOrNull('points') ?? 0, at: h.date('at')),
      ),
    );
  }
}
