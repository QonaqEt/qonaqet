/// Dinamik kateqoriya; ad `TreatCategory`, çünki Flutter-in öz `Category` annotasiyası var (backend `CategoryDto`). Bütün kateqoriyaya bağlı UI yalnız bundan qurulur:
/// kateqoriyaya xüsusi ekran və ya kod üzrə şərt yoxdur (CLAUDE.md → Categories).
final class TreatCategory {
  const TreatCategory({
    required this.id,
    required this.code,
    required this.name,
    required this.color,
    required this.sortOrder,
    required this.isActive,
    required this.isOpen,
    required this.isSensitive,
    required this.verification,
    required this.limits,
    this.description,
    this.iconFileId,
  });

  final String id;

  /// Slug; yalnız identifikasiya və ilkin seçim üçün — davranış koddan asılı deyil.
  final String code;
  final String name;
  final String? description;
  final String? iconFileId;

  /// Admin-in verdiyi rəng (`#16B89B`); UI bunu yalnız vurğu kimi işlədir.
  final String color;
  final int sortOrder;
  final bool isActive;

  /// Təsdiq tələb etmir — hər istifadəçi uyğundur.
  final bool isOpen;

  /// `privacyLevel = Sensitive`: heyətə və lövhələrdə göstərilmir.
  final bool isSensitive;
  final VerificationConfig verification;
  final CategoryLimits limits;
}

enum FieldType { text, select, date }

final class VerificationField {
  const VerificationField({
    required this.key,
    required this.label,
    required this.type,
    required this.required,
    this.options = const [],
  });

  final String key;
  final String label;
  final FieldType type;
  final bool required;
  final List<String> options;
}

final class CategorySubtype {
  const CategorySubtype(this.code, this.name);

  final String code;
  final String name;
}

enum ValidityType { none, fixedDate, months }

final class VerificationConfig {
  const VerificationConfig({
    required this.requiresFin,
    required this.minFiles,
    required this.maxFiles,
    this.documentHint,
    this.subtypes = const [],
    this.fields = const [],
    this.validityType = ValidityType.none,
    this.validityMonth,
    this.validityDay,
    this.validityMonths,
  });

  final bool requiresFin;
  final int minFiles;
  final int maxFiles;
  final String? documentHint;
  final List<CategorySubtype> subtypes;
  final List<VerificationField> fields;
  final ValidityType validityType;
  final int? validityMonth;
  final int? validityDay;
  final int? validityMonths;
}

final class CategoryLimits {
  const CategoryLimits({
    required this.perDay,
    required this.perMonth,
    required this.poolAccess,
    required this.poolSpendPerDayQepik,
  });

  final int perDay;
  final int perMonth;
  final bool poolAccess;
  final int poolSpendPerDayQepik;
}
