import 'package:flutter/material.dart';

import '../../../auth/domain/entities/current_user.dart';

/// Profil tabı. Reytinq opt-in, ləqəb, müraciət və şikayət formaları E15-T10-da.
class ProfilePage extends StatelessWidget {
  const ProfilePage({required this.user, required this.onLogout, super.key});

  final CurrentUser? user;
  final Future<void> Function() onLogout;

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
        const Divider(),
        ListTile(leading: const Icon(Icons.logout), title: const Text('Çıxış'), onTap: onLogout),
      ],
    ),
  );
}
