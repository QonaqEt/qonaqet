import '../errors/api_exception.dart';

/// Backend JSON cavablarının əl ilə oxunması (CLAUDE.md → own mapping). Gözlənilən tip deyilsə
/// [UnexpectedResponseException] atılır — UI ümumi "gözlənilməz cavab" mesajı göstərir.
typedef Json = Map<String, Object?>;

Json asJson(Object? value) => value is Map<String, Object?> ? value : throw const UnexpectedResponseException(200);

List<T> asList<T>(Object? value, T Function(Json json) map) {
  if (value is! List) {
    throw const UnexpectedResponseException(200);
  }
  return [for (final item in value) map(asJson(item))];
}

/// `PagedResult<T>` (`{items, total}`) və ya sadə massiv.
List<T> asItems<T>(Object? value, T Function(Json json) map) =>
    value is Map<String, Object?> ? asList(value['items'], map) : asList(value, map);

extension JsonRead on Json {
  String str(String key) => this[key] is String ? this[key]! as String : throw const UnexpectedResponseException(200);

  String? strOrNull(String key) => this[key] is String ? this[key]! as String : null;

  int integer(String key) =>
      this[key] is num ? (this[key]! as num).toInt() : throw const UnexpectedResponseException(200);

  int? intOrNull(String key) => this[key] is num ? (this[key]! as num).toInt() : null;

  double number(String key) =>
      this[key] is num ? (this[key]! as num).toDouble() : throw const UnexpectedResponseException(200);

  double? numberOrNull(String key) => this[key] is num ? (this[key]! as num).toDouble() : null;

  bool flag(String key, {bool fallback = false}) => this[key] is bool ? this[key]! as bool : fallback;

  DateTime date(String key) => dateOrNull(key) ?? (throw const UnexpectedResponseException(200));

  DateTime? dateOrNull(String key) {
    final value = this[key];
    return value is String ? DateTime.tryParse(value)?.toUtc() : null;
  }

  Json obj(String key) => asJson(this[key]);

  Json? objOrNull(String key) => this[key] is Map<String, Object?> ? this[key]! as Json : null;

  List<T> list<T>(String key, T Function(Json json) map) => this[key] == null ? <T>[] : asList(this[key], map);

  List<String> strings(String key) => [if (this[key] case final List<Object?> items) ...items.whereType<String>()];

  /// Backend enum-u (`JsonStringEnumConverter`, PascalCase) → Dart enum (camelCase adı ilə). Naməlum → [fallback].
  T enumValue<T extends Enum>(String key, List<T> values, T fallback) => parseEnum(strOrNull(key), values, fallback);
}

T parseEnum<T extends Enum>(String? raw, List<T> values, T fallback) {
  if (raw == null || raw.isEmpty) {
    return fallback;
  }
  final name = raw[0].toLowerCase() + raw.substring(1);
  for (final v in values) {
    if (v.name == name) {
      return v;
    }
  }
  return fallback;
}

/// Dart enum → backend enum adı (`justBecause` → `JustBecause`).
String enumWire(Enum value) => value.name[0].toUpperCase() + value.name.substring(1);
