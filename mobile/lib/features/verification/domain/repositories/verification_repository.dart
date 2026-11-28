import '../entities/my_verifications.dart';

abstract interface class VerificationRepository {
  /// `GET verification/me`
  Future<MyVerifications> mine();
}
