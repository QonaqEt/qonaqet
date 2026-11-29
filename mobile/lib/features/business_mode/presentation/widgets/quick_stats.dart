import 'package:flutter/material.dart';

import '../../../../core/utils/money.dart';
import '../../domain/entities/day_redemptions.dart';

/// Sürətli statistika: bugünkü təhvil sayı və dəyəri (pulsuz gündəlik/askıda təhvillər dəyərsiz sayılır).
class QuickStats extends StatelessWidget {
  const QuickStats({required this.day, super.key});

  final DayRedemptions day;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    Widget tile(String value, String label, Key key) => Expanded(
      child: Column(
        children: [
          Text(value, key: key, style: theme.textTheme.headlineMedium),
          Text(label, style: theme.textTheme.bodySmall),
        ],
      ),
    );
    return Row(
      children: [
        tile('${day.count}', 'təhvil', const Key('stats-count')),
        tile(Money.format(day.valueQepik), 'dəyər', const Key('stats-value')),
      ],
    );
  }
}
