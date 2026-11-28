import 'package:flutter/material.dart';

import '../../../../core/di/app_scope.dart';
import '../../../../core/errors/api_exception.dart';
import '../../../../core/state/notifier_scope.dart';
import '../../domain/repositories/auth_repository.dart';
import '../providers/session_store.dart';
import '../widgets/auth_scaffold.dart';

/// Addım 3 (yeni hesab və ya adı olmayan hesab): ad.
class NamePage extends StatefulWidget {
  const NamePage({super.key});

  @override
  State<NamePage> createState() => _NamePageState();
}

class _NamePageState extends State<NamePage> {
  final _name = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final name = _name.text.trim();
    if (name.isEmpty) {
      setState(() => _error = 'Adını yaz.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final user = await context.get<AuthRepository>().completeProfile(name);
      if (mounted) {
        NotifierScope.read<SessionStore>(context).signedIn(user);
      }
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
        title: 'Sənə necə müraciət edək?',
        subtitle: 'Adın hədiyyələrdə və reytinqdə görünəcək (istəsən sonra ləqəb seçə bilərsən).',
        busy: _busy,
        error: _error,
        actionLabel: 'Davam et',
        onAction: _save,
        field: TextField(
          key: const Key('firstName'),
          controller: _name,
          textCapitalization: TextCapitalization.words,
          autofillHints: const [AutofillHints.givenName],
          maxLength: 100,
          textInputAction: TextInputAction.done,
          onSubmitted: (_) => _save(),
          decoration: const InputDecoration(labelText: 'Ad'),
        ),
      );
}
