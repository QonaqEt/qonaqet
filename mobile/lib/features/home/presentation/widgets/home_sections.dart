import 'package:flutter/material.dart';

import '../../../../app/theme/app_theme.dart';
import '../../../../core/navigation/app_paths.dart';
import '../../../../core/utils/dates.dart';
import '../../../../core/utils/money.dart';
import '../../../business/domain/entities/business.dart';
import '../../../leaderboard/domain/entities/leaderboard.dart';
import '../../../social/domain/entities/campaign.dart';
import '../../../social/domain/entities/offer.dart';

class HomeHero extends StatelessWidget {
  const HomeHero({required this.firstName, super.key});

  final String firstName;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final onHero = theme.colorScheme.onPrimary;
    return Container(
      margin: const EdgeInsets.fromLTRB(16, 16, 16, 8),
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(gradient: QonaqetColors.of(context).sunrise, borderRadius: BorderRadius.circular(24)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            firstName.isEmpty ? 'Salam!' : 'Salam, $firstName!',
            style: theme.textTheme.headlineMedium?.copyWith(color: onHero),
          ),
          const SizedBox(height: 4),
          Text('Qonaq et, xoşbəxt et', style: theme.textTheme.bodyLarge?.copyWith(color: onHero)),
        ],
      ),
    );
  }
}

/// Sürətli əməliyyat: ad, ikon və hara aparır.
final class QuickAction {
  const QuickAction(this.label, this.icon, this.path);

  final String label;
  final IconData icon;
  final String path;

  /// Tema backend `GiftTheme` adıdır; "Tələbəyə ısmarla" yalnız kateqoriyanı əvvəlcədən seçir (məntiq kodla budaqlanmır).
  static final all = [
    QuickAction('Dostuna kofe', Icons.local_cafe_outlined, AppPaths.sendGift(theme: 'Thanks')),
    QuickAction('Ailənə yemək', Icons.family_restroom_outlined, AppPaths.sendGift(theme: 'Family')),
    QuickAction('Sevdiyinə sürpriz', Icons.favorite_outline, AppPaths.sendGift(theme: 'Love')),
    QuickAction('Tələbəyə ısmarla', Icons.school_outlined, AppPaths.treat(category: 'student')),
  ];
}

class QuickActions extends StatelessWidget {
  const QuickActions({required this.onSelected, super.key});

  final void Function(String path) onSelected;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 12),
      child: Row(
        children: [
          for (final action in QuickAction.all)
            Expanded(
              child: InkWell(
                borderRadius: BorderRadius.circular(16),
                onTap: () => onSelected(action.path),
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 4),
                  child: Column(
                    children: [
                      CircleAvatar(
                        radius: 26,
                        backgroundColor: theme.colorScheme.surfaceContainerHighest,
                        foregroundColor: theme.colorScheme.primary,
                        child: Icon(action.icon),
                      ),
                      const SizedBox(height: 8),
                      Text(action.label, textAlign: TextAlign.center, style: theme.textTheme.labelMedium, maxLines: 2),
                    ],
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class CampaignCarousel extends StatelessWidget {
  const CampaignCarousel({required this.campaigns, required this.onOpen, super.key});

  final List<Campaign> campaigns;
  final void Function(Campaign campaign) onOpen;

  @override
  Widget build(BuildContext context) => SizedBox(
    height: 170,
    child: PageView.builder(
      controller: PageController(viewportFraction: 0.88),
      itemCount: campaigns.length,
      itemBuilder: (context, i) => CampaignCard(campaign: campaigns[i], onTap: () => onOpen(campaigns[i])),
    ),
  );
}

class CampaignCard extends StatelessWidget {
  const CampaignCard({required this.campaign, required this.onTap, super.key});

  final Campaign campaign;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final ink = theme.colorScheme.onInverseSurface;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 6),
      child: Material(
        borderRadius: BorderRadius.circular(20),
        clipBehavior: Clip.antiAlias,
        child: Ink(
          decoration: BoxDecoration(gradient: QonaqetColors.of(context).together),
          child: InkWell(
            onTap: onTap,
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(campaign.title, style: theme.textTheme.titleMedium?.copyWith(color: ink), maxLines: 2),
                  const SizedBox(height: 4),
                  Expanded(
                    child: Text(
                      campaign.description,
                      style: theme.textTheme.bodySmall?.copyWith(color: ink),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                  ClipRRect(
                    borderRadius: BorderRadius.circular(8),
                    child: LinearProgressIndicator(
                      value: campaign.progress,
                      minHeight: 8,
                      color: theme.colorScheme.secondary,
                      backgroundColor: theme.colorScheme.onInverseSurface.withValues(alpha: 0.25),
                      semanticsLabel: 'Kampaniyanın gedişi',
                      semanticsValue: '${campaign.progressPercent}%',
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    '${Money.format(campaign.raisedQepik)} / ${Money.format(campaign.goalQepik)} · ${BakuTime.date(campaign.endsAt)}-dək',
                    style: theme.textTheme.labelMedium?.copyWith(color: ink),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class NearbyBusinesses extends StatelessWidget {
  const NearbyBusinesses({required this.businesses, required this.onOpen, super.key});

  final List<BusinessSummary> businesses;
  final void Function(BusinessSummary business) onOpen;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return SizedBox(
      height: 118,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        itemCount: businesses.length,
        separatorBuilder: (_, _) => const SizedBox(width: 12),
        itemBuilder: (context, i) {
          final b = businesses[i];
          return SizedBox(
            width: 180,
            child: Card(
              margin: EdgeInsets.zero,
              clipBehavior: Clip.antiAlias,
              child: InkWell(
                onTap: () => onOpen(b),
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(b.name, style: theme.textTheme.titleSmall, maxLines: 1, overflow: TextOverflow.ellipsis),
                      Text(b.type.label, style: theme.textTheme.bodySmall),
                      const Spacer(),
                      if (b.distanceLabel case final d?) Text(d, style: theme.textTheme.labelMedium),
                      Text(b.address, style: theme.textTheme.bodySmall, maxLines: 1, overflow: TextOverflow.ellipsis),
                    ],
                  ),
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}

class ActiveOffers extends StatelessWidget {
  const ActiveOffers({required this.offers, required this.onOpen, super.key});

  final List<Offer> offers;
  final void Function(Offer offer) onOpen;

  @override
  Widget build(BuildContext context) => Column(
    children: [
      for (final o in offers)
        ListTile(
          leading: Icon(Icons.volunteer_activism_outlined, color: Theme.of(context).colorScheme.tertiary),
          title: Text(o.title),
          subtitle: Text([o.businessName, o.typeLabel, ?o.hoursLabel].where((s) => s.isNotEmpty).join(' · ')),
          trailing: Text('${o.available}', style: Theme.of(context).textTheme.titleMedium),
          onTap: () => onOpen(o),
        ),
    ],
  );
}

class TopThree extends StatelessWidget {
  const TopThree({required this.items, super.key});

  final List<LeaderboardItem> items;

  static const medals = ['🥇', '🥈', '🥉'];

  @override
  Widget build(BuildContext context) => Column(
    children: [
      for (final item in items)
        ListTile(
          leading: Text(item.rank <= 3 ? medals[item.rank - 1] : '#${item.rank}', style: const TextStyle(fontSize: 24)),
          title: Text(item.displayName),
          trailing: Text('${item.points} xal', style: Theme.of(context).textTheme.titleSmall),
        ),
    ],
  );
}
