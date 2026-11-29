/// Biznes rejimində aktorun rolu.
enum StaffRole { owner, staff }

/// Biznesin statusu (backend `BusinessStatus`).
enum StaffBusinessStatus { pending, active, suspended }

/// Aktorun üzv olduğu biznes (`GET business/mine` → `businesses[]`). Biznes rejimi yalnız aktiv bizneslərlə işləyir.
final class StaffBusiness {
  const StaffBusiness({
    required this.id,
    required this.name,
    required this.slug,
    required this.type,
    required this.status,
    required this.role,
  });

  final String id;
  final String name;
  final String slug;

  /// Backend `BusinessType` adı (`Cafe`, `Bakery` ...).
  final String type;
  final StaffBusinessStatus status;
  final StaffRole role;

  bool get isActive => status == StaffBusinessStatus.active;
  bool get isOwner => role == StaffRole.owner;
}
