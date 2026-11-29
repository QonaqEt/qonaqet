import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/di/app_scope.dart';
import '../../../../core/navigation/app_paths.dart';
import '../../../../core/utils/dates.dart';
import '../../../../core/widgets/async_view.dart';
import '../../domain/entities/category.dart';
import '../../domain/entities/my_verifications.dart';
import '../../domain/repositories/category_repository.dart';
import '../../domain/repositories/verification_repository.dart';

final class StatusData {
  const StatusData(this.categories, this.mine);

  final List<TreatCategory> categories;
  final MyVerifications mine;
}

/// "Status": hər kateqoriya üçün vəziyyət — hamıya açıq, təsdiqlənib, gözləmədə, rədd edilib (səbəb + yenidən müraciət).
/// Siyahı və tələblər tamamilə `GET categories`-dən gəlir; kateqoriyaya xas ekran yoxdur.
class StatusPage extends StatelessWidget {
  const StatusPage({super.key});

  Future<StatusData> _load(BuildContext context) async {
    final categories = context.get<CategoryRepository>().list();
    final mine = context.get<VerificationRepository>().mine();
    return StatusData(await categories, await mine);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Status')),
        body: AsyncView<StatusData>(
          load: () => _load(context),
          builder: (context, data, reload) => RefreshIndicator(
            onRefresh: reload,
            child: ListView(
              padding: const EdgeInsets.symmetric(vertical: 8),
              children: [
                const Padding(
                  padding: EdgeInsets.fromLTRB(16, 8, 16, 8),
                  child: Text(
                    'Statusun təsdiqlənəndə sənə ısmarlanan təkliflərdən və hovuzlardan istifadə edə bilərsən. '
                    'Sənədlərin yalnız yoxlama üçün istifadə olunur.',
                  ),
                ),
                for (final c in data.categories) _CategoryTile(category: c, mine: data.mine, onChanged: reload),
              ],
            ),
          ),
        ),
      );
}

class _CategoryTile extends StatelessWidget {
  const _CategoryTile({required this.category, required this.mine, required this.onChanged});

  final TreatCategory category;
  final MyVerifications mine;
  final Future<void> Function() onChanged;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final c = category;
    final verified = mine.verified.where((v) => v.categoryId == c.id && v.isValid).firstOrNull;
    final latest = mine.latestRequest(c.id);
    Future<void> apply() async {
      await context.push(AppPaths.verification(c.id));
      await onChanged();
    }

    final (String status, Widget? action) = switch ((c.isOpen, verified, latest?.status)) {
      (true, _, _) => ('Hamı üçün açıqdır', null),
      (_, final VerifiedCategory v?, _) => (
          v.validUntil == null ? 'Təsdiqlənib' : 'Təsdiqlənib · ${BakuTime.date(v.validUntil!)}-dək',
          TextButton(onPressed: apply, child: const Text('Yenilə')),
        ),
      (_, _, VerificationStatus.pending) => ('Yoxlanılır', null),
      (_, _, VerificationStatus.rejected) => (
          'Rədd edilib',
          FilledButton.tonal(onPressed: apply, child: const Text('Yenidən müraciət et')),
        ),
      _ => ('Təsdiqlənməyib', FilledButton.tonal(onPressed: apply, child: const Text('Təsdiq et'))),
    };
    final reason = latest?.status == VerificationStatus.rejected && verified == null ? latest?.rejectReason : null;
    return Card(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(c.name, style: theme.textTheme.titleMedium),
            if (c.description case final d? when d.isNotEmpty) Text(d, style: theme.textTheme.bodySmall),
            const SizedBox(height: 8),
            Text(status, style: theme.textTheme.labelLarge),
            if (reason != null && reason.isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(top: 4),
                child: Text('Səbəb: $reason', style: TextStyle(color: theme.colorScheme.error)),
              ),
            if (action != null) Align(alignment: Alignment.centerRight, child: action),
          ],
        ),
      ),
    );
  }
}
