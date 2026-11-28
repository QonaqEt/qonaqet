import 'entities/category.dart';
import 'entities/my_verifications.dart';

/// İstifadəçinin uyğun olduğu kateqoriyalar: açıq olanlar + etibarlı təsdiqi olanlar (CLAUDE.md → users).
/// Yalnız kateqoriya sənədindəki bayraqlara baxılır, koda yox.
List<TreatCategory> eligibleCategories(List<TreatCategory> categories, MyVerifications? mine) => [
  for (final c in categories)
    if (c.isOpen || (mine?.isVerified(c.id) ?? false)) c,
];

/// "Hovuzdan al" yalnız `poolAccess` olan uyğun kateqoriya varsa.
bool canUsePool(List<TreatCategory> categories, MyVerifications? mine) =>
    eligibleCategories(categories, mine).any((c) => c.limits.poolAccess);
