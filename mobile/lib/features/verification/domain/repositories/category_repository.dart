import '../entities/category.dart';

abstract interface class CategoryRepository {
  /// Aktiv kateqoriyalar `sortOrder` sırası ilə (`GET categories`).
  Future<List<TreatCategory>> list();
}
