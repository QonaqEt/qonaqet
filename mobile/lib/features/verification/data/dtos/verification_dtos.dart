import '../../../../core/network/json.dart';
import '../../domain/entities/my_verifications.dart';

abstract final class VerificationDtos {
  static MyVerifications mine(Json j) => MyVerifications(
    verified: j.list(
      'verified',
      (v) => VerifiedCategory(
        categoryId: v.str('categoryId'),
        categoryName: v.strOrNull('categoryName'),
        subtype: v.strOrNull('subtype'),
        validUntil: v.dateOrNull('validUntil'),
        isValid: v.flag('isValid'),
      ),
    ),
    requests: j.list('requests', request),
  );

  static VerificationRequest request(Json r) => VerificationRequest(
    id: r.str('id'),
    categoryId: r.str('categoryId'),
    categoryName: r.strOrNull('categoryName'),
    status: r.enumValue('status', VerificationStatus.values, VerificationStatus.pending),
    rejectReason: r.strOrNull('rejectReason'),
    validUntil: r.dateOrNull('validUntil'),
    createdAt: r.date('createdAt'),
    reviewedAt: r.dateOrNull('reviewedAt'),
  );
}
