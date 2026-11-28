import '../../../../core/network/api_client.dart';
import '../../../../core/network/json.dart';
import '../../domain/entities/category.dart';
import '../../domain/repositories/category_repository.dart';
import '../dtos/category_dtos.dart';

/// Kateqoriyalar nadir dəyişir: sessiya ərzində bir dəfə yüklənir, xəta olsa növbəti çağırış yenidən cəhd edir.
final class ApiCategoryRepository implements CategoryRepository {
  ApiCategoryRepository(this._api);

  final ApiClient _api;
  Future<List<TreatCategory>>? _cache;

  @override
  Future<List<TreatCategory>> list() => _cache ??= _load().catchError((Object e) {
    _cache = null;
    throw e;
  });

  Future<List<TreatCategory>> _load() async {
    final items = asItems(await _api.get('categories', auth: false), CategoryDtos.category)
        .where((c) => c.isActive)
        .toList()
      ..sort((a, b) => a.sortOrder.compareTo(b.sortOrder));
    return items;
  }
}
