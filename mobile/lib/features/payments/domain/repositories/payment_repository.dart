import '../entities/payment.dart';

abstract interface class PaymentRepository {
  /// `GET payments/{id}` — ödəyicinin öz ödənişi.
  Future<Payment> get(String id);
}
