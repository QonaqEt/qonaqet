import 'package:flutter/material.dart';

import '../../domain/entities/staff_business.dart';
import '../providers/business_mode_store.dart';

/// AppBar başlığı: seçilmiş biznesin adı; bir neçə biznes varsa toxunanda seçici açılır.
class BusinessSwitcher extends StatelessWidget {
  const BusinessSwitcher({required this.store, super.key});

  final BusinessModeStore store;

  static String roleLabel(StaffRole role) => switch (role) {
    StaffRole.owner => 'Sahib',
    StaffRole.staff => 'İşçi',
  };

  Future<void> _pick(BuildContext context) async {
    final current = store.selected;
    final picked = await showModalBottomSheet<String>(
      context: context,
      builder: (context) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          children: [
            const ListTile(title: Text('Biznesi seçin')),
            for (final b in store.businesses ?? const <StaffBusiness>[])
              ListTile(
                key: Key('business-${b.id}'),
                leading: Icon(b.id == current?.id ? Icons.radio_button_checked : Icons.radio_button_off),
                title: Text(b.name),
                subtitle: Text(roleLabel(b.role)),
                onTap: () => Navigator.of(context).pop(b.id),
              ),
          ],
        ),
      ),
    );
    if (picked != null) {
      store.select(picked);
    }
  }

  @override
  Widget build(BuildContext context) {
    final selected = store.selected;
    final title = Text(selected?.name ?? 'Biznes rejimi', overflow: TextOverflow.ellipsis);
    if (!store.hasChoice) {
      return title;
    }
    return InkWell(
      key: const Key('business-switcher'),
      onTap: () => _pick(context),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [Flexible(child: title), const Icon(Icons.arrow_drop_down)],
      ),
    );
  }
}
