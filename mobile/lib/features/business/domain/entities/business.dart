/// Biznes tipi (backend `BusinessType`). Platforma generikdir: kafe ilə yanaşı aptek, gül mağazası və s.
enum BusinessType {
  cafe('Kafe'),
  restaurant('Restoran'),
  bakery('Çörəkxana'),
  confectionery('Şirniyyat'),
  market('Market'),
  pharmacy('Aptek'),
  bookstore('Kitab mağazası'),
  florist('Gül mağazası'),
  barber('Bərbər'),
  other('Digər');

  const BusinessType(this.label);

  final String label;
}

/// Siyahı/xəritə üçün biznes (backend `PublicBusinessDto`).
final class BusinessSummary {
  const BusinessSummary({
    required this.id,
    required this.name,
    required this.slug,
    required this.type,
    required this.address,
    required this.latitude,
    required this.longitude,
    required this.acceptsPool,
    required this.acceptsNetworkVouchers,
    required this.voucherMinQepik,
    required this.voucherMaxQepik,
    this.phone,
    this.logoFileId,
    this.coverFileId,
    this.distanceMeters,
    this.workingHours = const [],
  });

  final String id;
  final String name;
  final String slug;
  final BusinessType type;
  final String address;
  final double latitude;
  final double longitude;
  final String? phone;
  final String? logoFileId;
  final String? coverFileId;
  final bool acceptsPool;
  final bool acceptsNetworkVouchers;
  final int voucherMinQepik;
  final int voucherMaxQepik;
  final double? distanceMeters;
  final List<DailyHours> workingHours;

  /// `350 m`, `2,4 km`.
  String? get distanceLabel {
    final d = distanceMeters;
    if (d == null) {
      return null;
    }
    if (d < 1000) {
      return '${d.round()} m';
    }
    return '${(d / 1000).toStringAsFixed(1).replaceAll('.', ',')} km';
  }
}

/// İş saatı: `day` 0 = bazar (backend `DayOfWeek`), saatlar `HH:mm`.
final class DailyHours {
  const DailyHours({required this.day, required this.opens, required this.closes});

  final int day;
  final String opens;
  final String closes;

  static const dayNames = ['Bazar', 'Bazar ertəsi', 'Çərşənbə axşamı', 'Çərşənbə', 'Cümə axşamı', 'Cümə', 'Şənbə'];

  String get dayName => dayNames[day % 7];
}

/// Kataloq məhsulu (backend `CatalogItemDto`). `group` — məs. "İsti içkilər".
final class CatalogItem {
  const CatalogItem({
    required this.id,
    required this.businessId,
    required this.title,
    required this.priceQepik,
    required this.isGiftable,
    this.description,
    this.imageFileId,
    this.group,
  });

  final String id;
  final String businessId;
  final String title;
  final String? description;
  final int priceQepik;
  final String? imageFileId;
  final String? group;
  final bool isGiftable;
}

/// Biznes səhifəsi: biznes + aktiv kataloq.
final class BusinessPage {
  const BusinessPage({required this.business, required this.catalog});

  final BusinessSummary business;
  final List<CatalogItem> catalog;

  /// Kataloq qruplar üzrə, server sırası ilə; qrupsuzlar "Digər" altında sonda.
  List<(String, List<CatalogItem>)> get groups {
    final map = <String, List<CatalogItem>>{};
    for (final item in catalog) {
      map.putIfAbsent(item.group?.trim().isNotEmpty ?? false ? item.group!.trim() : '', () => []).add(item);
    }
    final named = [
      for (final e in map.entries)
        if (e.key.isNotEmpty) (e.key, e.value),
    ];
    return [...named, if (map[''] case final rest?) (named.isEmpty ? 'Menyu' : 'Digər', rest)];
  }
}

/// Axtarış filtrləri (`GET businesses`).
final class BusinessQuery {
  const BusinessQuery({
    this.latitude,
    this.longitude,
    this.radiusKm,
    this.type,
    this.acceptsPool,
    this.acceptsNetworkVouchers,
    this.pageSize = 50,
  });

  final double? latitude;
  final double? longitude;
  final double? radiusKm;
  final BusinessType? type;
  final bool? acceptsPool;
  final bool? acceptsNetworkVouchers;
  final int pageSize;
}
