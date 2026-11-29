import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/navigation/app_paths.dart';
import '../../../../core/utils/short_code.dart';
import 'redeem_page.dart';

/// Əl ilə kod girişi: kamera işləmədikdə, qonaq kodu deyəndə və USB/Bluetooth skaner (klaviatura kimi yazır) ilə.
/// Qısa kod (`K7QM-2XRB`, kiçik hərf, boşluq, `O/I/L` səhvləri ilə) normallaşdırılır; skanerin yazdığı QR payload-u olduğu kimi gedir.
class ManualCodePage extends StatefulWidget {
  const ManualCodePage({required this.businessId, super.key});

  final String businessId;

  static const invalidMessage = 'Kod 8 simvoldan ibarət olmalıdır (məs. K7QM-2XRB). Hərfləri və rəqəmləri yoxlayın.';

  /// Qısa kod və ya skanerin yazdığı QR payload-u (base64url) → göndəriləcək kod; tanınmırsa `null`.
  static String? parse(String input) {
    final text = input.trim();
    if (ShortCode.normalize(text) case final code?) {
      return code;
    }
    return text.length > 20 && text.length <= 200 && RegExp(r'^[A-Za-z0-9_-]+$').hasMatch(text) ? text : null;
  }

  @override
  State<ManualCodePage> createState() => _ManualCodePageState();
}

class _ManualCodePageState extends State<ManualCodePage> {
  final _controller = TextEditingController();
  String? _error;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final code = ManualCodePage.parse(_controller.text);
    if (code == null) {
      setState(() => _error = ManualCodePage.invalidMessage);
      return;
    }
    setState(() => _error = null);
    await context.push(AppPaths.businessRedeem, extra: RedeemRequest(businessId: widget.businessId, code: code));
    // Növbəti qonaq üçün sahə təmizlənir.
    if (mounted) {
      _controller.clear();
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Kodu daxil et')),
    body: ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Text('Qonağın dediyi 8 simvollu kodu yazın və ya skanerlə oxudun.'),
        const SizedBox(height: 16),
        TextField(
          key: const Key('manual-code'),
          controller: _controller,
          autofocus: true,
          textCapitalization: TextCapitalization.characters,
          autocorrect: false,
          enableSuggestions: false,
          textInputAction: TextInputAction.go,
          style: Theme.of(context).textTheme.headlineSmall,
          onSubmitted: (_) => _submit(),
          decoration: InputDecoration(labelText: 'Kod', hintText: 'K7QM-2XRB', errorText: _error, errorMaxLines: 3),
        ),
        const SizedBox(height: 16),
        FilledButton(onPressed: _submit, child: const Text('Yoxla')),
      ],
    ),
  );
}
