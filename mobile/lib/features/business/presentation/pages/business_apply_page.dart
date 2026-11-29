import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/di/app_scope.dart';
import '../../../../core/platform/device_location.dart';
import '../../../../core/widgets/async_view.dart';
import '../../domain/entities/business.dart';
import '../../domain/repositories/business_repository.dart';

/// "Biznes müraciəti": ad, növ, VÖEN, ünvan, xəritə nöqtəsi, telefon, email, IBAN, iş saatları.
/// Admin aktivləşdirəndə müraciətçi biznes sahibi olur və tətbiqdə "Biznes" rejimi açılır.
class BusinessApplyPage extends StatefulWidget {
  const BusinessApplyPage({this.email, super.key});

  final String? email;

  @override
  State<BusinessApplyPage> createState() => _BusinessApplyPageState();
}

class _BusinessApplyPageState extends State<BusinessApplyPage> {
  final _form = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _voen = TextEditingController();
  final _address = TextEditingController();
  final _phone = TextEditingController();
  late final _email = TextEditingController(text: widget.email ?? '');
  final _iban = TextEditingController();
  final _opens = TextEditingController(text: '09:00');
  final _closes = TextEditingController(text: '22:00');
  var _type = BusinessType.cafe;
  final _days = <int>{0, 1, 2, 3, 4, 5, 6};
  LocationFix? _location;
  bool _locating = false;
  bool _busy = false;
  bool _sent = false;
  String? _error;

  @override
  void dispose() {
    for (final c in [_name, _voen, _address, _phone, _email, _iban, _opens, _closes]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _locate() async {
    setState(() => _locating = true);
    final fix = await context.get<DeviceLocation>().current();
    if (mounted) {
      setState(() {
        _location = fix;
        _locating = false;
      });
    }
  }

  Future<void> _submit() async {
    final valid = _form.currentState?.validate() ?? false;
    final location = _location;
    if (!valid || location == null || !location.precise || _days.isEmpty) {
      setState(() => _error = location == null || !location.precise
          ? 'Biznesin yerində olarkən "Yerimi götür" düyməsini bas.'
          : _days.isEmpty
              ? 'Ən azı bir iş günü seç.'
              : 'Sahələri yoxla.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await context.get<BusinessRepository>().apply(
        BusinessApplication(
          name: _name.text,
          type: _type,
          voen: _voen.text,
          address: _address.text,
          latitude: location.point.latitude,
          longitude: location.point.longitude,
          phone: BusinessApplicationRules.normalizePhone(_phone.text)!,
          email: _email.text,
          iban: BusinessApplicationRules.normalizeIban(_iban.text)!,
          workingHours: [
            for (final d in (_days.toList()..sort())) DailyHours(day: d, opens: _opens.text, closes: _closes.text),
          ],
        ),
      );
      if (mounted) {
        setState(() => _sent = true);
      }
    } on Object catch (e) {
      setState(() => _error = errorMessage(e));
    } finally {
      if (mounted) {
        setState(() => _busy = false);
      }
    }
  }

  static String? _required(String? v, [int max = 200]) =>
      (v == null || v.trim().isEmpty) ? 'Məcburi sahə' : (v.trim().length > max ? 'Ən çox $max simvol' : null);

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    if (_sent) {
      return Scaffold(
        appBar: AppBar(title: const Text('Biznes müraciəti')),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.storefront, size: 48),
                const SizedBox(height: 12),
                Text('Müraciətin qəbul olundu', style: theme.textTheme.headlineSmall),
                const SizedBox(height: 8),
                const Text('Komandamız yoxlayıb səninlə əlaqə saxlayacaq.', textAlign: TextAlign.center),
                const SizedBox(height: 16),
                FilledButton(onPressed: () => context.pop(), child: const Text('Bağla')),
              ],
            ),
          ),
        ),
      );
    }
    final loc = _location;
    return Scaffold(
      appBar: AppBar(title: const Text('Biznes müraciəti')),
      body: Form(
        key: _form,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            TextFormField(
              key: const Key('biz-name'),
              controller: _name,
              decoration: const InputDecoration(labelText: 'Biznesin adı'),
              validator: (v) => _required(v, 120),
            ),
            DropdownButtonFormField<BusinessType>(
              initialValue: _type,
              decoration: const InputDecoration(labelText: 'Növ'),
              items: [for (final t in BusinessType.values) DropdownMenuItem(value: t, child: Text(t.label))],
              onChanged: (v) => setState(() => _type = v ?? _type),
            ),
            TextFormField(
              key: const Key('biz-voen'),
              controller: _voen,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(labelText: 'VÖEN'),
              validator: (v) => BusinessApplicationRules.isVoen(v ?? '') ? null : 'VÖEN 10 rəqəmdən ibarət olmalıdır',
            ),
            TextFormField(
              key: const Key('biz-address'),
              controller: _address,
              decoration: const InputDecoration(labelText: 'Ünvan'),
              validator: (v) => _required(v, 300),
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                Expanded(
                  child: Text(
                    loc == null
                        ? 'Xəritə nöqtəsi seçilməyib'
                        : loc.precise
                            ? 'Nöqtə: ${loc.point.latitude.toStringAsFixed(5)}, ${loc.point.longitude.toStringAsFixed(5)}'
                            : 'Yerləşmə alınmadı — icazəni yoxla',
                  ),
                ),
                OutlinedButton.icon(
                  icon: const Icon(Icons.my_location),
                  label: const Text('Yerimi götür'),
                  onPressed: _locating ? null : _locate,
                ),
              ],
            ),
            TextFormField(
              key: const Key('biz-phone'),
              controller: _phone,
              keyboardType: TextInputType.phone,
              decoration: const InputDecoration(labelText: 'Telefon', hintText: '+994 50 123 45 67'),
              validator: (v) => BusinessApplicationRules.normalizePhone(v ?? '') == null ? 'Telefon +994XXXXXXXXX formatında olmalıdır' : null,
            ),
            TextFormField(
              key: const Key('biz-email'),
              controller: _email,
              keyboardType: TextInputType.emailAddress,
              decoration: const InputDecoration(labelText: 'E-poçt'),
              validator: (v) => (v ?? '').contains('@') ? null : 'E-poçt düzgün deyil',
            ),
            TextFormField(
              key: const Key('biz-iban'),
              controller: _iban,
              decoration: const InputDecoration(labelText: 'IBAN', hintText: 'AZ…'),
              validator: (v) => BusinessApplicationRules.normalizeIban(v ?? '') == null ? 'IBAN düzgün deyil (AZ ilə başlayan 28 simvol)' : null,
            ),
            const SizedBox(height: 12),
            Text('İş saatları', style: theme.textTheme.titleMedium),
            Wrap(
              spacing: 6,
              children: [
                for (final d in [1, 2, 3, 4, 5, 6, 0])
                  FilterChip(
                    label: Text(DailyHours.dayNames[d]),
                    selected: _days.contains(d),
                    onSelected: (on) => setState(() => on ? _days.add(d) : _days.remove(d)),
                  ),
              ],
            ),
            Row(
              children: [
                Expanded(
                  child: TextFormField(
                    controller: _opens,
                    decoration: const InputDecoration(labelText: 'Açılır'),
                    validator: (v) => BusinessApplicationRules.isTime(v ?? '') ? null : 'HH:mm',
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextFormField(
                    controller: _closes,
                    decoration: const InputDecoration(labelText: 'Bağlanır'),
                    validator: (v) => BusinessApplicationRules.isTime(v ?? '') ? null : 'HH:mm',
                  ),
                ),
              ],
            ),
            if (_error case final error?) ...[
              const SizedBox(height: 12),
              Text(error, style: TextStyle(color: theme.colorScheme.error)),
            ],
            const SizedBox(height: 16),
            FilledButton(onPressed: _busy ? null : _submit, child: const Text('Müraciət et')),
          ],
        ),
      ),
    );
  }
}
