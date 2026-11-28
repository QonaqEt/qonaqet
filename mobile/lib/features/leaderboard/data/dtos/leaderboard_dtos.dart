import '../../../../core/network/json.dart';
import '../../domain/entities/leaderboard.dart';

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
}
