/// Ianəçinin göstərilməsi: alıcı "Leyla sizə ısmarladı" və ya "Bir xeyirxah insan…" görür.
enum DonorDisplay {
  anonymous('Anonim'),
  named('Adımla');

  const DonorDisplay(this.label);

  final String label;
}

/// Necə ısmarlanır: konkret məhsul (remote), kateqoriya hovuzu və ya kampaniya.
enum DonationTarget { remote, pool, campaign }

/// Ianə qaydaları (backend `DonationRules` ilə eyni): məbləğ 1–1000 AZN, remote say 1–100, ad ≤ 60.
abstract final class DonationRules {
  static const minAmountQepik = 100;
  static const maxAmountQepik = 100000;
  static const maxQuantity = 100;
  static const donorNameMaxLength = 60;
}

/// Ianə sorğusu. Məbləğ remote üçün serverdə `qiymət × say` kimi hesablanır.
final class DonationDraft {
  const DonationDraft({
    required this.target,
    required this.donorDisplay,
    this.categoryId,
    this.campaignId,
    this.businessId,
    this.catalogItemId,
    this.quantity = 1,
    this.amountQepik = 0,
    this.donorName,
  });

  final DonationTarget target;
  final String? categoryId;
  final String? campaignId;
  final String? businessId;
  final String? catalogItemId;
  final int quantity;
  final int amountQepik;
  final DonorDisplay donorDisplay;
  final String? donorName;

  /// Eyni sorğunun təkrarı eyni `Idempotency-Key` alsın deyə.
  String get signature => [
    target.name,
    categoryId,
    campaignId,
    businessId,
    catalogItemId,
    quantity,
    amountQepik,
    donorDisplay.name,
    donorName,
  ].join('|');
}

/// `DonationStartedDto`: ödəniş səhifəsi + ödənişdən **əvvəl** göstərilən mətn.
final class DonationStarted {
  const DonationStarted({
    required this.donationId,
    required this.paymentId,
    required this.paymentUrl,
    required this.amountQepik,
    required this.refundable,
    required this.notice,
  });

  final String donationId;
  final String paymentId;
  final Uri paymentUrl;
  final int amountQepik;
  final bool refundable;
  final String notice;
}

/// Ianəçinin ısmarladığı məhsul təklifləri — yalnız aqreqatlar (kim aldı, heç vaxt).
final class OfferDonationSummary {
  const OfferDonationSummary({
    required this.offerId,
    required this.businessName,
    required this.title,
    required this.totalQuantity,
    required this.remaining,
    required this.redeemed,
    required this.createdAt,
  });

  final String offerId;
  final String businessName;
  final String title;
  final int totalQuantity;
  final int remaining;
  final int redeemed;
  final DateTime createdAt;
}

enum PoolDonationStatus { pending, confirmed, cancelled }

/// Hovuz/kampaniya ianəsi — məbləğ və nə qədərinin xərcləndiyi.
final class PoolDonationSummary {
  const PoolDonationSummary({
    required this.id,
    required this.amountQepik,
    required this.usedQepik,
    required this.status,
    required this.donorDisplay,
    required this.createdAt,
    this.campaignId,
  });

  final String id;
  final String? campaignId;
  final int amountQepik;
  final int usedQepik;
  final PoolDonationStatus status;
  final DonorDisplay donorDisplay;
  final DateTime createdAt;
}

/// `GET pools/summary`: kateqoriya hovuzlarının ümumi vəziyyəti.
final class PoolSummary {
  const PoolSummary({
    required this.categoryId,
    required this.categoryName,
    required this.availableQepik,
    required this.donatedQepik,
    required this.treatsFunded,
  });

  final String categoryId;
  final String categoryName;
  final int availableQepik;
  final int donatedQepik;
  final int treatsFunded;
}
