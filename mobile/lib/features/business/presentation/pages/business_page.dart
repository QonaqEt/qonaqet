import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/di/app_scope.dart';
import '../../../../core/navigation/app_paths.dart';
import '../../../../core/utils/money.dart';
import '../../../../core/widgets/async_view.dart';
import '../../../leaderboard/domain/entities/leaderboard.dart';
import '../../../leaderboard/domain/repositories/leaderboard_repository.dart';
import '../../../social/domain/repositories/social_repository.dart';
import '../../../verification/domain/eligibility.dart';
import '../../../verification/domain/repositories/category_repository.dart';
import '../../../verification/domain/repositories/verification_repository.dart';
import '../../domain/entities/business.dart';
import '../../domain/repositories/business_repository.dart';

/// Biznes səhifəsi + "ayın ən qonaqpərvəri" nişanı + "Hovuzdan al" uyğunluğu (bir yükləmədə).
final class BusinessPageData {
  const BusinessPageData({required this.page, required this.topOfMonth, required this.canUsePool});

  final BusinessPage page;
  final bool topOfMonth;
  final bool canUsePool;
}

/// Biznes səhifəsi (E15-T03): kataloq qruplarla; "Hədiyyə et", "İsmarla", "Hovuzdan al" (uyğun olduqda);
/// bizneslər lövhəsində ayın #1-i olanda "Bu ayın ən qonaqpərvər biznesi" nişanı.
class BusinessDetailsPage extends StatelessWidget {
  const BusinessDetailsPage({required this.idOrSlug, super.key});

  final String idOrSlug;

  Future<BusinessPageData> _load(BuildContext context) async {
    final businesses = context.get<BusinessRepository>();
    final leaderboard = context.get<LeaderboardRepository>();
    final categories = context.get<CategoryRepository>();
    final verification = context.get<VerificationRepository>();

    final page = await businesses.page(idOrSlug);
    // Nişan və hovuz uyğunluğu ikinci dərəcəlidir: alınmasa səhifə yenə açılır.
    final board = await _optional(() => leaderboard.board(LeaderboardSubject.business, LeaderboardPeriod.month));
    var pool = false;
    if (page.business.acceptsPool) {
      final all = await _optional(categories.list);
      final mine = await _optional(verification.mine);
      pool = all != null && canUsePool(all, mine);
    }
    final first = board?.items.where((i) => i.rank == 1).firstOrNull;
    return BusinessPageData(
      page: page,
      topOfMonth: first != null && (first.slug == page.business.slug || first.slug == page.business.id),
      canUsePool: pool,
    );
  }

  static Future<T?> _optional<T>(Future<T> Function() load) async {
    try {
      return await load();
    } on Object {
      return null;
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(),
    body: AsyncView<BusinessPageData>(
      load: () => _load(context),
      builder: (context, data, _) => _BusinessView(data: data),
    ),
  );
}

class _BusinessView extends StatelessWidget {
  const _BusinessView({required this.data});

  final BusinessPageData data;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final b = data.page.business;
    final groups = data.page.groups;
    return ListView(
      padding: const EdgeInsets.only(bottom: 32),
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(b.name, style: theme.textTheme.headlineLarge),
              const SizedBox(height: 4),
              Text([b.type.label, b.address].where((s) => s.isNotEmpty).join(' · '), style: theme.textTheme.bodyMedium),
              if (data.topOfMonth) ...[const SizedBox(height: 12), const TopBusinessBadge()],
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                children: [
                  if (b.acceptsNetworkVouchers) const Chip(label: Text('Şəbəkə vauçeri qəbul edir')),
                  if (b.acceptsPool) const Chip(label: Text('Hovuzdan qonaqlıq')),
                ],
              ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: 8,
            children: [
              FilledButton.icon(
                icon: const Icon(Icons.card_giftcard),
                label: const Text('Hədiyyə et'),
                onPressed: () => context.push(AppPaths.sendGift(businessId: b.id)),
              ),
              OutlinedButton.icon(
                icon: const Icon(Icons.volunteer_activism_outlined),
                label: const Text('İsmarla'),
                onPressed: () => context.push(AppPaths.treat(businessId: b.id)),
              ),
              if (data.canUsePool)
                OutlinedButton.icon(
                  icon: const Icon(Icons.water_drop_outlined),
                  label: const Text('Hovuzdan al'),
                  onPressed: () => _pickFromPool(context, data.page),
                ),
            ],
          ),
        ),
        if (b.workingHours.isNotEmpty)
          ExpansionTile(
            title: const Text('İş saatları'),
            children: [
              for (final h in b.workingHours)
                ListTile(dense: true, title: Text(h.dayName), trailing: Text('${h.opens}–${h.closes}')),
            ],
          ),
        if (groups.isEmpty) const EmptyNote('Kataloq hələ boşdur.'),
        for (final (name, items) in groups) ...[
          SectionHeader(name),
          for (final item in items) CatalogTile(item: item),
        ],
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 24, 16, 0),
          child: TextButton.icon(
            icon: const Icon(Icons.flag_outlined),
            label: const Text('Şikayət et'),
            onPressed: () => context.push(AppPaths.report(targetType: 'business', targetId: b.id, name: b.name)),
          ),
        ),
      ],
    );
  }

  Future<void> _pickFromPool(BuildContext context, BusinessPage page) async {
    final item = await showModalBottomSheet<CatalogItem>(
      context: context,
      showDragHandle: true,
      builder: (context) => ListView(
        shrinkWrap: true,
        children: [
          const ListTile(title: Text('Nə almaq istəyirsən?'), subtitle: Text('Ödənişi hovuzdakı xeyirxahlar edir.')),
          for (final i in page.catalog)
            ListTile(
              title: Text(i.title),
              trailing: Text(Money.format(i.priceQepik)),
              onTap: () => Navigator.of(context).pop(i),
            ),
        ],
      ),
    );
    if (item == null || !context.mounted) {
      return;
    }
    final messenger = ScaffoldMessenger.of(context);
    try {
      final claim = await context.get<SocialRepository>().claimFromPool(
        businessId: page.business.id,
        catalogItemId: item.id,
      );
      if (context.mounted) {
        await context.push(AppPaths.claim(claim.id));
      }
    } on Object catch (e) {
      messenger.showSnackBar(SnackBar(content: Text(errorMessage(e))));
    }
  }
}

/// "Bu ayın ən qonaqpərvər biznesi" nişanı (Bizneslər lövhəsi, ay, #1).
class TopBusinessBadge extends StatelessWidget {
  const TopBusinessBadge({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(color: theme.colorScheme.secondary, borderRadius: BorderRadius.circular(12)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(Icons.emoji_events, color: theme.colorScheme.onSecondary, size: 20),
          const SizedBox(width: 8),
          Text(
            'Bu ayın ən qonaqpərvər biznesi',
            style: theme.textTheme.labelLarge?.copyWith(color: theme.colorScheme.onSecondary),
          ),
        ],
      ),
    );
  }
}

class CatalogTile extends StatelessWidget {
  const CatalogTile({required this.item, super.key});

  final CatalogItem item;

  @override
  Widget build(BuildContext context) => ListTile(
    title: Text(item.title),
    subtitle: item.description == null ? null : Text(item.description!),
    trailing: Text(Money.format(item.priceQepik), style: Theme.of(context).textTheme.titleSmall),
  );
}
