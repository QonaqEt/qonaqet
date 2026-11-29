import 'package:flutter/material.dart';
import 'package:share_sheet/share_sheet.dart';

import '../../../../core/di/app_scope.dart';
import '../../../../core/utils/dates.dart';
import '../../../../core/utils/money.dart';
import '../../../../core/widgets/async_view.dart';
import '../../domain/entities/gift.dart';
import '../../domain/repositories/gift_repository.dart';
import 'gift_card.dart';

/// Göndərilən hədiyyə: status zaman xətti, ləğv (hələ çatdırılmayıbsa) və linkin yenidən verilməsi.
class SentGiftView extends StatefulWidget {
  const SentGiftView({required this.gift, super.key});

  final SentGift gift;

  @override
  State<SentGiftView> createState() => _SentGiftViewState();
}

class _SentGiftViewState extends State<SentGiftView> {
  late SentGift _gift = widget.gift;
  Uri? _link;
  bool _busy = false;

  Future<void> _run(Future<void> Function(GiftRepository gifts) action) async {
    setState(() => _busy = true);
    final messenger = ScaffoldMessenger.of(context);
    try {
      await action(context.get<GiftRepository>());
    } on Object catch (e) {
      messenger.showSnackBar(SnackBar(content: Text(errorMessage(e))));
    } finally {
      if (mounted) {
        setState(() => _busy = false);
      }
    }
  }

  Future<void> _cancel() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Hədiyyə ləğv edilsin?'),
        content: const Text('Hədiyyə göndərilməyəcək və ödənilən məbləğ tam geri qaytarılacaq.'),
        actions: [
          TextButton(onPressed: () => Navigator.of(context).pop(false), child: const Text('Xeyr')),
          FilledButton(onPressed: () => Navigator.of(context).pop(true), child: const Text('Ləğv et')),
        ],
      ),
    );
    if (ok ?? false) {
      await _run((gifts) async {
        final updated = await gifts.cancel(_gift.id);
        if (mounted) {
          setState(() => _gift = updated);
        }
      });
    }
  }

  Future<void> _reissue() => _run((gifts) async {
    final link = _gift.canTakeLink ? await gifts.shareLink(_gift.id) : await gifts.reissueLink(_gift.id);
    if (mounted) {
      setState(() => _link = link);
    }
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final g = _gift;
    final link = _link;
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text('${g.theme.emoji} ${g.recipientName} üçün', style: theme.textTheme.headlineSmall),
        if (g.recipientEmail case final email?) Text(email, style: theme.textTheme.bodyMedium),
        const SizedBox(height: 12),
        GiftContents(kind: g.kind, scope: g.scope, items: g.items, amountQepik: g.amountQepik, remainingQepik: g.remainingQepik),
        if (g.refundedQepik > 0) Text('Geri qaytarılıb: ${Money.format(g.refundedQepik)}'),
        const SizedBox(height: 16),
        Text('Status: ${g.status.label}', style: theme.textTheme.titleMedium),
        GiftTimeline(gift: g),
        const SizedBox(height: 16),
        if (link != null) ...[
          SelectableText(link.toString(), key: const Key('share-link')),
          const SizedBox(height: 8),
          FilledButton.icon(
            icon: const Icon(Icons.share),
            label: const Text('Paylaş'),
            onPressed: () => context.get<ShareSheet>().share('${g.recipientName}, sənə QONAQET-dən hədiyyə var 🎁', link: link),
          ),
          const SizedBox(height: 8),
        ],
        if (g.canTakeLink || g.canReissueLink)
          OutlinedButton.icon(
            icon: const Icon(Icons.link),
            label: Text(g.canTakeLink ? 'Linki al' : 'Linki yenidən ver'),
            onPressed: _busy ? null : _reissue,
          ),
        if (g.canReissueLink && !g.canTakeLink)
          Padding(
            padding: const EdgeInsets.only(top: 4),
            child: Text('Yeni link verildikdə köhnəsi dərhal işləməz olur.', style: theme.textTheme.bodySmall),
          ),
        if (g.canCancel) ...[
          const SizedBox(height: 8),
          TextButton.icon(
            icon: const Icon(Icons.cancel_outlined),
            label: const Text('Hədiyyəni ləğv et'),
            onPressed: _busy ? null : _cancel,
          ),
        ],
      ],
    );
  }
}

/// Status zaman xətti: yaradıldı → ödənildi → çatdırıldı → baxıldı → istifadə olundu (və ya son vəziyyət).
class GiftTimeline extends StatelessWidget {
  const GiftTimeline({required this.gift, super.key});

  final SentGift gift;

  @override
  Widget build(BuildContext context) {
    final g = gift;
    final used = g.status == GiftStatus.partiallyRedeemed || g.status == GiftStatus.redeemed;
    final steps = <(String, DateTime?, bool)>[
      ('Yaradıldı', g.createdAt, true),
      ('Ödənildi', g.paidAt, g.paidAt != null),
      (
        g.deliveredAt == null ? 'Çatdırılacaq: ${BakuTime.dateTime(g.deliverAt)}' : 'Çatdırıldı',
        g.deliveredAt,
        g.deliveredAt != null,
      ),
      ('Baxıldı', g.openedAt, g.openedAt != null),
      (g.status == GiftStatus.partiallyRedeemed ? 'Qismən istifadə olunub' : 'İstifadə olundu', null, used),
      if (g.status case GiftStatus.expired || GiftStatus.refunded || GiftStatus.cancelled) (g.status.label, null, true),
    ];
    return Column(
      children: [
        for (final (label, at, done) in steps)
          ListTile(
            dense: true,
            contentPadding: EdgeInsets.zero,
            leading: Icon(
              done ? Icons.check_circle : Icons.radio_button_unchecked,
              color: done ? Theme.of(context).colorScheme.tertiary : null,
            ),
            title: Text(label),
            trailing: at == null ? null : Text(BakuTime.dateTime(at)),
          ),
      ],
    );
  }
}
