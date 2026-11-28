import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../core/navigation/app_paths.dart';

/// Alt tablar (E15-T01): Ana səhifə · Kəşf et · Hədiyyə et (+) · Hədiyyələrim · Profil.
/// "Hədiyyə et" tab deyil, əməliyyatdır: axını tam ekranda açır, seçili tab dəyişmir.
class AppShell extends StatelessWidget {
  const AppShell({required this.navigation, super.key});

  final StatefulNavigationShell navigation;

  /// Tab indeksləri → shell branch indeksləri (2 = "Hədiyyə et" düyməsi).
  static const _branchOfTab = [0, 1, null, 2, 3];

  @override
  Widget build(BuildContext context) {
    final branch = navigation.currentIndex;
    final selected = _branchOfTab.indexOf(branch);
    return Scaffold(
      body: navigation,
      bottomNavigationBar: NavigationBar(
        selectedIndex: selected,
        onDestinationSelected: (tab) {
          final target = _branchOfTab[tab];
          if (target == null) {
            context.push(AppPaths.sendGift());
          } else {
            navigation.goBranch(target, initialLocation: target == branch);
          }
        },
        destinations: [
          const NavigationDestination(
            icon: Icon(Icons.home_outlined),
            selectedIcon: Icon(Icons.home),
            label: 'Ana səhifə',
          ),
          const NavigationDestination(
            icon: Icon(Icons.explore_outlined),
            selectedIcon: Icon(Icons.explore),
            label: 'Kəşf et',
          ),
          NavigationDestination(
            icon: CircleAvatar(
              backgroundColor: Theme.of(context).colorScheme.primary,
              foregroundColor: Theme.of(context).colorScheme.onPrimary,
              child: const Icon(Icons.add),
            ),
            label: 'Hədiyyə et',
          ),
          const NavigationDestination(
            icon: Icon(Icons.card_giftcard_outlined),
            selectedIcon: Icon(Icons.card_giftcard),
            label: 'Hədiyyələrim',
          ),
          const NavigationDestination(
            icon: Icon(Icons.person_outline),
            selectedIcon: Icon(Icons.person),
            label: 'Profil',
          ),
        ],
      ),
    );
  }
}
