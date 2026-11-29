import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/di/app_scope.dart';
import '../../../../core/navigation/app_paths.dart';
import '../../../../core/widgets/async_view.dart';
import '../../domain/entities/leaderboard.dart';
import '../../domain/entities/my_score.dart';
import '../../domain/repositories/leaderboard_repository.dart';

/// "Reytinq": İnsanlar · Bizneslər · Şirkətlər, həftə/ay/bütün zamanlar, "Sizin yeriniz", səviyyə və nişanlar.
/// Lövhə yalnız ad və xal göstərir — nə ısmarlandığı, kimə və sensitiv kateqoriyalar heç vaxt.
class LeaderboardPage extends StatefulWidget {
  const LeaderboardPage({super.key});

  @override
  State<LeaderboardPage> createState() => _LeaderboardPageState();
}

class _LeaderboardPageState extends State<LeaderboardPage> {
  var _subject = LeaderboardSubject.user;
  var _period = LeaderboardPeriod.month;

  @override
  Widget build(BuildContext context) {
    final repo = context.get<LeaderboardRepository>();
    return Scaffold(
      appBar: AppBar(title: const Text('Reytinq')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          AsyncView<MyScore>(compact: true, load: repo.myScore, builder: (context, score, _) => MyLevelCard(score: score)),
          const SizedBox(height: 16),
          SegmentedButton<LeaderboardSubject>(
            segments: [for (final s in LeaderboardSubject.values) ButtonSegment(value: s, label: Text(s.label))],
            selected: {_subject},
            onSelectionChanged: (s) => setState(() => _subject = s.first),
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            children: [
              for (final p in LeaderboardPeriod.values)
                ChoiceChip(label: Text(p.label), selected: p == _period, onSelected: (_) => setState(() => _period = p)),
            ],
          ),
          const SizedBox(height: 8),
          AsyncView<Leaderboard>(
            key: ValueKey((_subject, _period)),
            compact: true,
            load: () => repo.board(_subject, _period),
            builder: (context, board, _) => _Board(board: board),
          ),
        ],
      ),
    );
  }
}

class _Board extends StatelessWidget {
  const _Board({required this.board});

  final Leaderboard board;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final rank = board.myRank;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (rank != null)
          Card(
            color: theme.colorScheme.secondaryContainer,
            child: ListTile(
              title: Text('Sizin yeriniz: #$rank', key: const Key('my-rank')),
              trailing: Text('${board.myPoints ?? 0} xal'),
            ),
          ),
        if (board.items.isEmpty)
          const EmptyNote('Bu dövrdə hələ heç kim yoxdur. İlk sən ol!')
        else
          for (final item in board.items)
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: CircleAvatar(child: Text(switch (item.rank) { 1 => '🥇', 2 => '🥈', 3 => '🥉', _ => '${item.rank}' })),
              title: Text(item.displayName),
              trailing: Text('${item.points} xal', style: theme.textTheme.labelLarge),
              onTap: item.slug == null ? null : () => context.push(AppPaths.business(item.slug!)),
            ),
      ],
    );
  }
}

/// Səviyyə və növbəti səviyyəyə tərəqqi, dövr xalları və nişanlar.
class MyLevelCard extends StatelessWidget {
  const MyLevelCard({required this.score, super.key});

  final MyScore score;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final next = score.nextLevel;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Səviyyən', style: theme.textTheme.labelLarge),
            Text(score.level.name, key: const Key('level'), style: theme.textTheme.headlineSmall),
            const SizedBox(height: 8),
            TweenAnimationBuilder<double>(
              tween: Tween(begin: 0, end: score.progress),
              duration: const Duration(milliseconds: 600),
              builder: (_, value, _) => LinearProgressIndicator(value: value, minHeight: 8),
            ),
            const SizedBox(height: 4),
            Text(
              next == null ? 'Ən yüksək səviyyədəsən 🎉' : '${next.name} səviyyəsinə ${score.pointsToNextLevel} xal qalıb',
              style: theme.textTheme.bodySmall,
            ),
            const SizedBox(height: 8),
            Text('Həftə: ${score.week} · Ay: ${score.month} · Cəmi: ${score.allTime} xal'),
            if (score.badges.isNotEmpty) ...[
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                runSpacing: 4,
                children: [
                  for (final b in score.badges)
                    Chip(avatar: Text(b.type.emoji), label: Text('${b.type.label} · ${b.periodKey}')),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }
}
