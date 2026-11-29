import '../../../../core/network/api_client.dart';
import '../../../../core/network/json.dart';
import '../../domain/entities/report.dart';
import '../../domain/repositories/report_repository.dart';

final class ApiReportRepository implements ReportRepository {
  ApiReportRepository(this._api);

  final ApiClient _api;

  @override
  Future<void> submit(ReportDraft d) => _api.post(
    'reports',
    body: {
      'targetType': enumWire(d.targetType),
      'targetId': d.targetId,
      'reason': d.reason.trim(),
      'refType': ?d.refType,
      'refId': ?d.refId,
    },
  );
}
