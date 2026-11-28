import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../../core/di/app_scope.dart';
import '../../../../core/errors/api_exception.dart';
import '../../../../core/state/notifier_scope.dart';
import '../../domain/repositories/auth_repository.dart';
import '../providers/session_store.dart';
import '../widgets/auth_scaffold.dart';

/// Addım 2: emailə gələn 6 rəqəmli kod. Uğurlu olanda router ad addımına və ya ana səhifəyə keçir.
class CodePage extends StatefulWidget {
  const CodePage({required this.email, super.key});

  final String email;

  @override
  State<CodePage> createState() => _CodePageState();
}

class _CodePageState extends State<CodePage> {
  final _code = TextEditingController();
  bool _busy = false;
  String? _error;
  String? _info;

  @override
  void dispose() {
    _code.dispose();
    super.dispose();
  }

  Future<void> _verify() async {
    final code = _code.text.trim();
    if (!RegExp(r'^\d{6}$').hasMatch(code)) {
      setState(() => _error = 'Kod 6 rəqəmdən ibarət olmalıdır.');
      return;
    }
    await _run(() async {
      final user = await context.get<AuthRepository>().verifyCode(widget.email, code);
      if (mounted) {
        NotifierScope.read<SessionStore>(context).signedIn(user);
      }
    });
  }

  Future<void> _resend() => _run(() async {
        await context.get<AuthRepository>().sendCode(widget.email);
        setState(() => _info = 'Yeni kod göndərildi.');
      });

  Future<void> _run(Future<void> Function() action) async {
    setState(() {
      _busy = true;
      _error = null;
      _info = null;
    });
    try {
      await action();
    } on ApiException catch (e) {
      if (mounted) {
        setState(() => _error = e.userMessage);
      }
    } finally {
      if (mounted) {
        setState(() => _busy = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) => AuthScaffold(
        title: 'Kodu daxil et',
        subtitle: '${widget.email} ünvanına göndərdiyimiz 6 rəqəmli kodu yaz. Kod 10 dəqiqə etibarlıdır.',
        busy: _busy,
        error: _error,
        actionLabel: 'Təsdiqlə',
        onAction: _verify,
        field: TextField(
          key: const Key('code'),
          controller: _code,
          keyboardType: TextInputType.number,
          autofillHints: const [AutofillHints.oneTimeCode],
          inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(6)],
          textInputAction: TextInputAction.done,
          onSubmitted: (_) => _verify(),
          decoration: const InputDecoration(labelText: '6 rəqəmli kod'),
        ),
        footer: Column(
          children: [
            if (_info case final info?) Text(info),
            TextButton(onPressed: _busy ? null : _resend, child: const Text('Kodu yenidən göndər')),
          ],
        ),
      );
}
