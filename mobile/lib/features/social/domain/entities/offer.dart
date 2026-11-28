/// Sosial təklif növü (backend `OfferType`).
enum OfferType { businessDaily, suspended, remote }

/// İctimai təklif (backend `PublicOfferDto`): alıcı kimliyi yoxdur, donor yalnız `donorText` ilə.
final class Offer {
  const Offer({
    required this.id,
    required this.businessId,
    required this.businessName,
    required this.type,
    required this.title,
    required this.categoryId,
    required this.donorText,
    required this.available,
    this.catalogItemId,
    this.availableFrom,
    this.availableTo,
  });

  final String id;
  final String businessId;
  final String businessName;
  final OfferType type;
  final String title;
  final String categoryId;
  final String? catalogItemId;
  final String donorText;
  final int available;
  final String? availableFrom;
  final String? availableTo;

  String get typeLabel => switch (type) {
    OfferType.businessDaily => 'Günün təklifi',
    OfferType.suspended => 'Askıda',
    OfferType.remote => 'Ismarlanıb',
  };

  String? get hoursLabel => availableFrom != null && availableTo != null ? '$availableFrom–$availableTo' : null;
}
