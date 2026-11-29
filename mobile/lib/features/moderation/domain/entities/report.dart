enum ReportTargetType { business, user }

/// "Şikayət et" (`POST reports`). Səbəb 5–1000 simvol.
final class ReportDraft {
  const ReportDraft({required this.targetType, required this.targetId, required this.reason, this.refType, this.refId});

  static const reasonMin = 5;
  static const reasonMax = 1000;

  final ReportTargetType targetType;
  final String targetId;
  final String reason;
  final String? refType;
  final String? refId;
}
