import '../entities/my_verifications.dart';
import '../entities/verification_submission.dart';

abstract interface class VerificationRepository {
  /// `GET verification/me`
  Future<MyVerifications> mine();

  /// `POST verification` (multipart). Xətalar: `identity_already_used`, `verification_pending`, sahə xətaları.
  Future<VerificationRequest> submit(VerificationSubmission submission);
}
