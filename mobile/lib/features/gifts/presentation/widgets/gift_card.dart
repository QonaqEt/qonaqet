import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/theme/app_theme.dart';
import '../../../../core/di/app_scope.dart';
import '../../../../core/navigation/app_paths.dart';
import '../../../../core/platform/device_location.dart';
import '../../../../core/utils/dates.dart';
import '../../../../core/utils/money.dart';
import '../../../../core/widgets/geo_map.dart';
import '../../../../core/widgets/qr/qr_code_view.dart';
import '../../domain/entities/gift.dart';

Color giftAccent(BuildContext context, GiftTheme theme) =>
    QonaqetColors.of(context).giftThemes[GiftThemeColor.values.byName(theme.name)] ?? Theme.of(context).colorScheme.primary;

/// Hədiyyənin məzmunu və qalığı: `2 / 3 qalıb` və ya vauçer üçün `7,50 ₼ / 20 ₼`.
class GiftContents extends StatelessWidget {
  const GiftContents({required this.kind, required this.scope, required this.items, required this.amountQepik, required this.remainingQepik, super.key});

  final GiftKind kind;
  final GiftScope scope;
  final List<GiftLine> items;
  final int amountQepik;
  final int remainingQepik;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    if (kind == GiftKind.items) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (final line in items)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 2),
              child: Row(
                children: [
                  Expanded(child: Text('${line.qty} × ${line.title}')),
                  Text(
                    line.remainingQty == line.qty ? 'hamısı qalıb' : '${line.remainingQty} / ${line.qty} qalıb',
                    style: theme.textTheme.labelMedium,
                  ),
                ],
              ),
            ),
        ],
      );
    }
    final used = amountQepik - remainingQepik;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(scope == GiftScope.network ? 'Şəbəkə vauçeri' : 'Vauçer', style: theme.textTheme.labelLarge),
        Text(
          'Qalıq: ${Money.format(remainingQepik)} / ${Money.format(amountQepik)}',
          key: const Key('voucher-remaining'),
          style: theme.textTheme.titleLarge,
        ),
        if (used > 0) Text('İstifadə olunub: ${Money.format(used)}', style: theme.textTheme.bodySmall),
        const SizedBox(height: 6),
        LinearProgressIndicator(value: amountQepik == 0 ? 0 : remainingQepik / amountQepik, minHeight: 6),
      ],
    );
  }
}

/// Alınan hədiyyə kartı: tema, göndərən, mesaj, məzmun/qalıq, QR + qısa kod, xəritə, müddət.
class ReceivedGiftCard extends StatelessWidget {
  const ReceivedGiftCard({required this.gift, this.showCodes = true, this.showMap = true, super.key});

  final PublicGift gift;
  final bool showCodes;
  final bool showMap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final accent = giftAccent(context, gift.theme);
    final codes = gift.codes;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            color: theme.colorScheme.surfaceContainerHighest,
            border: Border(left: BorderSide(color: accent, width: 6)),
            borderRadius: BorderRadius.circular(16),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('${gift.theme.emoji} ${gift.theme.label}', style: theme.textTheme.labelLarge),
              const SizedBox(height: 8),
              Text('${gift.senderName} sənə hədiyyə göndərdi', style: theme.textTheme.headlineSmall),
              if (gift.message case final message? when message.isNotEmpty) ...[
                const SizedBox(height: 8),
                Text('“$message”', style: theme.textTheme.bodyLarge),
              ],
              const SizedBox(height: 16),
              GiftContents(
                kind: gift.kind,
                scope: gift.scope,
                items: gift.items,
                amountQepik: gift.amountQepik,
                remainingQepik: gift.remainingQepik,
              ),
              const SizedBox(height: 12),
              Text(
                gift.isRedeemable ? 'Son istifadə: ${BakuTime.date(gift.expiresAt)}' : gift.status.label,
                style: theme.textTheme.labelMedium,
              ),
            ],
          ),
        ),
        if (showCodes && codes != null && gift.isRedeemable) ...[
          const SizedBox(height: 16),
          Text('Kassada göstər', style: theme.textTheme.titleMedium, textAlign: TextAlign.center),
          const SizedBox(height: 8),
          Center(
            child: SizedBox(
              width: 220,
              child: QrCodeView(matrix: codes.qr, semanticLabel: 'Hədiyyənin QR kodu'),
            ),
          ),
          const SizedBox(height: 8),
          SelectableText(
            _formatCode(codes.shortCode),
            key: const Key('short-code'),
            textAlign: TextAlign.center,
            style: theme.textTheme.headlineMedium,
          ),
        ],
        if (showMap && gift.businesses.isNotEmpty) ...[
          const SizedBox(height: 16),
          Text(gift.scope == GiftScope.network ? 'Harada istifadə etmək olar' : 'Harada', style: theme.textTheme.titleMedium),
          const SizedBox(height: 8),
          SizedBox(
            height: 200,
            child: ClipRRect(
              borderRadius: BorderRadius.circular(16),
              child: context.get<MapRenderer>().build(
                context,
                center: GeoPoint(gift.businesses.first.latitude, gift.businesses.first.longitude),
                zoom: 14,
                pins: [
                  for (final b in gift.businesses)
                    MapPin(id: b.id, point: GeoPoint(b.latitude, b.longitude), title: b.name, subtitle: b.address),
                ],
                onOpen: (id) => context.push(AppPaths.business(gift.businesses.firstWhere((b) => b.id == id).slug)),
              ),
            ),
          ),
          for (final b in gift.businesses.take(5))
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: const Icon(Icons.place_outlined),
              title: Text(b.name),
              subtitle: Text(b.address),
              onTap: () => context.push(AppPaths.business(b.slug)),
            ),
        ],
      ],
    );
  }

  /// `K7QM2XRB` → `K7QM-2XRB` (oxumaq asan olsun).
  static String _formatCode(String code) =>
      code.length == 8 ? '${code.substring(0, 4)}-${code.substring(4)}' : code;
}
