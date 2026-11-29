/// Donorun göstərilməsi (backend `DonorDisplay`).
enum DonorDisplayMode { anonymous, named }

/// Kataloq məhsulu (askıda üçün seçim): `GET business/{id}/catalog`.
final class CounterCatalogItem {
  const CounterCatalogItem({required this.id, required this.title, required this.priceQepik, required this.isActive, this.group});

  final String id;
  final String title;
  final int priceQepik;
  final bool isActive;
  final String? group;
}

/// Biznesin askıda təklifi — kateqoriya yalnız neytral etiketlə ([categoryLabel]: həssasda "Qonaq").
final class SuspendedOffer {
  const SuspendedOffer({
    required this.id,
    required this.title,
    required this.categoryLabel,
    required this.totalQuantity,
    required this.remaining,
    required this.donorDisplay,
    required this.createdAt,
    this.donorName,
  });

  final String id;
  final String title;
  final String categoryLabel;
  final int totalQuantity;
  final int remaining;
  final DonorDisplayMode donorDisplay;
  final String? donorName;
  final DateTime createdAt;
}

/// Kassada askıda qeydi: müştəri [quantity] məhsulun pulunu ödəyib (pul kassada alınır, komissiya yoxdur).
final class SuspendedEntry {
  const SuspendedEntry({
    required this.categoryId,
    required this.title,
    required this.quantity,
    required this.donorDisplay,
    this.catalogItemId,
    this.donorName,
    this.donorEmail,
  });

  static const maxQuantity = 1000;
  static const titleMaxLength = 120;
  static const donorNameMaxLength = 60;

  final String categoryId;
  final String title;
  final int quantity;
  final DonorDisplayMode donorDisplay;
  final String? catalogItemId;
  final String? donorName;

  /// Ödəyən QONAQET istifadəçisidirsə — o, yalnız aqreqatları görür.
  final String? donorEmail;
}
