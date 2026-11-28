import 'dart:async';

import 'package:flutter/material.dart';

import '../../../../core/utils/dates.dart';

/// Rezervin qalan vaxtı (30 dəq.) — hər saniyə yenilənir; bitəndə [onExpired] bir dəfə çağırılır.
class ReservationCountdown extends StatefulWidget {
  const ReservationCountdown({required this.expiresAt, this.onExpired, this.now = DateTime.now, super.key});

  final DateTime expiresAt;
  final VoidCallback? onExpired;
  final DateTime Function() now;

  @override
  State<ReservationCountdown> createState() => _ReservationCountdownState();
}

class _ReservationCountdownState extends State<ReservationCountdown> {
  Timer? _timer;
  bool _fired = false;

  Duration get _left => widget.expiresAt.difference(widget.now().toUtc());

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(seconds: 1), (_) => _tick());
  }

  void _tick() {
    if (!mounted) {
      return;
    }
    setState(() {});
    if (_left <= Duration.zero && !_fired) {
      _fired = true;
      _timer?.cancel();
      widget.onExpired?.call();
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final left = _left;
    final theme = Theme.of(context);
    final expired = left <= Duration.zero;
    return Semantics(
      liveRegion: true,
      child: Column(
        children: [
          Text(expired ? 'Rezervin vaxtı bitdi' : 'Rezerv bitənə qədər', style: theme.textTheme.labelLarge),
          Text(
            BakuTime.countdown(left),
            key: const Key('countdown'),
            style: theme.textTheme.displaySmall?.copyWith(fontFeatures: const [FontFeature.tabularFigures()]),
          ),
        ],
      ),
    );
  }
}
