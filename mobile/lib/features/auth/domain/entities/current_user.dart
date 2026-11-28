/// Daxil olmuş istifadəçi (backend `MeDto`). Yalnız UI-ın lazım bildiyi sahələr.
final class CurrentUser {
  const CurrentUser({
    required this.id,
    required this.email,
    required this.roles,
    this.firstName,
    this.lastName,
  });

  final String id;
  final String email;
  final String? firstName;
  final String? lastName;

  /// `User`, `BusinessStaff`, `BusinessOwner`, `CorporateUser`, `BrandUser`, `Admin`.
  final Set<String> roles;

  bool get profileCompleted => (firstName ?? '').trim().isNotEmpty;

  /// Biznes rejimi keçidi (E16) bu rollara görə görünür.
  bool get hasBusinessRole => roles.contains('BusinessStaff') || roles.contains('BusinessOwner');
}
