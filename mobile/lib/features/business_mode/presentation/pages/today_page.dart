import 'package:flutter/material.dart';

import '../../../../core/di/app_scope.dart';
import '../../../../core/utils/dates.dart';
import '../../../../core/utils/money.dart';
import '../../../../core/widgets/async_view.dart';
import '../../domain/entities/day_redemptions.dart';
import '../../domain/repositories/business_mode_repository.dart';
import '../widgets/quick_stats.dart';
import '../widgets/source_labels.dart';

/// Bugünkü təhvillər, mənbəyə görə qruplanmış. Kimə/kimdən olduğu göstərilmir — yalnız məhsul, vaxt və dəyər.
class TodayPage extends StatelessWidget {
  const TodayPage({required this.businessId, super.key});

  final String businessId;

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Bugünkü təhvillər')),
    body: AsyncView<DayRedemptions>(
      load: () => context.get<BusinessModeRepository>().today(businessId),
      builder: (context, day, reload) => RefreshIndicator(
        onRefresh: reload,
        child: ListView(
          padding: const EdgeInsets.symmetric(vertical: 16),
          children: [
            Padding(padding: const EdgeInsets.symmetric(horizontal: 16), child: QuickStats(day: day)),
            if (day.truncated)
              const EmptyNote('Bu gün çox təhvil var — siyahının yalnız bir hissəsi göstərilir. Tam hesabat biznes panelindədir.'),
            if (day.items.isEmpty) const EmptyNote('Bu gün hələ təhvil yoxdur.'),
            for (final MapEntry(key: source, value: items) in day.bySource.entries) ...[
              _SourceHeader(total: day.totals.firstWhere((t) => t.source == source)),
              for (final item in items) _ItemTile(item: item),
            ],
          ],
        ),
      ),
    ),
  );
}

class _SourceHeader extends StatelessWidget {
  const _SourceHeader({required this.total});

  final SourceTotal total;

  @override
  Widget build(BuildContext context) => ListTile(
    key: Key('source-${total.source.name}'),
    leading: Icon(sourceIcon(total.source)),
    title: Text(sourceLabel(total.source), style: Theme.of(context).textTheme.titleMedium),
    trailing: Text(total.valueQepik == 0 ? '${total.count}' : '${total.count} · ${Money.format(total.valueQepik)}'),
  );
}

class _ItemTile extends StatelessWidget {
  const _ItemTile({required this.item});

  final DayRedemption item;

  @override
  Widget build(BuildContext context) {
    final time = BakuTime.dateTime(item.at).split(', ').last;
    return ListTile(
      dense: true,
      contentPadding: const EdgeInsets.only(left: 72, right: 16),
      title: Text(item.isReversal ? 'Geri alındı: ${item.title}' : item.title),
      subtitle: Text(item.byMe ? '$time · siz' : time),
      trailing: item.valueQepik == 0 ? null : Text(Money.format(item.valueQepik)),
    );
  }
}
