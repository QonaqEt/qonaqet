import 'package:flutter/material.dart';

import '../../../../core/di/app_scope.dart';
import '../../../../core/utils/dates.dart';
import '../../../../core/widgets/async_view.dart';
import '../../../../core/widgets/qr/qr_code_view.dart';
import '../../domain/entities/claim.dart';
import '../../domain/repositories/social_repository.dart';
import '../widgets/reservation_countdown.dart';

/// Bir claim: rezervdə olanda birdəfəlik QR + qısa kod və 30 dəqiqəlik geri sayım.
class ClaimPage extends StatefulWidget {
  const ClaimPage({required this.claimId, super.key});

  final String claimId;

  @override
  State<ClaimPage> createState() => _ClaimPageState();
}

class _ClaimPageState extends State<ClaimPage> {
  var _version = 0;

  void _refresh() => setState(() => _version++);

  Future<void> _cancel(Claim claim) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Rezerv ləğv edilsin?'),
        content: const Text('Bu pay başqa birinə qalacaq.'),
        actions: [
          TextButton(onPressed: () => Navigator.of(context).pop(false), child: const Text('Xeyr')),
          FilledButton(onPressed: () => Navigator.of(context).pop(true), child: const Text('Ləğv et')),
        ],
      ),
    );
    if (!(ok ?? false) || !mounted) {
      return;
    }
    final messenger = ScaffoldMessenger.of(context);
    try {
      await context.get<SocialRepository>().cancelClaim(claim.id);
      _refresh();
    } on Object catch (e) {
      messenger.showSnackBar(SnackBar(content: Text(errorMessage(e))));
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Ismarlanan')),
        body: AsyncView<Claim>(
          key: ValueKey(_version),
          load: () => context.get<SocialRepository>().claim(widget.claimId),
          builder: (context, claim, _) {
            final theme = Theme.of(context);
            final codes = claim.codes;
            return ListView(
              padding: const EdgeInsets.all(16),
              children: [
                Text(claim.donorDisplayText, style: theme.textTheme.titleMedium, textAlign: TextAlign.center),
                const SizedBox(height: 8),
                Text(claim.title, style: theme.textTheme.headlineSmall, textAlign: TextAlign.center),
                Text(claim.businessName, textAlign: TextAlign.center),
                const SizedBox(height: 16),
                if (claim.isActive && codes != null) ...[
                  ReservationCountdown(expiresAt: claim.expiresAt, onExpired: _refresh),
                  const SizedBox(height: 16),
                  Center(
                    child: SizedBox(width: 220, child: QrCodeView(matrix: codes.qr, semanticLabel: 'Claim QR kodu')),
                  ),
                  const SizedBox(height: 8),
                  SelectableText(
                    codes.shortCode,
                    key: const Key('short-code'),
                    textAlign: TextAlign.center,
                    style: theme.textTheme.headlineMedium,
                  ),
                  const SizedBox(height: 8),
                  const Text('Kassada göstər. Kod bir dəfə istifadə olunur.', textAlign: TextAlign.center),
                  const SizedBox(height: 16),
                  TextButton(onPressed: () => _cancel(claim), child: const Text('Rezervi ləğv et')),
                ] else
                  Text(
                    claim.redeemedAt == null ? claim.statusLabel : '${claim.statusLabel} · ${BakuTime.dateTime(claim.redeemedAt!)}',
                    textAlign: TextAlign.center,
                    style: theme.textTheme.titleMedium,
                  ),
              ],
            );
          },
        ),
      );
}
