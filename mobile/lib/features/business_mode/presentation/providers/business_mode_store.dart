import 'package:flutter/foundation.dart';

import '../../domain/entities/staff_business.dart';
import '../../domain/repositories/business_mode_repository.dart';

/// Biznes rejiminin vəziyyəti: aktorun aktiv biznesləri və seçilmiş biznes (şəbəkə sahibi üçün dəyişdirici).
/// Seçim yalnız yaddaşdadır; çıxışda [reset] olunur.
class BusinessModeStore extends ChangeNotifier {
  BusinessModeStore(this._repository);

  final BusinessModeRepository _repository;

  List<StaffBusiness>? _businesses;
  String? _selectedId;
  Object? error;
  bool _loading = false;

  /// `null` — hələ yüklənməyib.
  List<StaffBusiness>? get businesses => _businesses;

  bool get loading => _loading;

  StaffBusiness? get selected {
    final list = _businesses;
    if (list == null || list.isEmpty) {
      return null;
    }
    return list.firstWhere((b) => b.id == _selectedId, orElse: () => list.first);
  }

  /// Bir neçə aktiv biznes varsa dəyişdirici göstərilir.
  bool get hasChoice => (_businesses?.length ?? 0) > 1;

  Future<void> load({bool force = false}) async {
    if (_loading || (_businesses != null && !force)) {
      return;
    }
    _loading = true;
    error = null;
    notifyListeners();
    try {
      final all = await _repository.myBusinesses();
      _businesses = [for (final b in all) if (b.isActive) b];
      if (_selectedId != null && !_businesses!.any((b) => b.id == _selectedId)) {
        _selectedId = null;
      }
    } on Object catch (e) {
      error = e;
    } finally {
      _loading = false;
      notifyListeners();
    }
  }

  void select(String businessId) {
    if (_selectedId == businessId) {
      return;
    }
    _selectedId = businessId;
    notifyListeners();
  }

  void reset() {
    _businesses = null;
    _selectedId = null;
    error = null;
    notifyListeners();
  }
}
