import 'package:flutter/material.dart';

import '../../../../core/di/app_scope.dart';
import '../../../../core/platform/device_location.dart';
import '../../../../core/utils/dates.dart';
import '../../../../core/utils/money.dart';
import '../../../../core/widgets/async_view.dart';
import '../../../business/domain/entities/business.dart';
import '../../../business/domain/repositories/business_repository.dart';
import '../../domain/entities/gift.dart';
import '../../domain/entities/gift_draft.dart';
import '../providers/gift_flow_store.dart';

/// 1. Nə: biznesin məhsulları / vauçeri və ya şəbəkə vauçeri.
class WhatStep extends StatelessWidget {
  const WhatStep({required this.store, required this.lockedBusiness, super.key});

  final GiftFlowStore store;
  final bool lockedBusiness;

  @override
  Widget build(BuildContext context) {
    final page = store.business;
    if (store.scope == null) {
      return _SourcePicker(store: store);
    }
    final theme = Theme.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ListTile(
          contentPadding: EdgeInsets.zero,
          leading: Icon(page == null ? Icons.public : Icons.storefront_outlined),
          title: Text(page?.business.name ?? 'Şəbəkə vauçeri'),
          subtitle: Text(page == null ? 'İstənilən partnyor biznesdə istifadə olunur' : page.business.address),
          trailing: lockedBusiness ? null : TextButton(onPressed: store.resetWhat, child: const Text('Dəyiş')),
        ),
        if (page != null)
          SegmentedButton<GiftKind>(
            segments: [
              if (page.catalog.any((i) => i.isGiftable)) const ButtonSegment(value: GiftKind.items, label: Text('Məhsullar')),
              const ButtonSegment(value: GiftKind.voucher, label: Text('Məbləğ (vauçer)')),
            ],
            selected: {store.kind},
            onSelectionChanged: (s) => store.update(() => store.kind = s.first),
          ),
        const SizedBox(height: 12),
        if (store.kind == GiftKind.items && page != null) ...[
          Text('Seçilib: ${store.totalQty}/${GiftRules.maxItems}', style: theme.textTheme.labelLarge),
          for (final item in page.catalog.where((i) => i.isGiftable))
            _QtyTile(
              item: item,
              qty: store.quantities[item.id] ?? 0,
              canAdd: store.totalQty < GiftRules.maxItems,
              onChanged: (delta) => store.setQty(item.id, (store.quantities[item.id] ?? 0) + delta),
            ),
        ] else
          _AmountField(store: store),
      ],
    );
  }
}

class _SourcePicker extends StatelessWidget {
  const _SourcePicker({required this.store});

  final GiftFlowStore store;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Card(
        child: ListTile(
          leading: const Icon(Icons.public),
          title: const Text('Şəbəkə vauçeri'),
          subtitle: const Text('Alıcı istədiyi partnyor biznesdə istifadə edir'),
          onTap: store.chooseNetwork,
        ),
      ),
      const SectionHeader('və ya biznes seç'),
      AsyncView<List<BusinessSummary>>(
        compact: true,
        load: () async {
          final fix = await context.get<DeviceLocation>().current();
          if (!context.mounted) {
            return const [];
          }
          return context.get<BusinessRepository>().search(
            BusinessQuery(latitude: fix.point.latitude, longitude: fix.point.longitude, pageSize: 30),
          );
        },
        builder: (context, items, _) => Column(
          children: [
            for (final b in items)
              ListTile(
                title: Text(b.name),
                subtitle: Text([b.type.label, ?b.distanceLabel].join(' · ')),
                onTap: () async {
                  final messenger = ScaffoldMessenger.of(context);
                  try {
                    store.chooseBusiness(await context.get<BusinessRepository>().page(b.id));
                  } on Object catch (e) {
                    messenger.showSnackBar(SnackBar(content: Text(errorMessage(e))));
                  }
                },
              ),
          ],
        ),
      ),
    ],
  );
}

class _QtyTile extends StatelessWidget {
  const _QtyTile({required this.item, required this.qty, required this.canAdd, required this.onChanged});

  final CatalogItem item;
  final int qty;
  final bool canAdd;
  /// +1 / −1 (cari dəyər store-dan oxunur: tez-tez toxunuşlar itməsin).
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) => ListTile(
    contentPadding: EdgeInsets.zero,
    title: Text(item.title),
    subtitle: Text(Money.format(item.priceQepik)),
    trailing: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        IconButton(
          tooltip: '${item.title} azalt',
          icon: const Icon(Icons.remove_circle_outline),
          onPressed: qty > 0 ? () => onChanged(-1) : null,
        ),
        Text('$qty'),
        IconButton(
          tooltip: '${item.title} artır',
          icon: const Icon(Icons.add_circle_outline),
          onPressed: canAdd ? () => onChanged(1) : null,
        ),
      ],
    ),
  );
}

class _AmountField extends StatefulWidget {
  const _AmountField({required this.store});

  final GiftFlowStore store;

  @override
  State<_AmountField> createState() => _AmountFieldState();
}

class _AmountFieldState extends State<_AmountField> {
  late final _controller = TextEditingController(text: widget.store.amountText);

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final (min, max) = widget.store.voucherRange;
    return TextField(
      key: const Key('amount'),
      controller: _controller,
      keyboardType: const TextInputType.numberWithOptions(decimal: true),
      decoration: InputDecoration(
        labelText: 'Məbləğ, ₼',
        helperText: '${Money.format(min)} – ${Money.format(max)}',
        border: const OutlineInputBorder(),
      ),
      onChanged: (v) => widget.store.amountText = v,
    );
  }
}

/// 2. Kimə: ad məcburidir; email və ya "Linki özüm göndərəcəm".
class WhoStep extends StatefulWidget {
  const WhoStep({required this.store, super.key});

  final GiftFlowStore store;

  @override
  State<WhoStep> createState() => _WhoStepState();
}

class _WhoStepState extends State<WhoStep> {
  late final _name = TextEditingController(text: widget.store.recipientName);
  late final _email = TextEditingController(text: widget.store.email);

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final store = widget.store;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 12,
      children: [
        TextField(
          key: const Key('recipientName'),
          controller: _name,
          textCapitalization: TextCapitalization.words,
          decoration: const InputDecoration(labelText: 'Alıcının adı', border: OutlineInputBorder()),
          onChanged: (v) => store.recipientName = v,
        ),
        RadioGroup<bool>(
          groupValue: store.sendByEmail,
          onChanged: (v) => store.update(() => store.sendByEmail = v ?? true),
          child: const Column(
            children: [
              RadioListTile(value: true, title: Text('Email ilə göndər')),
              RadioListTile(
                value: false,
                title: Text('Linki özüm göndərəcəm'),
                subtitle: Text('Ödənişdən sonra linki WhatsApp və ya Telegram ilə paylaşarsan'),
              ),
            ],
          ),
        ),
        if (store.sendByEmail)
          TextField(
            key: const Key('recipientEmail'),
            controller: _email,
            keyboardType: TextInputType.emailAddress,
            decoration: const InputDecoration(labelText: 'Alıcının emaili', border: OutlineInputBorder()),
            onChanged: (v) => store.email = v,
          ),
      ],
    );
  }
}

/// 3. Tema, mesaj, adlı/anonim.
class ThemeStep extends StatefulWidget {
  const ThemeStep({required this.store, super.key});

  final GiftFlowStore store;

  @override
  State<ThemeStep> createState() => _ThemeStepState();
}

class _ThemeStepState extends State<ThemeStep> {
  late final _message = TextEditingController(text: widget.store.message);

  @override
  void dispose() {
    _message.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final store = widget.store;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 12,
      children: [
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final t in GiftTheme.personal)
              ChoiceChip(
                label: Text('${t.emoji} ${t.label}'),
                selected: store.theme == t,
                onSelected: (_) => store.update(() => store.theme = t),
              ),
          ],
        ),
        TextField(
          key: const Key('message'),
          controller: _message,
          maxLines: 4,
          maxLength: GiftRules.maxMessageLength,
          decoration: const InputDecoration(labelText: 'Mesaj (istəyə bağlı)', border: OutlineInputBorder()),
          onChanged: (v) => store.message = v,
        ),
        SegmentedButton<SenderDisplay>(
          segments: const [
            ButtonSegment(value: SenderDisplay.named, label: Text('Adımla')),
            ButtonSegment(value: SenderDisplay.anonymous, label: Text('Anonim')),
          ],
          selected: {store.senderDisplay},
          onSelectionChanged: (s) => store.update(() => store.senderDisplay = s.first),
        ),
        Text(
          store.senderDisplay == SenderDisplay.anonymous
              ? 'Alıcı "Anonim dost" görəcək.'
              : 'Alıcı sənin adını görəcək.',
          style: Theme.of(context).textTheme.bodySmall,
        ),
      ],
    );
  }
}

/// 4. Nə vaxt: indi və ya planlı (≤ 90 gün, Bakı vaxtı).
class WhenStep extends StatelessWidget {
  const WhenStep({required this.store, super.key});

  final GiftFlowStore store;

  Future<void> _pick(BuildContext context) async {
    final now = BakuTime.local(DateTime.now().toUtc());
    final date = await showDatePicker(
      context: context,
      firstDate: DateTime(now.year, now.month, now.day),
      lastDate: now.add(GiftRules.maxScheduleAhead),
      initialDate: now.add(const Duration(days: 1)),
    );
    if (date == null || !context.mounted) {
      return;
    }
    final time = await showTimePicker(context: context, initialTime: const TimeOfDay(hour: 10, minute: 0));
    if (time == null) {
      return;
    }
    store.update(
      () => store.deliverAt = BakuTime.toUtc(DateTime(date.year, date.month, date.day, time.hour, time.minute)),
    );
  }

  @override
  Widget build(BuildContext context) => RadioGroup<bool>(
    groupValue: store.deliverAt == null,
    onChanged: (now) {
      if (now ?? true) {
        store.update(() => store.deliverAt = null);
      } else {
        _pick(context);
      }
    },
    child: Column(
      children: [
        const RadioListTile(value: true, title: Text('İndi göndər')),
        RadioListTile(
          value: false,
          title: const Text('Vaxt seç'),
          subtitle: Text(
            store.deliverAt == null ? 'Ən çox 90 gün sonrası' : '${BakuTime.dateTime(store.deliverAt!)} (Bakı vaxtı)',
          ),
        ),
      ],
    ),
  );
}

/// 5. Müddət bitəndə istifadə olunmayan dəyər.
class ExpiryStep extends StatelessWidget {
  const ExpiryStep({required this.store, super.key});

  final GiftFlowStore store;

  @override
  Widget build(BuildContext context) => RadioGroup<GiftExpiryAction>(
    groupValue: store.expiryAction,
    onChanged: (v) => store.update(() => store.expiryAction = v ?? GiftExpiryAction.refundToPayer),
    child: const Column(
      children: [
        RadioListTile(
          value: GiftExpiryAction.refundToPayer,
          title: Text('Pulu kartıma qaytar'),
          subtitle: Text('İstifadə olunmayan hissə müddət bitəndə geri qaytarılır'),
        ),
        RadioListTile(
          value: GiftExpiryAction.donateToPool,
          title: Text('İstifadə olunmasa, ehtiyacı olanlara bağışla'),
          subtitle: Text('Qalan dəyər ümumi hovuza keçir və kiminsə süfrəsinə gedir'),
        ),
      ],
    ),
  );
}

/// 6. Xülasə. Cəmi məbləğ burada hesablanmır — ödəniş səhifəsində serverin məbləği göstərilir.
class SummaryStep extends StatelessWidget {
  const SummaryStep({required this.store, super.key});

  final GiftFlowStore store;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final what = store.kind == GiftKind.items
        ? [for (final (item, qty) in store.chosenItems) '$qty × ${item.title}'].join(', ')
        : '${store.scope == GiftScope.network ? 'Şəbəkə vauçeri' : 'Vauçer'} · ${Money.format(store.amountQepik ?? 0)}';
    final rows = <(String, String)>[
      ('Nə', what),
      if (store.business case final page?) ('Harada', page.business.name),
      ('Kimə', store.sendByEmail ? '${store.recipientName} · ${store.email}' : '${store.recipientName} · link ilə'),
      ('Tema', '${store.theme.emoji} ${store.theme.label}'),
      if (store.message.trim().isNotEmpty) ('Mesaj', store.message.trim()),
      ('Göndərən', store.senderDisplay == SenderDisplay.named ? 'Adımla' : 'Anonim'),
      ('Nə vaxt', store.deliverAt == null ? 'İndi' : BakuTime.dateTime(store.deliverAt!)),
      (
        'İstifadə olunmasa',
        store.expiryAction == GiftExpiryAction.refundToPayer ? 'Kartıma qaytarılsın' : 'Ehtiyacı olanlara bağışlansın',
      ),
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final (label, value) in rows)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 6),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                SizedBox(width: 130, child: Text(label, style: theme.textTheme.labelLarge)),
                Expanded(child: Text(value)),
              ],
            ),
          ),
        const SizedBox(height: 8),
        Text('Yekun məbləğ ödəniş səhifəsində göstəriləcək.', style: theme.textTheme.bodySmall),
      ],
    );
  }
}
