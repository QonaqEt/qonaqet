import '../entities/leaderboard.dart';
import '../entities/leaderboard_settings.dart';
import '../entities/my_score.dart';

abstract interface class LeaderboardRepository {
  /// Top 100 + "Sizin yeriniz" (cari dövr).
  Future<Leaderboard> board(LeaderboardSubject subject, LeaderboardPeriod period);

  /// Səviyyə, dövr xalları, nişanlar və tarixçə.
  Future<MyScore> myScore();

  Future<LeaderboardSettings> settings();

  /// [removeNickname] ləqəbi silir (ad + baş hərf göstərilir).
  Future<LeaderboardSettings> updateSettings({bool? optIn, String? nickname, bool removeNickname = false});
}
