import 'package:material_ui/material_ui.dart';

import '../l10n/core_l10n.dart';
import '../core/theme.dart';

/// A row of choice chips: the given options, preceded by "All" unless [showAll] is false. [selected] null means all.
/// The row scrolls sideways unless [wrap] lays the chips out over several lines.
class FilterChips<T> extends StatelessWidget {
  const FilterChips(
      {super.key,
      required this.options,
      required this.selected,
      required this.onSelected,
      this.showAll = true,
      this.allLabel,
      this.wrap = false,
      this.padding = const EdgeInsets.fromLTRB(16, 12, 16, 4)});

  /// Each option's value and its label.
  final List<(T, String)> options;
  final T? selected;
  final ValueChanged<T?> onSelected;
  final bool showAll;

  /// The label of the "all" chip; the shared "All" when null.
  final String? allLabel;
  final bool wrap;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) {
    final List<(T?, String)> entries = [
      if (showAll) (null, allLabel ?? context.coreL10n.all),
      ...options,
    ];
    final chips = [
      for (final (value, label) in entries)
        ChoiceChip(
          label: Text(label),
          selected: selected == value,
          showCheckmark: false,
          selectedColor: context.tokens.accent,
          onSelected: (_) => onSelected(value),
        ),
    ];
    return Padding(
      padding: padding,
      child: wrap
          ? Wrap(spacing: 8, runSpacing: 8, children: chips)
          : SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(children: [
                for (final chip in chips)
                  Padding(
                      padding: const EdgeInsets.only(right: 8), child: chip),
              ]),
            ),
    );
  }
}
