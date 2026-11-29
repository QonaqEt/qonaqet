import 'category.dart';

/// Yüklənəcək sənəd (yaddaşda; loglanmır).
final class VerificationDocument {
  const VerificationDocument({required this.name, required this.mimeType, required this.bytes});

  final String name;
  final String mimeType;
  final List<int> bytes;
}

/// `POST verification` müraciəti. [fin] xam halda yalnız sorğuda gedir; serverdə HMAC hash-ə çevrilir.
final class VerificationSubmission {
  const VerificationSubmission({
    required this.categoryId,
    this.subtype,
    this.fields = const {},
    this.fin,
    this.documents = const [],
  });

  final String categoryId;
  final String? subtype;
  final Map<String, String> fields;
  final String? fin;
  final List<VerificationDocument> documents;

  /// FIN heç vaxt mətn təsvirinə düşməsin (log, xəta mesajı).
  @override
  String toString() => 'VerificationSubmission($categoryId, files: ${documents.length})';
}

/// Backend `VerificationRules` + `FilePolicy.Documents` ilə eyni yoxlamalar — sahələr kateqoriya sənədindən gəlir.
abstract final class VerificationRules {
  static const finLength = 7;
  static const textMaxLength = 200;
  static const maxFileBytes = 5 * 1024 * 1024;
  static const allowedMimeTypes = ['application/pdf', 'image/jpeg', 'image/png'];

  static final _fin = RegExp(r'^[0-9A-Z]{7}$');
  static final _date = RegExp(r'^\d{4}-\d{2}-\d{2}$');

  /// Böyük hərfə çevrilmiş FIN və ya düzgün deyilsə `null`.
  static String? normalizeFin(String? fin) {
    final value = fin?.trim().toUpperCase();
    return value != null && _fin.hasMatch(value) ? value : null;
  }

  static String? fieldError(VerificationField field, String? value) {
    final v = value?.trim() ?? '';
    if (v.isEmpty) {
      return field.required ? '"${field.label}" sahəsi məcburidir.' : null;
    }
    final ok = switch (field.type) {
      FieldType.text => v.length <= textMaxLength,
      FieldType.select => field.options.contains(v),
      FieldType.date => _date.hasMatch(v) && DateTime.tryParse(v) != null,
    };
    return ok ? null : '"${field.label}" sahəsinin dəyəri düzgün deyil.';
  }

  /// Fayl tipi və ölçüsü; `null` → qəbul olunur.
  static String? documentError(String mimeType, int sizeBytes) {
    if (!allowedMimeTypes.contains(mimeType.toLowerCase())) {
      return 'Yalnız PDF, JPG və ya PNG fayl yükləmək olar.';
    }
    if (sizeBytes <= 0 || sizeBytes > maxFileBytes) {
      return 'Fayl 5 MB-dan böyük olmamalıdır.';
    }
    return null;
  }

  static String? countError(VerificationConfig config, int count) => count < config.minFiles || count > config.maxFiles
      ? (config.minFiles == config.maxFiles
          ? '${config.minFiles} sənəd yükləyin.'
          : '${config.minFiles}–${config.maxFiles} sənəd yükləyin.')
      : null;
}
