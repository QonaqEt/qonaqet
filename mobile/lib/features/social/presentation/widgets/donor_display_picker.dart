import 'package:flutter/material.dart';

import '../../domain/entities/donation.dart';

/// Adlı / anonim seçimi; adlıda istəyə görə başqa ad (boşdursa profil adı).
class DonorDisplayPicker extends StatelessWidget {
  const DonorDisplayPicker({
    required this.display,
    required this.onDisplay,
    required this.nameController,
    super.key,
  });

  final DonorDisplay display;
  final ValueChanged<DonorDisplay> onDisplay;
  final TextEditingController nameController;

  @override
  Widget build(BuildContext context) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text('Alan nə görsün?', style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 8),
          SegmentedButton<DonorDisplay>(
            segments: [for (final d in DonorDisplay.values) ButtonSegment(value: d, label: Text(d.label))],
            selected: {display},
            onSelectionChanged: (s) => onDisplay(s.first),
          ),
          const SizedBox(height: 8),
          if (display == DonorDisplay.named)
            TextField(
              key: const Key('donorName'),
              controller: nameController,
              maxLength: DonationRules.donorNameMaxLength,
              decoration: const InputDecoration(
                labelText: 'Görünəcək ad (istəyə görə)',
                helperText: 'Boş qalsa profil adın göstərilir',
              ),
            )
          else
            Text(
              'Alan "Bir xeyirxah insan sizə ısmarladı 💚" görəcək.',
              style: Theme.of(context).textTheme.bodySmall,
            ),
        ],
      );
}
