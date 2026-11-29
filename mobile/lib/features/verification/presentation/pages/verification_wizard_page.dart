import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/di/app_scope.dart';
import '../../../../core/platform/document_picker.dart';
import '../../../../core/widgets/async_view.dart';
import '../../domain/entities/category.dart';
import '../../domain/entities/verification_submission.dart';
import '../../domain/repositories/category_repository.dart';
import '../../domain/repositories/verification_repository.dart';

/// Dinamik təsdiq sihirbazı: addımlar kateqoriyanın `verification` konfiqurasiyasından qurulur
/// (alt növ → sahələr → FIN → sənədlər → təsdiq). Kateqoriyaya xas kod yoxdur.
class VerificationWizardPage extends StatelessWidget {
  const VerificationWizardPage({required this.categoryId, super.key});

  final String categoryId;

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Statusu təsdiqlə')),
        body: AsyncView<TreatCategory?>(
          load: () async => (await context.get<CategoryRepository>().list()).where((c) => c.id == categoryId).firstOrNull,
          builder: (context, category, _) => category == null
              ? const EmptyNote('Kateqoriya tapılmadı.')
              : _Wizard(category: category),
        ),
      );
}

enum _Step { subtype, fields, fin, documents, review }

class _Wizard extends StatefulWidget {
  const _Wizard({required this.category});

  final TreatCategory category;

  @override
  State<_Wizard> createState() => _WizardState();
}

class _WizardState extends State<_Wizard> {
  late final VerificationConfig _config = widget.category.verification;
  late final List<_Step> _steps = [
    if (_config.subtypes.isNotEmpty) _Step.subtype,
    if (_config.fields.isNotEmpty) _Step.fields,
    if (_config.requiresFin) _Step.fin,
    if (_config.maxFiles > 0) _Step.documents,
    _Step.review,
  ];
  var _index = 0;
  String? _subtype;
  final _values = <String, String>{};
  final _fin = TextEditingController();
  var _finVisible = false;
  final _documents = <VerificationDocument>[];
  String? _error;
  bool _busy = false;
  bool _sent = false;

  _Step get _step => _steps[_index];

  @override
  void dispose() {
    _fin.dispose();
    super.dispose();
  }

  String? _stepError(_Step step) => switch (step) {
    _Step.subtype => _subtype == null ? 'Alt növü seç.' : null,
    _Step.fields => _config.fields.map((f) => VerificationRules.fieldError(f, _values[f.key])).nonNulls.firstOrNull,
    _Step.fin => VerificationRules.normalizeFin(_fin.text) == null
        ? 'FIN ${VerificationRules.finLength} simvoldan (latın hərfləri və rəqəmlər) ibarət olmalıdır.'
        : null,
    _Step.documents => VerificationRules.countError(_config, _documents.length),
    _Step.review => null,
  };

  void _next() {
    final error = _stepError(_step);
    setState(() => _error = error);
    if (error == null && _index < _steps.length - 1) {
      setState(() => _index++);
    }
  }

  void _back() => setState(() {
    _error = null;
    _index--;
  });

  Future<void> _pickDocuments() async {
    final left = _config.maxFiles - _documents.length;
    if (left <= 0) {
      return;
    }
    try {
      final picked = await context.get<DocumentPicker>().pick(
        mimeTypes: VerificationRules.allowedMimeTypes,
        maxBytes: VerificationRules.maxFileBytes,
        multiple: left > 1,
      );
      final problems = <String>[];
      for (final p in picked) {
        final error = VerificationRules.documentError(p.mimeType, p.sizeBytes);
        final bytes = p.bytes;
        if (error != null || bytes == null) {
          problems.add('${p.name}: ${error ?? 'oxunmadı.'}');
        } else if (_documents.length < _config.maxFiles) {
          _documents.add(VerificationDocument(name: p.name, mimeType: p.mimeType.toLowerCase(), bytes: bytes));
        } else {
          problems.add('${p.name}: ən çox ${_config.maxFiles} sənəd.');
        }
      }
      setState(() => _error = problems.isEmpty ? null : problems.join('\n'));
    } on PlatformException {
      setState(() => _error = 'Fayl seçilmədi. Yenidən cəhd et.');
    }
  }

  Future<void> _submit() async {
    final firstInvalid = _steps.where((s) => _stepError(s) != null).firstOrNull;
    if (firstInvalid != null) {
      setState(() {
        _index = _steps.indexOf(firstInvalid);
        _error = _stepError(firstInvalid);
      });
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await context.get<VerificationRepository>().submit(
        VerificationSubmission(
          categoryId: widget.category.id,
          subtype: _subtype,
          fields: {
            for (final f in _config.fields)
              if ((_values[f.key] ?? '').trim().isNotEmpty) f.key: _values[f.key]!.trim(),
          },
          fin: _config.requiresFin ? VerificationRules.normalizeFin(_fin.text) : null,
          documents: List.of(_documents),
        ),
      );
      _fin.clear();
      if (mounted) {
        setState(() => _sent = true);
      }
    } on Object catch (e) {
      // FIN və sənədlər xəta mətninə düşmür: yalnız serverin istifadəçi mesajı.
      setState(() => _error = errorMessage(e));
    } finally {
      if (mounted) {
        setState(() => _busy = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    if (_sent) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.hourglass_top, size: 48),
              const SizedBox(height: 12),
              Text('Müraciətin göndərildi', style: theme.textTheme.headlineSmall),
              const SizedBox(height: 8),
              const Text('Yoxlama adətən 1–2 iş günü çəkir. Nəticəni bildirişlə xəbər verəcəyik.', textAlign: TextAlign.center),
              const SizedBox(height: 16),
              FilledButton(onPressed: () => context.pop(), child: const Text('Bağla')),
            ],
          ),
        ),
      );
    }
    final last = _index == _steps.length - 1;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        LinearProgressIndicator(value: (_index + 1) / _steps.length),
        Expanded(
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              Text(widget.category.name, style: theme.textTheme.labelLarge),
              Text('Addım ${_index + 1}/${_steps.length}', style: theme.textTheme.bodySmall),
              const SizedBox(height: 12),
              ..._body(theme),
              if (_error case final error?) ...[
                const SizedBox(height: 12),
                Text(error, key: const Key('wizard-error'), style: TextStyle(color: theme.colorScheme.error)),
              ],
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.all(16),
          child: Row(
            children: [
              if (_index > 0) Expanded(child: OutlinedButton(onPressed: _busy ? null : _back, child: const Text('Geri'))),
              if (_index > 0) const SizedBox(width: 12),
              Expanded(
                child: FilledButton(
                  onPressed: _busy ? null : (last ? _submit : _next),
                  child: Text(last ? 'Göndər' : 'Davam et'),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  List<Widget> _body(ThemeData theme) => switch (_step) {
    _Step.subtype => [
        Text('Hansı?', style: theme.textTheme.titleLarge),
        for (final s in _config.subtypes)
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: Icon(_subtype == s.code ? Icons.radio_button_checked : Icons.radio_button_unchecked),
            title: Text(s.name),
            onTap: () => setState(() => _subtype = s.code),
          ),
      ],
    _Step.fields => [
        Text('Məlumatlar', style: theme.textTheme.titleLarge),
        for (final f in _config.fields) _FieldInput(field: f, value: _values[f.key], onChanged: (v) => _values[f.key] = v),
      ],
    _Step.fin => [
        Text('FIN kod', style: theme.textTheme.titleLarge),
        const Text('Şəxsiyyət vəsiqəsindəki 7 simvollu kod. Saxlanılmır: yalnız təkrar istifadənin qarşısını almaq üçün '
            'geri çevrilməyən iz (hash) saxlanılır.'),
        const SizedBox(height: 8),
        TextField(
          key: const Key('fin'),
          controller: _fin,
          obscureText: !_finVisible,
          autocorrect: false,
          enableSuggestions: false,
          enableIMEPersonalizedLearning: false,
          maxLength: VerificationRules.finLength,
          textCapitalization: TextCapitalization.characters,
          inputFormatters: [
            FilteringTextInputFormatter.allow(RegExp('[0-9A-Za-z]')),
            TextInputFormatter.withFunction((_, v) => v.copyWith(text: v.text.toUpperCase())),
          ],
          decoration: InputDecoration(
            labelText: 'FIN',
            suffixIcon: IconButton(
              tooltip: _finVisible ? 'Gizlət' : 'Göstər',
              icon: Icon(_finVisible ? Icons.visibility_off : Icons.visibility),
              onPressed: () => setState(() => _finVisible = !_finVisible),
            ),
          ),
        ),
      ],
    _Step.documents => [
        Text('Sənədlər', style: theme.textTheme.titleLarge),
        if (_config.documentHint case final hint? when hint.isNotEmpty) Text(hint),
        Text(
          'PDF, JPG və ya PNG, hər biri ən çox 5 MB. '
          '${_config.minFiles == _config.maxFiles ? '${_config.minFiles}' : '${_config.minFiles}–${_config.maxFiles}'} sənəd.',
          style: theme.textTheme.bodySmall,
        ),
        for (final (i, d) in _documents.indexed)
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: Icon(d.mimeType == 'application/pdf' ? Icons.picture_as_pdf : Icons.image_outlined),
            title: Text(d.name),
            subtitle: Text('${(d.bytes.length / 1024).ceil()} KB'),
            trailing: IconButton(
              tooltip: 'Sil',
              icon: const Icon(Icons.close),
              onPressed: () => setState(() => _documents.removeAt(i)),
            ),
          ),
        if (_documents.length < _config.maxFiles)
          OutlinedButton.icon(icon: const Icon(Icons.upload_file), label: const Text('Fayl seç'), onPressed: _pickDocuments),
      ],
    _Step.review => [
        Text('Yoxla və göndər', style: theme.textTheme.titleLarge),
        if (_subtype != null)
          Text('Növ: ${_config.subtypes.firstWhere((s) => s.code == _subtype).name}'),
        for (final f in _config.fields)
          if ((_values[f.key] ?? '').isNotEmpty) Text('${f.label}: ${_values[f.key]}'),
        // FIN heç vaxt açıq göstərilmir.
        if (_config.requiresFin) const Text('FIN: •••••••'),
        if (_config.maxFiles > 0) Text('Sənəd: ${_documents.length}'),
        const SizedBox(height: 8),
        Text('Göndərməklə məlumatların yalnız status yoxlaması üçün istifadəsinə razılıq verirsən.', style: theme.textTheme.bodySmall),
      ],
  };
}

class _FieldInput extends StatefulWidget {
  const _FieldInput({required this.field, required this.value, required this.onChanged});

  final VerificationField field;
  final String? value;
  final ValueChanged<String> onChanged;

  @override
  State<_FieldInput> createState() => _FieldInputState();
}

class _FieldInputState extends State<_FieldInput> {
  late String? _value = widget.value;

  void _set(String v) {
    setState(() => _value = v);
    widget.onChanged(v);
  }

  Future<void> _pickDate() async {
    final now = DateTime.now();
    final picked = await showDatePicker(
      context: context,
      firstDate: DateTime(now.year - 100),
      lastDate: DateTime(now.year + 10),
      initialDate: DateTime.tryParse(_value ?? '') ?? now,
    );
    if (picked != null) {
      _set('${picked.year.toString().padLeft(4, '0')}-${picked.month.toString().padLeft(2, '0')}-${picked.day.toString().padLeft(2, '0')}');
    }
  }

  @override
  Widget build(BuildContext context) {
    final f = widget.field;
    final label = f.required ? '${f.label} *' : f.label;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: switch (f.type) {
        FieldType.text => TextFormField(
            key: Key('field-${f.key}'),
            initialValue: _value,
            maxLength: VerificationRules.textMaxLength,
            decoration: InputDecoration(labelText: label),
            onChanged: _set,
          ),
        FieldType.select => DropdownButtonFormField<String>(
            key: Key('field-${f.key}'),
            initialValue: f.options.contains(_value) ? _value : null,
            isExpanded: true,
            decoration: InputDecoration(labelText: label),
            items: [for (final o in f.options) DropdownMenuItem(value: o, child: Text(o))],
            onChanged: (v) => v == null ? null : _set(v),
          ),
        FieldType.date => ListTile(
            key: Key('field-${f.key}'),
            contentPadding: EdgeInsets.zero,
            title: Text(label),
            subtitle: Text(_value ?? 'Tarix seç'),
            trailing: const Icon(Icons.calendar_today),
            onTap: _pickDate,
          ),
      },
    );
  }
}
