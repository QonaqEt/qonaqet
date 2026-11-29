import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/di/app_scope.dart';
import '../../../../core/widgets/async_view.dart';
import '../../domain/entities/report.dart';
import '../../domain/repositories/report_repository.dart';

/// "Şikayət et": biznes (və ya istifadəçi) haqqında. Hədəf şikayəti görmür; moderasiya komandası baxır.
class ReportPage extends StatefulWidget {
  const ReportPage({required this.targetType, required this.targetId, this.targetName, super.key});

  final ReportTargetType targetType;
  final String targetId;
  final String? targetName;

  @override
  State<ReportPage> createState() => _ReportPageState();
}

class _ReportPageState extends State<ReportPage> {
  static const _reasons = [
    'Hədiyyəni və ya kodu qəbul etmədilər',
    'Məhsul təsvirə uyğun deyildi',
    'Kobud davranış',
    'Fırıldaqçılıq şübhəsi',
  ];

  final _details = TextEditingController();
  String? _reason;
  String? _error;
  bool _busy = false;

  @override
  void dispose() {
    _details.dispose();
    super.dispose();
  }

  String get _text => [?_reason, if (_details.text.trim().isNotEmpty) _details.text.trim()].join('. ');

  Future<void> _submit() async {
    final text = _text;
    if (text.length < ReportDraft.reasonMin) {
      setState(() => _error = 'Səbəbi seç və ya qısaca yaz.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await context.get<ReportRepository>().submit(
        ReportDraft(targetType: widget.targetType, targetId: widget.targetId, reason: text.length > ReportDraft.reasonMax ? text.substring(0, ReportDraft.reasonMax) : text),
      );
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Şikayətin qəbul olundu. Təşəkkür edirik.')));
      context.pop();
    } on Object catch (e) {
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
    return Scaffold(
      appBar: AppBar(title: const Text('Şikayət et')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (widget.targetName case final name?) Text(name, style: theme.textTheme.titleLarge),
          const Text('Şikayətin yalnız moderasiya komandasına görünür.'),
          const SizedBox(height: 12),
          for (final r in _reasons)
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: Icon(_reason == r ? Icons.radio_button_checked : Icons.radio_button_unchecked),
              title: Text(r),
              onTap: () => setState(() => _reason = r),
            ),
          TextField(
            key: const Key('report-details'),
            controller: _details,
            maxLines: 4,
            maxLength: 500,
            decoration: const InputDecoration(labelText: 'Ətraflı (istəyə görə)'),
          ),
          if (_error case final error?) Text(error, style: TextStyle(color: theme.colorScheme.error)),
          const SizedBox(height: 12),
          FilledButton(onPressed: _busy ? null : _submit, child: const Text('Göndər')),
        ],
      ),
    );
  }
}
