enum PaymentStatus { pending, paid, failed, expired, refunded, partiallyRefunded }

/// Ödəniş (backend `PaymentDto`). Məbləğ həmişə serverdən gəlir.
final class Payment {
  const Payment({required this.id, required this.status, required this.amountQepik, required this.referenceId});

  final String id;
  final PaymentStatus status;
  final int amountQepik;
  final String referenceId;

  bool get isFinal => status != PaymentStatus.pending;

  /// Ödənilib (sonradan refund olunsa da pul alınıb).
  bool get isPaid =>
      status == PaymentStatus.paid || status == PaymentStatus.refunded || status == PaymentStatus.partiallyRefunded;
}

/// Ödəniş səhifəsinin açılması üçün: purpose endpoint-in (`POST gifts`, `donations/*`) cavabından.
final class PaymentRequest {
  const PaymentRequest({required this.paymentId, required this.paymentUrl, required this.amountQepik, this.notice});

  final String paymentId;
  final Uri paymentUrl;
  final int amountQepik;

  /// Ödənişdən əvvəl göstərilən qeyd (məs. "İanələr geri qaytarılmır").
  final String? notice;
}

enum PaymentOutcome { paid, failed, closed }
