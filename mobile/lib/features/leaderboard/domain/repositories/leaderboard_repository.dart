import '../entities/leaderboard.dart';

abstract interface class LeaderboardRepository {
  /// Top 100 + "Sizin yeriniz" (cari dövr).
  Future<Leaderboard> board(LeaderboardSubject subject, LeaderboardPeriod period);
}
