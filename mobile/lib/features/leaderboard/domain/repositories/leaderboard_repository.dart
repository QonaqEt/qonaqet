import '../entities/leaderboard.dart';
import '../entities/my_score.dart';

abstract interface class LeaderboardRepository {
  /// Top 100 + "Sizin yeriniz" (cari dövr).
  Future<Leaderboard> board(LeaderboardSubject subject, LeaderboardPeriod period);

  /// Səviyyə, dövr xalları, nişanlar və tarixçə.
  Future<MyScore> myScore();
}
