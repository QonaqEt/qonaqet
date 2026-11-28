enum VerificationStatus { pending, approved, rejected }

/// Təsdiqlənmiş kateqoriya (backend `VerifiedCategoryDto`).
final class VerifiedCategory {
  const VerifiedCategory({required this.categoryId, required this.isValid, this.categoryName, this.subtype, this.validUntil});

  final String categoryId;
  final String? categoryName;
  final String? subtype;
  final DateTime? validUntil;
  final bool isValid;
}

/// Təsdiq müraciəti (backend `VerificationRequestDto`). Sənədlər və FIN heç vaxt geri qaytarılmır.
final class VerificationRequest {
  const VerificationRequest({
    required this.id,
    required this.categoryId,
    required this.status,
    required this.createdAt,
    this.categoryName,
    this.rejectReason,
    this.validUntil,
    this.reviewedAt,
  });

  final String id;
  final String categoryId;
  final String? categoryName;
  final VerificationStatus status;
  final String? rejectReason;
  final DateTime? validUntil;
  final DateTime createdAt;
  final DateTime? reviewedAt;
}

final class MyVerifications {
  const MyVerifications({required this.verified, required this.requests});

  final List<VerifiedCategory> verified;
  final List<VerificationRequest> requests;

  bool isVerified(String categoryId) => verified.any((v) => v.categoryId == categoryId && v.isValid);

  /// Kateqoriya üzrə ən son müraciət.
  VerificationRequest? latestRequest(String categoryId) {
    final items = requests.where((r) => r.categoryId == categoryId).toList()
      ..sort((a, b) => b.createdAt.compareTo(a.createdAt));
    return items.isEmpty ? null : items.first;
  }
}
