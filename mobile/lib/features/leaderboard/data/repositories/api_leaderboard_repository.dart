import '../../../../core/network/api_client.dart';
import '../../../../core/network/json.dart';
import '../../domain/entities/leaderboard.dart';
import '../../domain/entities/my_score.dart';
import '../../domain/repositories/leaderboard_repository.dart';
import '../dtos/leaderboard_dtos.dart';

final class ApiLeaderboardRepository implements LeaderboardRepository {
  ApiLeaderboardRepository(this._api);

  final ApiClient _api;

  @override
  Future<Leaderboard> board(LeaderboardSubject subject, LeaderboardPeriod period) async {
    final json = await _api.get(
      'leaderboard',
      query: {'subjectType': enumWire(subject), 'periodType': enumWire(period)},
    );
    return LeaderboardDtos.board(asJson(json), subject, period);
  }

  @override
  Future<MyScore> myScore() async => LeaderboardDtos.myScore(asJson(await _api.get('me/score')));
}
