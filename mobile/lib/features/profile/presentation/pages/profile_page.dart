import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/di/app_scope.dart';
import '../../../../core/navigation/app_paths.dart';
import '../../../../core/widgets/async_view.dart';
import '../../../auth/domain/entities/current_user.dart';
import '../../../leaderboard/domain/entities/leaderboard_settings.dart';
import '../../../leaderboard/domain/repositories/leaderboard_repository.dart';
import '../../domain/repositories/profile_repository.dart';

/// Profil: reytinq opt-in və ləqəb, keçidlər (Status, Aldıqlarım, Reytinq, Plus, Biznes müraciəti), çıxış və hesabın silinməsi.
class ProfilePage extends StatelessWidget {
  const ProfilePage({required this.user, required this.onLogout, super.key});

  final CurrentUser? user;
  final Future<void> Function() onLogout;

  Future<void> _delete(BuildContext context) async {
    final reason = await showDialog<String>(
      context: context,
      builder: (_) => const _PromptDialog(
        title: 'Hesab silinsin?',
        message: 'Hesabın deaktiv olunacaq və daxil ola bilməyəcəksən. Aktiv hədiyyələrin linkləri işləməyə davam edir.',
        fieldKey: Key('delete-reason'),
        label: 'Səbəb (istəyə görə)',
        cancelLabel: 'Xeyr',
        confirmLabel: 'Hesabı sil',
        destructive: true,
      ),
    );
    if (reason == null || !context.mounted) {
      return;
    }
    final messenger = ScaffoldMessenger.of(context);
    try {
      await context.get<ProfileRepository>().deleteAccount(reason: reason);
      await onLogout();
    } on Object catch (e) {
      messenger.showSnackBar(SnackBar(content: Text(errorMessage(e))));
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Profil')),
    body: ListView(
      children: [
        ListTile(
          leading: const CircleAvatar(child: Icon(Icons.person)),
          title: Text(user?.firstName ?? ''),
          subtitle: Text(user?.email ?? ''),
        ),
        if (user?.hasBusinessRole ?? false)
          ListTile(
            key: const Key('business-mode'),
            leading: const Icon(Icons.point_of_sale_outlined),
            title: const Text('Biznes rejiminə keç'),
            subtitle: const Text('Kod yoxla, təhvil ver, askıda əlavə et'),
            onTap: () => context.go(AppPaths.businessMode),
          ),
        const Divider(),
        const _LeaderboardSettingsTile(),
        const Divider(),
        ListTile(
          leading: const Icon(Icons.verified_outlined),
          title: const Text('Status'),
          onTap: () => context.push(AppPaths.status),
        ),
        ListTile(
          leading: const Icon(Icons.volunteer_activism_outlined),
          title: const Text('Ismarlananlar'),
          onTap: () => context.push(AppPaths.claims),
        ),
        ListTile(
          leading: const Icon(Icons.emoji_events_outlined),
          title: const Text('Reytinq'),
          onTap: () => context.push(AppPaths.leaderboard),
        ),
        ListTile(
          leading: const Icon(Icons.local_offer_outlined),
          title: const Text('QONAQET Plus'),
          onTap: () => context.push(AppPaths.plus),
        ),
        ListTile(
          leading: const Icon(Icons.storefront_outlined),
          title: const Text('Biznes müraciəti'),
          subtitle: const Text('Kafen və ya mağazan QONAQET-ə qoşulsun'),
          onTap: () => context.push(AppPaths.businessApply),
        ),
        const Divider(),
        ListTile(leading: const Icon(Icons.logout), title: const Text('Çıxış'), onTap: onLogout),
        ListTile(
          leading: Icon(Icons.delete_outline, color: Theme.of(context).colorScheme.error),
          title: Text('Hesabı sil', style: TextStyle(color: Theme.of(context).colorScheme.error)),
          onTap: () => _delete(context),
        ),
      ],
    ),
  );
}

class _LeaderboardSettingsTile extends StatefulWidget {
  const _LeaderboardSettingsTile();

  @override
  State<_LeaderboardSettingsTile> createState() => _LeaderboardSettingsTileState();
}

class _LeaderboardSettingsTileState extends State<_LeaderboardSettingsTile> {
  LeaderboardSettings? _settings;
  bool _busy = false;

  Future<void> _save(Future<LeaderboardSettings> Function(LeaderboardRepository repo) action) async {
    setState(() => _busy = true);
    final messenger = ScaffoldMessenger.of(context);
    try {
      final updated = await action(context.get<LeaderboardRepository>());
      if (mounted) {
        setState(() => _settings = updated);
      }
    } on Object catch (e) {
      messenger.showSnackBar(SnackBar(content: Text(errorMessage(e))));
    } finally {
      if (mounted) {
        setState(() => _busy = false);
      }
    }
  }

  Future<void> _editNickname(LeaderboardSettings s) async {
    final value = await showDialog<String>(
      context: context,
      builder: (_) => _PromptDialog(
        title: 'Reytinqdə ləqəb',
        fieldKey: const Key('nickname'),
        initial: s.nickname ?? '',
        helper: 'Boş qalsa adın və soyadının baş hərfi göstərilir',
        maxLength: LeaderboardSettings.nicknameMaxLength,
        cancelLabel: 'Ləğv et',
        confirmLabel: 'Saxla',
      ),
    );
    if (value == null) {
      return;
    }
    await _save(
      (repo) => value.isEmpty ? repo.updateSettings(removeNickname: true) : repo.updateSettings(nickname: value),
    );
  }

  @override
  Widget build(BuildContext context) => AsyncView<LeaderboardSettings>(
    compact: true,
    load: () => context.get<LeaderboardRepository>().settings(),
    builder: (context, loaded, _) {
      final s = _settings ?? loaded;
      return Column(
        children: [
          SwitchListTile(
            secondary: const Icon(Icons.leaderboard_outlined),
            title: const Text('Reytinqdə görün'),
            subtitle: Text(s.optIn ? 'Lövhədə: ${s.displayName}' : 'Lövhədə görünmürsən; xalların yenə hesablanır'),
            value: s.optIn,
            onChanged: _busy ? null : (v) => _save((repo) => repo.updateSettings(optIn: v)),
          ),
          ListTile(
            leading: const Icon(Icons.badge_outlined),
            title: const Text('Ləqəb'),
            subtitle: Text(s.nickname ?? 'Yoxdur'),
            trailing: const Icon(Icons.edit_outlined),
            enabled: !_busy,
            onTap: () => _editNickname(s),
          ),
        ],
      );
    },
  );
}

/// Bir mətn sahəli təsdiq dialoqu; controller dialoqun öz state-indədir (bağlanma animasiyası bitənə qədər yaşayır).
/// Təsdiqdə kəsilmiş mətni, ləğvdə `null` qaytarır.
class _PromptDialog extends StatefulWidget {
  const _PromptDialog({
    required this.title,
    required this.fieldKey,
    required this.cancelLabel,
    required this.confirmLabel,
    this.message,
    this.label,
    this.helper,
    this.initial = '',
    this.maxLength,
    this.destructive = false,
  });

  final String title;
  final String? message;
  final Key fieldKey;
  final String? label;
  final String? helper;
  final String initial;
  final int? maxLength;
  final String cancelLabel;
  final String confirmLabel;
  final bool destructive;

  @override
  State<_PromptDialog> createState() => _PromptDialogState();
}

class _PromptDialogState extends State<_PromptDialog> {
  late final _controller = TextEditingController(text: widget.initial);

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AlertDialog(
    title: Text(widget.title),
    content: Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        if (widget.message case final m?) Text(m),
        TextField(
          key: widget.fieldKey,
          controller: _controller,
          maxLength: widget.maxLength,
          decoration: InputDecoration(labelText: widget.label, helperText: widget.helper),
        ),
      ],
    ),
    actions: [
      TextButton(onPressed: () => Navigator.of(context).pop(), child: Text(widget.cancelLabel)),
      FilledButton(
        style: widget.destructive ? FilledButton.styleFrom(backgroundColor: Theme.of(context).colorScheme.error) : null,
        onPressed: () => Navigator.of(context).pop(_controller.text.trim()),
        child: Text(widget.confirmLabel),
      ),
    ],
  );
}
