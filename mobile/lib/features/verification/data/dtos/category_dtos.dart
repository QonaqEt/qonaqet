import '../../../../core/network/json.dart';
import '../../domain/entities/category.dart';

abstract final class CategoryDtos {
  static TreatCategory category(Json j) {
    final v = j.objOrNull('verification') ?? const <String, Object?>{};
    final validity = v.objOrNull('validity');
    final limits = j.objOrNull('limits') ?? const <String, Object?>{};
    return TreatCategory(
      id: j.str('id'),
      code: j.str('code'),
      name: j.str('name'),
      description: j.strOrNull('description'),
      iconFileId: j.strOrNull('iconFileId'),
      color: j.strOrNull('color') ?? '',
      sortOrder: j.intOrNull('sortOrder') ?? 0,
      isActive: j.flag('isActive', fallback: true),
      isOpen: j.flag('isOpen'),
      isSensitive: j.strOrNull('privacyLevel') == 'Sensitive',
      verification: VerificationConfig(
        requiresFin: v.flag('requiresFin'),
        minFiles: v.intOrNull('minFiles') ?? 0,
        maxFiles: v.intOrNull('maxFiles') ?? 0,
        documentHint: v.strOrNull('documentHint'),
        subtypes: v.list('subtypes', (s) => CategorySubtype(s.str('code'), s.str('name'))),
        fields: v.list(
          'fields',
          (f) => VerificationField(
            key: f.str('key'),
            label: f.strOrNull('label') ?? f.str('key'),
            type: f.enumValue('type', FieldType.values, FieldType.text),
            required: f.flag('required'),
            options: f.strings('options'),
          ),
        ),
        validityType: validity?.enumValue('type', ValidityType.values, ValidityType.none) ?? ValidityType.none,
        validityMonth: validity?.intOrNull('month'),
        validityDay: validity?.intOrNull('day'),
        validityMonths: validity?.intOrNull('months'),
      ),
      limits: CategoryLimits(
        perDay: limits.intOrNull('perDay') ?? 0,
        perMonth: limits.intOrNull('perMonth') ?? 0,
        poolAccess: limits.flag('poolAccess'),
        poolSpendPerDayQepik: limits.intOrNull('poolSpendPerDayQepik') ?? 0,
      ),
    );
  }
}
