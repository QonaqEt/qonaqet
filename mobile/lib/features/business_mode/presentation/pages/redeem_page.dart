import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../../core/di/app_scope.dart';
import '../../../../core/errors/api_exception.dart';
import '../../../../core/network/idempotency_key.dart';
import '../../../../core/utils/dates.dart';
import '../../../../core/utils/money.dart';
import '../../domain/entities/redemption.dart';
import '../../domain/repositories/business_mode_repository.dart';
import '../widgets/redemption_error_view.dart';

/// `/biz/redeem`-in `extra`-sı: kod URL-ə düşmür (bearer).
final class RedeemRequest {
  const RedeemRequest({required this.businessId, required this.code});

  final String businessId;
  final String code;
}

/// Skan/kod → önizləmə → seçim → təhvil → nəticə. Seçim default olaraq hamısıdır (məhsulda bütün qalan sətirlər, vauçerdə bütün
/// qalıq), ona görə adi halda skandan sonra bir toxunuş kifayətdir; qismən təhvil üçün işçi miqdarı/məbləği azaldır.
class RedeemPage extends StatefulWidget {
  const RedeemPage({required this.request, super.key});

  final RedeemRequest request;

  @override
  State<RedeemPage> createState() => _RedeemPageState();
}

class _RedeemPageState extends State<RedeemPage> {
  late final BusinessModeRepository _repo = context.get<BusinessModeRepository>();
  final _amount = TextEditingController();

  RedemptionPreview? _preview;
  RedemptionPreview? _result;
  Object? _error;
  bool _busy = true;
  String? _amountError;
  final _qty = <String, int>{};

  /// Eyni seçimin təkrar göndərilməsi (şəbəkə qırılanda) eyni açarla gedir; seçim dəyişəndə yenilənir.
  String _key = newIdempotencyKey();

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _amount.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final p = await _repo.preview(widget.request.businessId, widget.request.code);
      if (!mounted) return;
      setState(() {
        _preview = p;
        _qty
          ..clear()
          ..addAll({for (final l in p.gift?.lines ?? const <RedeemableLine>[]) l.catalogItemId: l.remainingQty});
        if (p.gift case final g? when !g.isItems) {
          _amount.text = _amountText(g.remainingQepik);
        }
        _key = newIdempotencyKey();
      });
    } on Object catch (e) {
      if (mounted) setState(() => _error = e);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  static String _amountText(int qepik) =>
      qepik % 100 == 0 ? '${qepik ~/ 100}' : '${qepik ~/ 100},${(qepik % 100).toString().padLeft(2, '0')}';

  RedemptionSelection? _selection(RedemptionPreview p) {
    final gift = p.gift;
    if (gift == null) {
      return const RedemptionSelection.none();
    }
    if (gift.isItems) {
      return _qty.values.any((q) => q > 0) ? RedemptionSelection.lines({..._qty}) : null;
    }
    final amount = Money.parse(_amount.text);
    return amount == null || amount <= 0 || amount > gift.remainingQepik ? null : RedemptionSelection.amount(amount);
  }

  Future<void> _redeem(RedemptionPreview p) async {
    final selection = _selection(p);
    if (selection == null) {
      setState(() => _amountError = p.gift?.isItems ?? false
          ? 'Ən azı bir məhsul seçin.'
          : 'Məbləğ 0-dan böyük və qalıqdan (${Money.format(p.gift!.remainingQepik)}) çox olmamalıdır.');
      return;
    }
    setState(() {
      _busy = true;
      _amountError = null;
      _error = null;
    });
    try {
      final r = await _repo.redeem(widget.request.businessId, widget.request.code, selection, idempotencyKey: _key);
      if (!mounted) return;
      setState(() => _result = r);
      unawaited(HapticFeedback.mediumImpact());
    } on Object catch (e) {
      if (mounted) setState(() => _error = e);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _changed(VoidCallback change) => setState(() {
    change();
    _key = newIdempotencyKey();
    _amountError = null;
  });

  void _newCode() => Navigator.of(context).maybePop();

  /// Önizləmə alınmadısa və ya hədiyyə elə indi dəyişibsə — önizləməni yenilə; bağlantı xətasında — eyni seçimi eyni açarla
  /// yenidən göndər. Qalan (sabit) xətalarda təkrar cəhd mənasızdır.
  VoidCallback? _retry(Object error, RedemptionPreview? preview) {
    if (preview == null) {
      return _load;
    }
    if (error is ProblemException) {
      return const {'gift_changed', 'gift_insufficient_balance'}.contains(error.code) ? _load : null;
    }
    return () => _redeem(preview);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Təhvil ver')),
    body: SafeArea(child: _body(context)),
  );

  Widget _body(BuildContext context) {
    if (_result case final r?) {
      return _ResultView(result: r, onNewCode: _newCode);
    }
    final p = _preview;
    if (_error case final e?) {
      return Center(
        child: SingleChildScrollView(
          child: RedemptionErrorView(error: e, onNewCode: _newCode, onRetry: _retry(e, p)),
        ),
      );
    }
    if (p == null) {
      return const Center(child: CircularProgressIndicator());
    }
    final theme = Theme.of(context);
    final gift = p.gift;
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Chip(label: Text(p.label)),
        const SizedBox(height: 8),
        Text(p.title, key: const Key('redeem-title'), style: theme.textTheme.headlineSmall),
        const SizedBox(height: 4),
        Text(statusLabel(p.status), key: const Key('redeem-status'), style: theme.textTheme.titleSmall),
        Text('Etibarlıdır: ${BakuTime.dateTime(p.expiresAt)}-dək', style: theme.textTheme.bodySmall),
        if (p.amountQepik case final a? when gift == null) Text('Məbləğ: ${Money.format(a)}'),
        const SizedBox(height: 16),
        if (p.canRedeem && gift != null && gift.isItems)
          for (final line in gift.lines)
            if (line.remainingQty > 0)
              _LineStepper(
                line: line,
                qty: _qty[line.catalogItemId] ?? 0,
                onChanged: (q) => _changed(() => _qty[line.catalogItemId] = q),
              ),
        if (p.canRedeem && gift != null && !gift.isItems) ...[
          Text('Qalıq: ${Money.format(gift.remainingQepik)}', style: theme.textTheme.titleMedium),
          if (gift.scope == RedeemGiftScope.network) Text('QONAQET şəbəkə vauçeri', style: theme.textTheme.bodySmall),
          const SizedBox(height: 8),
          TextField(
            key: const Key('redeem-amount'),
            controller: _amount,
            keyboardType: const TextInputType.numberWithOptions(decimal: true),
            decoration: const InputDecoration(labelText: 'Təhvil veriləcək məbləğ', suffixText: '₼'),
            onChanged: (_) => _changed(() {}),
          ),
        ],
        if (_amountError case final message?)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Text(message, style: TextStyle(color: theme.colorScheme.error)),
          ),
        const SizedBox(height: 24),
        if (p.canRedeem)
          FilledButton(
            key: const Key('redeem-confirm'),
            onPressed: _busy ? null : () => _redeem(p),
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 12),
              child: Text(_busy ? 'Göndərilir…' : 'Təhvil ver'),
            ),
          )
        else ...[
          Text(
            p.redeemedAt == null ? 'Bu kod təhvil verilə bilməz.' : 'İstifadə olunub: ${BakuTime.dateTime(p.redeemedAt!)}',
            style: theme.textTheme.bodyMedium,
          ),
          const SizedBox(height: 12),
          OutlinedButton(onPressed: _newCode, child: const Text('Yeni kod')),
        ],
      ],
    );
  }
}

/// Backend statusu → işçiyə aydın mətn.
String statusLabel(String status) => switch (status) {
  'Reserved' || 'Delivered' || 'Opened' => 'Təhvilə hazırdır',
  'PartiallyRedeemed' => 'Qismən istifadə olunub',
  'Redeemed' => 'İstifadə olunub',
  'Expired' => 'Müddəti bitib',
  'Cancelled' => 'Ləğv olunub',
  'Refunded' => 'Geri qaytarılıb',
  'Scheduled' => 'Hələ çatdırılmayıb',
  'AwaitingPayment' => 'Ödənilməyib',
  _ => status,
};

class _LineStepper extends StatelessWidget {
  const _LineStepper({required this.line, required this.qty, required this.onChanged});

  final RedeemableLine line;
  final int qty;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) => ListTile(
    key: Key('line-${line.catalogItemId}'),
    contentPadding: EdgeInsets.zero,
    title: Text(line.title),
    subtitle: Text('Qalıb: ${line.remainingQty}'),
    trailing: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        IconButton(tooltip: 'Azalt', icon: const Icon(Icons.remove_circle_outline), onPressed: qty > 0 ? () => onChanged(qty - 1) : null),
        Text('$qty', style: Theme.of(context).textTheme.titleMedium),
        IconButton(
          tooltip: 'Artır',
          icon: const Icon(Icons.add_circle_outline),
          onPressed: qty < line.remainingQty ? () => onChanged(qty + 1) : null,
        ),
      ],
    ),
  );
}

class _ResultView extends StatelessWidget {
  const _ResultView({required this.result, required this.onNewCode});

  final RedemptionPreview result;
  final VoidCallback onNewCode;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final gift = result.gift;
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Icon(Icons.check_circle, size: 72, color: theme.colorScheme.primary),
            const SizedBox(height: 12),
            Semantics(
              liveRegion: true,
              child: Text('Təhvil verildi', textAlign: TextAlign.center, style: theme.textTheme.headlineSmall),
            ),
            const SizedBox(height: 8),
            Text(result.title, textAlign: TextAlign.center),
            if (gift?.redeemedNowQepik case final now?)
              Text('İndi: ${Money.format(now)}', key: const Key('redeemed-now'), textAlign: TextAlign.center, style: theme.textTheme.titleMedium),
            if (gift != null && gift.remainingQepik > 0)
              Text('Qalıq: ${Money.format(gift.remainingQepik)}', key: const Key('redeemed-remaining'), textAlign: TextAlign.center),
            const SizedBox(height: 24),
            FilledButton(onPressed: onNewCode, child: const Text('Yeni kod')),
          ],
        ),
      ),
    );
  }
}
