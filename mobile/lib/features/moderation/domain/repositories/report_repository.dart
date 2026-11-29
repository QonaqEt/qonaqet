import '../entities/report.dart';

abstract interface class ReportRepository {
  /// Xətalar: `report_target_not_found`, `report_self`, `limit_reached`.
  Future<void> submit(ReportDraft draft);
}
