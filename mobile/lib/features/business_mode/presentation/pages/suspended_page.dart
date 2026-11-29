import 'package:flutter/material.dart';

import '../../../../core/di/app_scope.dart';
import '../../../../core/errors/api_exception.dart';
import '../../../../core/utils/dates.dart';
import '../../../../core/widgets/async_view.dart';
import '../../../verification/domain/entities/category.dart';
import '../../../verification/domain/repositories/category_repository.dart';
import '../../domain/entities/suspended_entry.dart';
import '../../domain/repositories/business_mode_repository.dart';

final class _SuspendedData {
  const _SuspendedData(this.catalog, this.categories, this.offers);

  final List<CounterCatalogItem> catalog;
  final List<TreatCategory> categories;
  final List<SuspendedOffer> offers;
}

/// Askıda girişi: müştəri kassada N məhsulun pulunu ödəyib — işçi məhsulu, sayı, kateqoriyanı və adlı/anonim donoru qeyd edir.
/// Kateqoriyalar yalnız `privacyLevel = Public` olanlardır: həssas kateqoriyanın adı işçiyə göstərilmir (mövcud təkliflərdə də
/// server neytral etiket qaytarır).
class SuspendedPage extends StatefulWidget {
  const SuspendedPage({required this.businessId, super.key});

  final String businessId;

  @override
  State<SuspendedPage> createState() => _SuspendedPageState();
}

class _SuspendedPageState extends State<SuspendedPage> {
  int _version = 0;

  Future<_SuspendedData> _load() async {
    final repo = context.get<BusinessModeRepository>();
    final categories = context.get<CategoryRepository>().list();
    final catalog = repo.catalog(widget.businessId);
    final offers = repo.suspendedOffers(widget.businessId);
    return _SuspendedData(
      [for (final i in await catalog) if (i.isActive) i],
      [for (final c in await categories) if (c.isActive && !c.isSensitive) c],
      await offers,
    );
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Askıda')),
    body: AsyncView<_SuspendedData>(
      key: ValueKey(_version),
      load: _load,
      builder: (context, data, reload) => ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (data.categories.isEmpty)
            const EmptyNote('Askıda üçün kateqoriya yoxdur.')
          else
            _SuspendedForm(
              businessId: widget.businessId,
              catalog: data.catalog,
              categories: data.categories,
              onAdded: () => setState(() => _version++),
            ),
          const SizedBox(height: 24),
          Text('Askıdakılar', style: Theme.of(context).textTheme.titleLarge),
          if (data.offers.isEmpty) const EmptyNote('Hələ askıda məhsul yoxdur.'),
          for (final o in data.offers)
            ListTile(
              key: Key('offer-${o.id}'),
              contentPadding: EdgeInsets.zero,
              title: Text(o.title),
              subtitle: Text(
                '${o.categoryLabel} · ${o.donorDisplay == DonorDisplayMode.named ? (o.donorName ?? 'Adlı') : 'Anonim'}'
                ' · ${BakuTime.date(o.createdAt)}',
              ),
              trailing: Text('${o.remaining}/${o.totalQuantity}', style: Theme.of(context).textTheme.titleMedium),
            ),
        ],
      ),
    ),
  );
}

class _SuspendedForm extends StatefulWidget {
  const _SuspendedForm({required this.businessId, required this.catalog, required this.categories, required this.onAdded});

  final String businessId;
  final List<CounterCatalogItem> catalog;
  final List<TreatCategory> categories;
  final VoidCallback onAdded;

  @override
  State<_SuspendedForm> createState() => _SuspendedFormState();
}

class _SuspendedFormState extends State<_SuspendedForm> {
  final _title = TextEditingController();
  final _donorName = TextEditingController();
  final _donorEmail = TextEditingController();
  String? _itemId;
  late String _categoryId = widget.categories.first.id;
  int _quantity = 1;
  DonorDisplayMode _display = DonorDisplayMode.anonymous;
  bool _busy = false;
  Map<String, String> _errors = const {};

  @override
  void dispose() {
    _title.dispose();
    _donorName.dispose();
    _donorEmail.dispose();
    super.dispose();
  }

  void _pickItem(String? id) => setState(() {
    _itemId = id;
    if (id != null) {
      _title.text = widget.catalog.firstWhere((i) => i.id == id).title;
    }
  });

  Map<String, String> _validate() {
    final title = _title.text.trim();
    final name = _donorName.text.trim();
    final email = _donorEmail.text.trim();
    return {
      if (title.isEmpty || title.length > SuspendedEntry.titleMaxLength) 'title': 'Məhsulun adını yazın (ən çox ${SuspendedEntry.titleMaxLength} simvol).',
      if (_display == DonorDisplayMode.named && name.isEmpty) 'donorName': 'Adlı göstərmək üçün donorun adını yazın.',
      if (name.length > SuspendedEntry.donorNameMaxLength) 'donorName': 'Ad ən çox ${SuspendedEntry.donorNameMaxLength} simvol ola bilər.',
      if (email.isNotEmpty && !RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(email)) 'donorEmail': 'Email düzgün deyil.',
    };
  }

  Future<void> _submit() async {
    final errors = _validate();
    setState(() => _errors = errors);
    if (errors.isNotEmpty) {
      return;
    }
    setState(() => _busy = true);
    final messenger = ScaffoldMessenger.of(context);
    final name = _donorName.text.trim();
    final email = _donorEmail.text.trim();
    try {
      final offer = await context.get<BusinessModeRepository>().addSuspended(
        widget.businessId,
        SuspendedEntry(
          categoryId: _categoryId,
          title: _title.text.trim(),
          catalogItemId: _itemId,
          quantity: _quantity,
          donorDisplay: _display,
          donorName: _display == DonorDisplayMode.named ? name : null,
          donorEmail: email.isEmpty ? null : email.toLowerCase(),
        ),
      );
      messenger.showSnackBar(SnackBar(content: Text('Askıda əlavə olundu: ${offer.totalQuantity} × ${offer.title}')));
      widget.onAdded();
    } on ProblemException catch (e) {
      final fields = {for (final f in e.fieldErrors) f.field: f.message};
      if (e.code == 'donor_not_found') {
        fields['donorEmail'] = e.userMessage;
      }
      if (mounted) setState(() => _errors = fields);
      if (fields.isEmpty) messenger.showSnackBar(SnackBar(content: Text(e.userMessage)));
    } on Object catch (e) {
      messenger.showSnackBar(SnackBar(content: Text(errorMessage(e))));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text('Müştəri kassada ödəyib, məhsul askıda qalır', style: theme.textTheme.bodyMedium),
        const SizedBox(height: 12),
        if (widget.catalog.isNotEmpty)
          DropdownButtonFormField<String?>(
            key: const Key('suspended-item'),
            initialValue: _itemId,
            decoration: const InputDecoration(labelText: 'Kataloqdan məhsul'),
            items: [
              const DropdownMenuItem<String?>(child: Text('Kataloqdan seçmə')),
              for (final i in widget.catalog) DropdownMenuItem<String?>(value: i.id, child: Text(i.title)),
            ],
            onChanged: _busy ? null : _pickItem,
          ),
        TextField(
          key: const Key('suspended-title'),
          controller: _title,
          maxLength: SuspendedEntry.titleMaxLength,
          decoration: InputDecoration(labelText: 'Məhsul', hintText: 'Məs. çay, simit', errorText: _errors['title']),
        ),
        Row(
          children: [
            Expanded(child: Text('Say', style: theme.textTheme.titleMedium)),
            IconButton(
              tooltip: 'Azalt',
              icon: const Icon(Icons.remove_circle_outline),
              onPressed: _quantity > 1 ? () => setState(() => _quantity--) : null,
            ),
            Text('$_quantity', key: const Key('suspended-qty'), style: theme.textTheme.titleLarge),
            IconButton(
              tooltip: 'Artır',
              icon: const Icon(Icons.add_circle_outline),
              onPressed: _quantity < SuspendedEntry.maxQuantity ? () => setState(() => _quantity++) : null,
            ),
          ],
        ),
        DropdownButtonFormField<String>(
          key: const Key('suspended-category'),
          initialValue: _categoryId,
          decoration: const InputDecoration(labelText: 'Kimə'),
          items: [for (final c in widget.categories) DropdownMenuItem(value: c.id, child: Text(c.name))],
          onChanged: _busy ? null : (id) => setState(() => _categoryId = id ?? _categoryId),
        ),
        const SizedBox(height: 16),
        SegmentedButton<DonorDisplayMode>(
          segments: const [
            ButtonSegment(value: DonorDisplayMode.anonymous, label: Text('Anonim')),
            ButtonSegment(value: DonorDisplayMode.named, label: Text('Adlı')),
          ],
          selected: {_display},
          onSelectionChanged: _busy ? null : (s) => setState(() => _display = s.first),
        ),
        if (_display == DonorDisplayMode.named)
          TextField(
            key: const Key('suspended-donor-name'),
            controller: _donorName,
            decoration: InputDecoration(
              labelText: 'Donorun adı',
              helperText: 'Qonaq "… sizə ısmarladı" görəcək',
              errorText: _errors['donorName'],
            ),
          ),
        TextField(
          key: const Key('suspended-donor-email'),
          controller: _donorEmail,
          keyboardType: TextInputType.emailAddress,
          autocorrect: false,
          decoration: InputDecoration(
            labelText: 'Donorun QONAQET email-i (istəyə görə)',
            helperText: 'Donor yalnız neçəsinin verildiyini görür',
            errorText: _errors['donorEmail'],
          ),
        ),
        const SizedBox(height: 16),
        FilledButton(
          key: const Key('suspended-submit'),
          onPressed: _busy ? null : _submit,
          child: Text(_busy ? 'Göndərilir…' : 'Askıya əlavə et'),
        ),
      ],
    );
  }
}
