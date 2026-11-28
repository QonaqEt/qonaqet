import 'dart:math';

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/di/app_scope.dart';
import '../../../../core/navigation/app_paths.dart';
import '../../../../core/utils/money.dart';
import '../../../../core/widgets/async_view.dart';
import '../../../business/domain/entities/business.dart';
import '../../../business/domain/repositories/business_repository.dart';
import '../../../payments/domain/entities/payment.dart';
import '../../../verification/domain/entities/category.dart';
import '../../../verification/domain/repositories/category_repository.dart';
import '../../domain/entities/campaign.dart';
import '../../domain/entities/donation.dart';
import '../../domain/repositories/social_repository.dart';
import '../widgets/donor_display_picker.dart';

/// Ismarla ekranının məlumatı: kateqoriyalar + (varsa) kampaniya və ya biznes.
final class TreatContext {
  const TreatContext({required this.categories, this.campaign, this.business});

  final List<TreatCategory> categories;
  final Campaign? campaign;
  final BusinessPage? business;
}

/// "Ismarla": tanımadığın insanlara kateqoriya üzrə — konkret məhsul (biznesdən), hovuza və ya kampaniyaya.
///
/// Alıcını donor heç vaxt seçmir və görmür. [category] kateqoriyanın id-si və ya slug-ıdır (yalnız axtarış üçün).
class TreatPage extends StatelessWidget {
  const TreatPage({this.category, this.campaign, this.businessId, this.itemId, super.key});

  final String? category;
  final String? campaign;
  final String? businessId;
  final String? itemId;

  Future<TreatContext> _load(BuildContext context) async {
    final categories = context.get<CategoryRepository>().list();
    final campaigns = campaign == null ? null : context.get<SocialRepository>().activeCampaigns();
    final business = businessId == null ? null : context.get<BusinessRepository>().page(businessId!);
    return TreatContext(
      categories: await categories,
      campaign: campaigns == null ? null : (await campaigns).where((c) => c.id == campaign || c.slug == campaign).firstOrNull,
      business: await business,
    );
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Ismarla')),
        body: AsyncView<TreatContext>(
          load: () => _load(context),
          builder: (context, data, _) => _TreatForm(data: data, category: category, itemId: itemId),
        ),
      );
}

class _TreatForm extends StatefulWidget {
  const _TreatForm({required this.data, this.category, this.itemId});

  final TreatContext data;
  final String? category;
  final String? itemId;

  @override
  State<_TreatForm> createState() => _TreatFormState();
}

class _TreatFormState extends State<_TreatForm> {
  static const _presets = [200, 500, 1000, 2000];

  late final DonationTarget _target;
  String? _categoryId;
  String? _itemId;
  int _quantity = 1;
  int _amount = 500;
  DonorDisplay _display = DonorDisplay.anonymous;
  final _name = TextEditingController();
  final _customAmount = TextEditingController();
  bool _busy = false;
  String? _error;
  bool _paid = false;

  TreatContext get _data => widget.data;

  /// Remote: bütün aktiv kateqoriyalar; hovuz: yalnız hovuzu olanlar; kampaniya: kampaniyanın öz kateqoriyası.
  List<TreatCategory> get _categories => switch (_target) {
    DonationTarget.remote => _data.categories,
    DonationTarget.pool => _data.categories.where((c) => c.limits.poolAccess).toList(),
    DonationTarget.campaign => _data.categories.where((c) => c.id == _data.campaign?.categoryId).toList(),
  };

  List<CatalogItem> get _items => _data.business?.catalog ?? const [];

  CatalogItem? get _item => _items.where((i) => i.id == _itemId).firstOrNull;

  int get _totalQepik => _target == DonationTarget.remote ? (_item?.priceQepik ?? 0) * _quantity : _amount;

  @override
  void initState() {
    super.initState();
    _target = _data.campaign != null
        ? DonationTarget.campaign
        : _data.business != null
            ? DonationTarget.remote
            : DonationTarget.pool;
    final wanted = widget.category;
    _categoryId = _categories.where((c) => c.id == wanted || c.code == wanted).firstOrNull?.id ??
        (_categories.length == 1 ? _categories.single.id : null);
    _itemId = _items.where((i) => i.id == widget.itemId).firstOrNull?.id ?? (_items.length == 1 ? _items.single.id : null);
  }

  @override
  void dispose() {
    _name.dispose();
    _customAmount.dispose();
    super.dispose();
  }

  String? get _validation {
    if (_categoryId == null) {
      return 'Kimə ısmarladığını seç.';
    }
    if (_target == DonationTarget.remote && _item == null) {
      return 'Məhsulu seç.';
    }
    if (_target != DonationTarget.remote &&
        (_amount < DonationRules.minAmountQepik || _amount > DonationRules.maxAmountQepik)) {
      return 'Məbləğ ${Money.format(DonationRules.minAmountQepik)} – ${Money.format(DonationRules.maxAmountQepik)} arasında olmalıdır.';
    }
    return null;
  }

  DonationDraft _draft() {
    final name = _name.text.trim();
    return DonationDraft(
      target: _target,
      categoryId: _categoryId,
      campaignId: _data.campaign?.id,
      businessId: _data.business?.business.id,
      catalogItemId: _target == DonationTarget.remote ? _itemId : null,
      quantity: _quantity,
      amountQepik: _target == DonationTarget.remote ? 0 : _amount,
      donorDisplay: _display,
      donorName: _display == DonorDisplay.named && name.isNotEmpty ? name : null,
    );
  }

  final _keys = <String, String>{};

  Future<void> _pay() async {
    final invalid = _validation;
    if (invalid != null) {
      setState(() => _error = invalid);
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final draft = _draft();
      final key = _keys.putIfAbsent(draft.signature, () => _newKey());
      final started = await context.get<SocialRepository>().donate(draft, idempotencyKey: key);
      if (!mounted) {
        return;
      }
      final outcome = await context.push<PaymentOutcome>(
        AppPaths.payment,
        extra: PaymentRequest(
          paymentId: started.paymentId,
          paymentUrl: started.paymentUrl,
          amountQepik: started.amountQepik,
          notice: started.notice.isEmpty ? null : started.notice,
        ),
      );
      if (!mounted) {
        return;
      }
      switch (outcome) {
        case PaymentOutcome.paid:
          setState(() => _paid = true);
        case PaymentOutcome.failed:
          setState(() => _error = 'Ödəniş alınmadı. Yenidən cəhd edə bilərsən.');
        case PaymentOutcome.closed || null:
          setState(() => _error = 'Ödəniş tamamlanmadı.');
      }
    } on Object catch (e) {
      setState(() => _error = errorMessage(e));
    } finally {
      if (mounted) {
        setState(() => _busy = false);
      }
    }
  }

  static String _newKey() {
    final r = Random.secure();
    return List.generate(16, (_) => r.nextInt(256).toRadixString(16).padLeft(2, '0')).join();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    if (_paid) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text('💚', style: TextStyle(fontSize: 56)),
              const SizedBox(height: 12),
              Text('Təşəkkür edirik!', style: theme.textTheme.headlineSmall),
              const SizedBox(height: 8),
              const Text(
                'Ismarladığın kiminsə gününü gözəlləşdirəcək. Neçəsinin istifadə olunduğunu "İsmarladıqlarım"-da görəcəksən.',
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 16),
              FilledButton(
                onPressed: () => context.pushReplacement(AppPaths.myDonations),
                child: const Text('İsmarladıqlarım'),
              ),
            ],
          ),
        ),
      );
    }
    final campaign = _data.campaign;
    final business = _data.business;
    final categories = _categories;
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        if (campaign != null) ...[
          Text(campaign.title, style: theme.textTheme.headlineSmall),
          if (campaign.description.isNotEmpty) Text(campaign.description),
          const SizedBox(height: 8),
          LinearProgressIndicator(value: campaign.progressPercent.clamp(0, 100) / 100, minHeight: 8),
          Text('${Money.format(campaign.raisedQepik)} / ${Money.format(campaign.goalQepik)}'),
        ] else if (business != null)
          Text('${business.business.name}-də ısmarla', style: theme.textTheme.headlineSmall)
        else
          Text('Hovuza ısmarla', style: theme.textTheme.headlineSmall),
        const SizedBox(height: 4),
        Text(
          'Kimin alacağını sən seçmirsən və görmürsən. Biz yalnız neçəsinin istifadə olunduğunu göstəririk.',
          style: theme.textTheme.bodySmall,
        ),
        const SizedBox(height: 16),
        if (campaign == null) ...[
          Text('Kimə?', style: theme.textTheme.titleMedium),
          Wrap(
            spacing: 8,
            children: [
              for (final c in categories)
                ChoiceChip(
                  label: Text(c.name),
                  selected: c.id == _categoryId,
                  onSelected: (_) => setState(() => _categoryId = c.id),
                ),
            ],
          ),
          const SizedBox(height: 16),
        ],
        if (_target == DonationTarget.remote) ...[
          Text('Nə?', style: theme.textTheme.titleMedium),
          for (final item in _items)
            ListTile(
              contentPadding: EdgeInsets.zero,
              selected: item.id == _itemId,
              leading: Icon(item.id == _itemId ? Icons.radio_button_checked : Icons.radio_button_unchecked),
              title: Text(item.title),
              trailing: Text(Money.format(item.priceQepik)),
              onTap: () => setState(() => _itemId = item.id),
            ),
          Row(
            children: [
              const Text('Say'),
              const Spacer(),
              IconButton(
                tooltip: 'Azalt',
                onPressed: _quantity > 1 ? () => setState(() => _quantity--) : null,
                icon: const Icon(Icons.remove_circle_outline),
              ),
              Text('$_quantity', key: const Key('quantity')),
              IconButton(
                tooltip: 'Artır',
                onPressed: _quantity < DonationRules.maxQuantity ? () => setState(() => _quantity++) : null,
                icon: const Icon(Icons.add_circle_outline),
              ),
            ],
          ),
        ] else ...[
          Text('Nə qədər?', style: theme.textTheme.titleMedium),
          Wrap(
            spacing: 8,
            children: [
              for (final p in _presets)
                ChoiceChip(
                  label: Text(Money.format(p)),
                  selected: _amount == p && _customAmount.text.isEmpty,
                  onSelected: (_) => setState(() {
                    _customAmount.clear();
                    _amount = p;
                  }),
                ),
            ],
          ),
          TextField(
            key: const Key('amount'),
            controller: _customAmount,
            keyboardType: const TextInputType.numberWithOptions(decimal: true),
            decoration: const InputDecoration(labelText: 'Başqa məbləğ (₼)'),
            onChanged: (v) => setState(() => _amount = Money.parse(v) ?? 0),
          ),
        ],
        const SizedBox(height: 16),
        DonorDisplayPicker(display: _display, onDisplay: (d) => setState(() => _display = d), nameController: _name),
        const SizedBox(height: 16),
        Text(
          'İanə ödənişdən sonra geri qaytarılmır.',
          key: const Key('non-refundable'),
          style: theme.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
        ),
        if (_error case final error?) ...[
          const SizedBox(height: 8),
          Text(error, style: TextStyle(color: theme.colorScheme.error)),
        ],
        const SizedBox(height: 12),
        FilledButton(
          onPressed: _busy ? null : _pay,
          child: Text(_totalQepik > 0 ? 'Ödə · ${Money.format(_totalQepik)}' : 'Ödə'),
        ),
      ],
    );
  }
}
