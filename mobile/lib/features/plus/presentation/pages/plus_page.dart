import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../../core/di/app_scope.dart';
import '../../../../core/utils/dates.dart';
import '../../../../core/widgets/async_view.dart';
import '../../domain/entities/coupon.dart';
import '../../domain/repositories/plus_repository.dart';

/// QONAQET Plus: brend partnyorlarının kuponları, kodun açılması və kopyalanması.
class PlusPage extends StatelessWidget {
  const PlusPage({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('QONAQET Plus')),
        body: AsyncView<List<Coupon>>(
          load: () => context.get<PlusRepository>().coupons(),
          builder: (context, coupons, reload) => RefreshIndicator(
            onRefresh: reload,
            child: coupons.isEmpty
                ? ListView(children: const [EmptyNote('Hazırda sənin üçün kupon yoxdur. Tezliklə yeniləri gələcək.')])
                : ListView(
                    padding: const EdgeInsets.all(16),
                    children: [for (final c in coupons) _CouponCard(coupon: c)],
                  ),
          ),
        ),
      );
}

class _CouponCard extends StatefulWidget {
  const _CouponCard({required this.coupon});

  final Coupon coupon;

  @override
  State<_CouponCard> createState() => _CouponCardState();
}

class _CouponCardState extends State<_CouponCard> {
  late final _codes = [...widget.coupon.myCodes];
  late bool _canReveal = widget.coupon.canReveal;
  bool _busy = false;

  Future<void> _reveal() async {
    setState(() => _busy = true);
    final messenger = ScaffoldMessenger.of(context);
    try {
      final r = await context.get<PlusRepository>().reveal(widget.coupon.id);
      setState(() {
        if (!_codes.contains(r.code)) {
          _codes.add(r.code);
        }
        _canReveal = widget.coupon.codeType == CouponCodeType.shared || r.revealedCount < r.perUserLimit;
      });
    } on Object catch (e) {
      messenger.showSnackBar(SnackBar(content: Text(errorMessage(e))));
    } finally {
      if (mounted) {
        setState(() => _busy = false);
      }
    }
  }

  Future<void> _copy(String code) async {
    final messenger = ScaffoldMessenger.of(context);
    await Clipboard.setData(ClipboardData(text: code));
    messenger.showSnackBar(const SnackBar(content: Text('Kod kopyalandı')));
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final c = widget.coupon;
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(c.brandName, style: theme.textTheme.labelLarge),
            Text(c.title, style: theme.textTheme.titleLarge),
            if (c.description case final d? when d.isNotEmpty) Text(d),
            const SizedBox(height: 4),
            Text('${BakuTime.date(c.validUntil)}-dək', style: theme.textTheme.bodySmall),
            for (final code in _codes)
              ListTile(
                contentPadding: EdgeInsets.zero,
                title: SelectableText(code, style: theme.textTheme.titleMedium),
                trailing: IconButton(tooltip: 'Kopyala', icon: const Icon(Icons.copy), onPressed: () => _copy(code)),
              ),
            if (_canReveal && !(c.codeType == CouponCodeType.shared && _codes.isNotEmpty))
              Align(
                alignment: Alignment.centerRight,
                child: FilledButton.tonal(onPressed: _busy ? null : _reveal, child: const Text('Kodu göstər')),
              ),
          ],
        ),
      ),
    );
  }
}
